package app.komi.staff.data

import android.content.Context
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONObject

class OfflineSyncManager internal constructor(
    context: Context,
    private val repository: KomiRepository
) {

    private constructor(context: Context) : this(
        context = context,
        repository = KomiRepository(context, SessionStore(context))
    )

    private val appContext = context.applicationContext
    private val sessionStore = SessionStore(appContext)
    private val cacheStore = OfflineCacheStore(appContext)
    private val outboxStore = OfflineOutboxStore(appContext)
    private val syncMutex = Mutex()

    data class SyncResult(
        val syncedCount: Int,
        val failedCount: Int,
        val stoppedOffline: Boolean,
        val sessionExpired: Boolean,
        val lastError: String? = null,
        val subscriptionBlocked: Boolean = false,
        val cashClosed: Boolean = false
    )

    suspend fun syncNow(): SyncResult = syncMutex.withLock {
        var syncedCount = 0
        var failedCount = 0
        var stoppedOffline = false
        var sessionExpired = false
        var subscriptionBlocked = false
        var cashClosed = false
        var lastError: String? = null

        if (sessionStore.getSession() == null) {
            return@withLock SyncResult(
                syncedCount = 0,
                failedCount = 0,
                stoppedOffline = false,
                sessionExpired = true,
                lastError = "No hay sesión activa."
            )
        }

        while (true) {
            val queue = outboxStore.getAll()
            if (queue.isEmpty()) break

            val op = queue.first()
            try {
                when (op.type) {
                    PendingOpType.CREATE_ORDER -> {
                        val createdOrder = repository.createOrder(op.payloadJson, op.opId)
                        val realServerId = createdOrder.id
                        val oldTempId = op.tempId ?: op.targetOrderId?.toLongOrNull()?.takeIf { it < 0L }
                        val remaining = queue.drop(1).map { rem ->
                            remapPendingOpTempId(rem, oldTempId, op.targetOrderId, realServerId)
                        }
                        outboxStore.replaceAll(remaining)
                        remapCacheOrder(oldTempId, op.targetOrderId, createdOrder)
                    }

                    PendingOpType.UPDATE_ORDER_ITEMS -> {
                        val orderId = op.targetOrderId?.takeIf { it.isNotBlank() }
                            ?: op.tempId?.toString()
                            ?: throw RepositoryException("Orden sin ID para actualizar items", httpStatus = 400)
                        val updated = repository.updateOrder(orderId, op.payloadJson)
                        outboxStore.remove(op.opId)
                        upsertOrderInCache(updated)
                    }

                    PendingOpType.UPDATE_ORDER_STATUS -> {
                        val orderId = op.targetOrderId?.takeIf { it.isNotBlank() }
                            ?: op.tempId?.toString()
                            ?: throw RepositoryException("Orden sin ID para actualizar estado", httpStatus = 400)
                        val updated = repository.updateOrder(orderId, op.payloadJson)
                        outboxStore.remove(op.opId)
                        upsertOrderInCache(updated)
                    }

                    PendingOpType.PAY_ORDER -> {
                        val orderId = op.targetOrderId?.takeIf { it.isNotBlank() }
                            ?: op.tempId?.toString()
                            ?: throw RepositoryException("Orden sin ID para cobrar", httpStatus = 400)
                        val paid = repository.payOrder(orderId, op.payloadJson)
                        outboxStore.remove(op.opId)
                        upsertOrderInCache(paid)
                    }

                    PendingOpType.CANCEL_ORDER -> {
                        val orderId = op.targetOrderId?.takeIf { it.isNotBlank() }
                            ?: op.tempId?.toString()
                            ?: throw RepositoryException("Orden sin ID para anular", httpStatus = 400)
                        val cancelled = repository.cancelOrder(orderId)
                        outboxStore.remove(op.opId)
                        if (cancelled != null) {
                            upsertOrderInCache(cancelled)
                        } else {
                            markOrderCancelledInCache(orderId)
                        }
                    }

                    PendingOpType.ADD_CASH_MOVEMENT -> {
                        repository.addCashMovement(op.payloadJson)
                        outboxStore.remove(op.opId)
                    }

                    PendingOpType.OPEN_CASH_SHIFT -> {
                        repository.openCashShift(op.payloadJson)
                        outboxStore.remove(op.opId)
                    }

                    PendingOpType.CLOSE_CASH_SHIFT -> {
                        repository.closeCashShift(op.payloadJson)
                        outboxStore.remove(op.opId)
                    }

                    PendingOpType.UPDATE_PRODUCT -> {
                        val targetId = op.targetOrderId?.takeIf { it.isNotBlank() }
                            ?: extractProductIdFromPayload(op.payloadJson)
                            ?: throw RepositoryException("Producto sin ID para actualizar", httpStatus = 400)
                        val updated = repository.updateProduct(targetId, op.payloadJson)
                        outboxStore.remove(op.opId)
                        upsertProductInCache(updated)
                    }

                    PendingOpType.CREATE_PRODUCT -> {
                        val created = repository.createProduct(op.payloadJson)
                        val realServerId = created.id
                        val oldLocalId = op.targetOrderId?.takeIf { it.isNotBlank() } ?: op.opId
                        val remaining = queue.drop(1).map { rem ->
                            remapPendingProductOpId(rem, oldLocalId, realServerId)
                        }
                        outboxStore.replaceAll(remaining)
                        upsertProductInCache(created, oldLocalId = oldLocalId)
                    }
                }
                syncedCount++
            } catch (e: OfflineException) {
                stoppedOffline = true
                lastError = e.message
                break
            } catch (e: SessionExpiredException) {
                sessionExpired = true
                lastError = e.message
                break
            } catch (e: RepositoryException) {
                failedCount++
                lastError = e.message
                if (e.errorCode == "SUBSCRIPTION_BLOCKED") {
                    subscriptionBlocked = true
                    break
                } else if (e.errorCode == "CASH_CLOSED") {
                    cashClosed = true
                    break
                } else if (e.httpStatus in PERMANENT_4XX_CODES) {
                    when (op.type) {
                        PendingOpType.CREATE_ORDER -> {
                            val oldTempId = op.tempId ?: op.targetOrderId?.toLongOrNull()?.takeIf { it < 0L }
                            val oldTempStr = oldTempId?.toString()
                            val remaining = queue.drop(1).filterNot { rem ->
                                (oldTempId != null && (rem.tempId == oldTempId || rem.targetOrderId == oldTempStr)) ||
                                    (op.targetOrderId != null && rem.targetOrderId == op.targetOrderId)
                            }
                            outboxStore.replaceAll(remaining)
                            removeOrderFromCache(oldTempId, op.targetOrderId)
                        }

                        PendingOpType.CREATE_PRODUCT -> {
                            val oldLocalId = op.targetOrderId?.takeIf { it.isNotBlank() } ?: op.opId
                            val remaining = queue.drop(1).filterNot { rem ->
                                rem.type == PendingOpType.UPDATE_PRODUCT && remTargetsProduct(rem, oldLocalId)
                            }
                            outboxStore.replaceAll(remaining)
                            removeProductFromCache(oldLocalId)
                        }

                        else -> {
                            outboxStore.remove(op.opId)
                        }
                    }
                } else {
                    break
                }
            } catch (e: Exception) {
                failedCount++
                lastError = e.message ?: "Error inesperado sincronizando"
                break
            }
        }

        if (!stoppedOffline && !sessionExpired && syncedCount > 0) {
            val activeSession = sessionStore.getSession()
            if (activeSession != null) {
                try {
                    val fresh = repository.fetchSnapshot(activeSession.user)
                    cacheStore.saveSnapshot(fresh)
                } catch (_: OfflineException) {
                    stoppedOffline = true
                } catch (_: SessionExpiredException) {
                    sessionExpired = true
                } catch (_: Exception) {
                    // El caché ya quedó actualizado incrementalmente
                }
            }
        }

        SyncResult(
            syncedCount = syncedCount,
            failedCount = failedCount,
            stoppedOffline = stoppedOffline,
            sessionExpired = sessionExpired,
            lastError = lastError,
            subscriptionBlocked = subscriptionBlocked,
            cashClosed = cashClosed
        )
    }

    private fun markOrderCancelledInCache(orderId: String) {
        val snapshot = cacheStore.loadSnapshot()
        val updatedOrders = snapshot.orders.map { ord ->
            if (ord.id == orderId) {
                ord.copy(status = "cancelled", archived = true, isPendingSync = false)
            } else {
                ord
            }
        }
        cacheStore.saveSnapshot(snapshot.copy(orders = updatedOrders, savedAtMs = System.currentTimeMillis()))
    }

    private fun remapPendingOpTempId(
        op: PendingOp,
        oldTempId: Long?,
        oldTargetOrderId: String?,
        realServerId: String
    ): PendingOp {
        val oldTempStr = oldTempId?.toString()
        val matchesTemp = oldTempId != null && (op.tempId == oldTempId || op.targetOrderId == oldTempStr)
        val matchesTarget = !oldTargetOrderId.isNullOrBlank() && op.targetOrderId == oldTargetOrderId

        if (!matchesTemp && !matchesTarget) {
            return op
        }

        val updatedPayload = try {
            val json = JSONObject(op.payloadJson)
            val jsonOrderId = json.safeNullableString("order_id", "orderId")
            if (jsonOrderId != null && (jsonOrderId == oldTempStr || jsonOrderId == oldTargetOrderId)) {
                json.put("order_id", realServerId)
            }
            json.toString()
        } catch (_: Exception) {
            op.payloadJson
        }

        return op.copy(
            targetOrderId = realServerId,
            tempId = null,
            payloadJson = updatedPayload
        )
    }

    private fun remapCacheOrder(
        oldTempId: Long?,
        oldTargetOrderId: String?,
        serverOrder: OrderRecord
    ) {
        val snapshot = cacheStore.loadSnapshot()
        val oldTempStr = oldTempId?.toString()
        val cleanServerOrder = serverOrder.copy(tempId = null, isPendingSync = false)
        val updatedOrders = snapshot.orders.toMutableList()

        val idx = updatedOrders.indexOfFirst { order ->
            (oldTempId != null && (order.tempId == oldTempId || order.id == oldTempStr)) ||
                (!oldTargetOrderId.isNullOrBlank() && order.id == oldTargetOrderId) ||
                order.id == cleanServerOrder.id
        }
        if (idx >= 0) {
            updatedOrders[idx] = cleanServerOrder
        } else {
            updatedOrders.add(0, cleanServerOrder)
        }
        cacheStore.saveSnapshot(snapshot.copy(orders = updatedOrders, savedAtMs = System.currentTimeMillis()))
    }

    private fun upsertOrderInCache(serverOrder: OrderRecord) {
        val snapshot = cacheStore.loadSnapshot()
        val cleanServerOrder = serverOrder.copy(tempId = null, isPendingSync = false)
        val updatedOrders = snapshot.orders.toMutableList()
        val idx = updatedOrders.indexOfFirst { it.id == cleanServerOrder.id }
        if (idx >= 0) {
            updatedOrders[idx] = cleanServerOrder
        } else {
            updatedOrders.add(0, cleanServerOrder)
        }
        cacheStore.saveSnapshot(snapshot.copy(orders = updatedOrders, savedAtMs = System.currentTimeMillis()))
    }

    private fun removeOrderFromCache(oldTempId: Long?, oldTargetOrderId: String?) {
        val snapshot = cacheStore.loadSnapshot()
        val oldTempStr = oldTempId?.toString()
        val filtered = snapshot.orders.filterNot { order ->
            (oldTempId != null && (order.tempId == oldTempId || order.id == oldTempStr)) ||
                (!oldTargetOrderId.isNullOrBlank() && order.id == oldTargetOrderId)
        }
        if (filtered.size != snapshot.orders.size) {
            cacheStore.saveSnapshot(snapshot.copy(orders = filtered, savedAtMs = System.currentTimeMillis()))
        }
    }

    private fun extractProductIdFromPayload(payloadJson: String): String? = runCatching {
        JSONObject(payloadJson).safeNullableString("id", "ventify_id")
    }.getOrNull()

    private fun remTargetsProduct(op: PendingOp, oldLocalId: String): Boolean {
        return op.targetOrderId == oldLocalId || extractProductIdFromPayload(op.payloadJson) == oldLocalId
    }

    private fun remapPendingProductOpId(
        op: PendingOp,
        oldLocalId: String,
        realServerId: String
    ): PendingOp {
        if (op.type != PendingOpType.UPDATE_PRODUCT || !remTargetsProduct(op, oldLocalId)) {
            return op
        }
        val updatedPayload = try {
            val json = JSONObject(op.payloadJson)
            val jsonId = json.safeNullableString("id", "ventify_id")
            if (jsonId == oldLocalId || json.has("id")) {
                json.put("id", realServerId)
            }
            json.toString()
        } catch (_: Exception) {
            op.payloadJson
        }
        return op.copy(
            targetOrderId = realServerId,
            payloadJson = updatedPayload
        )
    }

    private fun upsertProductInCache(serverProduct: ProductItem, oldLocalId: String? = null) {
        val snapshot = cacheStore.loadSnapshot()
        val updatedProducts = snapshot.products.toMutableList()
        val idx = updatedProducts.indexOfFirst {
            it.id == serverProduct.id || (!oldLocalId.isNullOrBlank() && it.id == oldLocalId)
        }
        val existing = if (idx >= 0) updatedProducts[idx] else null
        val enriched = resolveProductMetadataFromSnapshot(snapshot, serverProduct, existing)
        if (idx >= 0) {
            updatedProducts[idx] = enriched
        } else {
            updatedProducts.add(0, enriched)
        }
        cacheStore.saveSnapshot(snapshot.copy(products = updatedProducts, savedAtMs = System.currentTimeMillis()))
    }

    private fun removeProductFromCache(oldLocalId: String) {
        val snapshot = cacheStore.loadSnapshot()
        val filtered = snapshot.products.filterNot { it.id == oldLocalId }
        if (filtered.size != snapshot.products.size) {
            cacheStore.saveSnapshot(snapshot.copy(products = filtered, savedAtMs = System.currentTimeMillis()))
        }
    }

    private fun resolveProductMetadataFromSnapshot(
        snapshot: OfflineSnapshot,
        serverProduct: ProductItem,
        existingProduct: ProductItem?
    ): ProductItem {
        val resolvedCategoryName = when {
            serverProduct.categoryName.isNotBlank() && serverProduct.categoryName != "General" ->
                serverProduct.categoryName
            else -> snapshot.categories.firstOrNull { it.id == serverProduct.categoryId }?.name
                ?: existingProduct?.categoryName
                ?: serverProduct.categoryName
        }
        val resolvedCategoryId = serverProduct.categoryId.ifBlank {
            existingProduct?.categoryId ?: "General"
        }
        return serverProduct.copy(
            categoryId = resolvedCategoryId,
            categoryName = resolvedCategoryName,
            chargesTaper = existingProduct?.chargesTaper ?: serverProduct.chargesTaper,
            taperPrice = existingProduct?.taperPrice ?: serverProduct.taperPrice
        )
    }

    companion object {
        private val PERMANENT_4XX_CODES = setOf(400, 403, 404, 409, 422)

        @Volatile
        private var instance: OfflineSyncManager? = null

        fun getInstance(context: Context): OfflineSyncManager {
            return instance ?: synchronized(this) {
                instance ?: OfflineSyncManager(context.applicationContext).also { instance = it }
            }
        }

        internal fun createForTest(context: Context, baseUrl: String): OfflineSyncManager {
            val appCtx = context.applicationContext
            return OfflineSyncManager(appCtx, KomiRepository(appCtx, SessionStore(appCtx), baseUrl))
        }
    }
}
