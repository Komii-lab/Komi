package app.komi.staff.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

class OfflineOutboxStore(context: Context) {

    private val appContext = context.applicationContext
    private val outboxFile = File(appContext.filesDir, OUTBOX_FILE_NAME)
    private val tempFile = File(appContext.filesDir, "$OUTBOX_FILE_NAME.tmp")
    private val seqPrefs = appContext.getSharedPreferences(SEQ_PREFS_NAME, Context.MODE_PRIVATE)
    private val lock = Any()

    fun getAll(): List<PendingOp> = synchronized(lock) {
        readOpsLocked()
    }

    fun count(): Int = synchronized(lock) {
        readOpsLocked().size
    }

    fun enqueue(op: PendingOp): List<PendingOp> = synchronized(lock) {
        val current = readOpsLocked().toMutableList()
        if (current.none { it.opId == op.opId }) {
            current.add(op)
            writeOpsLocked(current)
        }
        current
    }

    fun remove(opId: String) = synchronized(lock) {
        val current = readOpsLocked()
        val updated = current.filterNot { it.opId == opId }
        if (updated.size != current.size) {
            writeOpsLocked(updated)
        }
    }

    fun replaceAll(ops: List<PendingOp>) = synchronized(lock) {
        writeOpsLocked(ops)
    }

    fun clear() = synchronized(lock) {
        if (tempFile.exists()) tempFile.delete()
        if (outboxFile.exists()) outboxFile.delete()
    }

    fun nextTempId(): Long = synchronized(lock) {
        val candidate = -System.currentTimeMillis()
        val prev = seqPrefs.getLong(KEY_LAST_TEMP_ID, 0L)
        val next = if (candidate < prev) candidate else (prev - 1L)
        val safeNegative = if (next >= 0L) -1L else next
        seqPrefs.edit().putLong(KEY_LAST_TEMP_ID, safeNegative).commit()
        safeNegative
    }

    fun enqueueWithSmartCancel(op: PendingOp): List<PendingOp> = synchronized(lock) {
        val current = readOpsLocked().toMutableList()
        if (op.type == PendingOpType.CANCEL_ORDER) {
            val targetTempId = op.tempId ?: op.targetOrderId?.toLongOrNull()?.takeIf { it < 0L }
            if (targetTempId != null && targetTempId < 0L) {
                val targetIdStr = targetTempId.toString()
                val filtered = current.filterNot { existing ->
                    existing.tempId == targetTempId || existing.targetOrderId == targetIdStr
                }
                writeOpsLocked(filtered)
                return@synchronized filtered
            }
        }
        if (current.none { it.opId == op.opId }) {
            current.add(op)
            writeOpsLocked(current)
        }
        current
    }

    fun applyPendingOpsToSnapshot(
        base: OfflineSnapshot,
        ops: List<PendingOp> = getAll()
    ): OfflineSnapshot {
        if (ops.isEmpty()) return base

        val orders = base.orders.toMutableList()
        val products = base.products.toMutableList()
        var cashShift = base.cashShift

        for (op in ops) {
            val payload = parseJsonSafe(op.payloadJson)
            val opTimeIso = formatIsoUtc(op.createdAtMs)

            when (op.type) {
                PendingOpType.CREATE_ORDER -> {
                    val tempId = op.tempId ?: payload.safeNullableLong("tempId", "temp_id")
                    val orderId = op.targetOrderId?.takeIf { it.isNotBlank() }
                        ?: tempId?.toString()
                        ?: op.opId

                    val alreadyExists = orders.any {
                        it.id == orderId || (tempId != null && it.tempId == tempId)
                    }
                    if (!alreadyExists) {
                        val items = parseLineItems(payload.optJSONArray("items"))
                        val subtotal = payload.safeDouble("subtotal", default = items.sumOf { it.price * it.quantity })
                        val takeawayCharge = payload.safeDouble("takeaway_charge", "takeawayCharge", default = 0.0)
                        val total = payload.safeDouble("total", default = subtotal + takeawayCharge)
                        val orderType = payload.safeString("order_type", "orderType", default = "mesa")
                        val paymentStatus = payload.safeString("payment_status", "paymentStatus", default = "pending")
                        val paymentMethod = payload.safeString("payment_method", "paymentMethod", default = "efectivo")
                        val status = payload.safeString("status", default = if (paymentStatus == "paid") "served" else "pending")
                        val archived = payload.safeBoolean(
                            "archived",
                            default = paymentStatus == "paid" && orderType == "mesa"
                        )

                        val newOrder = OrderRecord(
                            id = orderId,
                            tempId = tempId,
                            waiterId = payload.safeString("waiter_id", "waiterId"),
                            waiterName = payload.safeString("waiter_name", "waiterName"),
                            tableNumber = if (orderType == "mesa") {
                                payload.safeNullableString("table_number", "tableNumber")
                            } else {
                                null
                            },
                            orderType = orderType,
                            items = items,
                            subtotal = subtotal,
                            takeawayCharge = takeawayCharge,
                            total = total,
                            status = status,
                            paymentStatus = paymentStatus,
                            paymentMethod = paymentMethod,
                            archived = archived,
                            customerName = payload.safeString("customer_name", "customerName"),
                            customerPhone = payload.safeString("customer_phone", "customerPhone"),
                            customerDoc = payload.safeString("customer_doc", "customerDoc"),
                            customerDocType = payload.safeString("customer_doc_type", "customerDocType"),
                            docType = payload.safeString("doc_type", "docType", default = "NTV"),
                            notes = payload.safeString("notes"),
                            createdAt = opTimeIso,
                            updatedAt = opTimeIso,
                            isPendingSync = true
                        )
                        orders.add(0, newOrder)
                        deductLocalStock(products, items)

                        if (paymentStatus == "paid") {
                            cashShift = applyOrderSaleToCashShift(cashShift, total, paymentMethod)
                        }
                    }
                }

                PendingOpType.UPDATE_ORDER_ITEMS -> {
                    val idx = findOrderIndex(orders, op.targetOrderId, op.tempId)
                    if (idx >= 0) {
                        val existing = orders[idx]
                        val newItems = if (payload.has("items")) {
                            parseLineItems(payload.optJSONArray("items"))
                        } else {
                            existing.items
                        }
                        val newSubtotal = payload.safeDouble(
                            "subtotal",
                            default = newItems.sumOf { it.price * it.quantity }
                        )
                        val newTakeaway = payload.safeDouble(
                            "takeaway_charge",
                            "takeawayCharge",
                            default = existing.takeawayCharge
                        )
                        val newTotal = payload.safeDouble(
                            "total",
                            default = newSubtotal + newTakeaway
                        )
                        val newStatus = payload.safeString("status", default = existing.status)
                        val updatedCustomer = payload.safeString("customer_name", "customerName", default = existing.customerName)
                        val updatedPhone = payload.safeString("customer_phone", "customerPhone", default = existing.customerPhone)
                        val updatedNotes = if (payload.has("notes")) payload.safeString("notes", default = existing.notes) else existing.notes

                        deductLocalStockDelta(products, existing.items, newItems)

                        orders[idx] = existing.copy(
                            items = newItems,
                            subtotal = newSubtotal,
                            takeawayCharge = newTakeaway,
                            total = newTotal,
                            status = newStatus,
                            customerName = updatedCustomer,
                            customerPhone = updatedPhone,
                            notes = updatedNotes,
                            updatedAt = opTimeIso,
                            isPendingSync = true
                        )
                    }
                }

                PendingOpType.UPDATE_ORDER_STATUS -> {
                    val idx = findOrderIndex(orders, op.targetOrderId, op.tempId)
                    if (idx >= 0) {
                        val existing = orders[idx]
                        val rawStatus = payload.safeString("status", default = existing.status)
                        val mappedStatus = if (rawStatus == "completed") "served" else rawStatus
                        val archived = if (payload.has("archived")) {
                            payload.safeBoolean("archived", default = existing.archived)
                        } else {
                            existing.archived || rawStatus == "cancelled" || rawStatus == "completed"
                        }
                        orders[idx] = existing.copy(
                            status = mappedStatus,
                            archived = archived,
                            updatedAt = opTimeIso,
                            isPendingSync = true
                        )
                    }
                }

                PendingOpType.PAY_ORDER -> {
                    val idx = findOrderIndex(orders, op.targetOrderId, op.tempId)
                    if (idx >= 0) {
                        val existing = orders[idx]
                        val wasPaid = existing.paymentStatus == "paid"
                        val paymentMethod = payload.safeString(
                            "payment_method",
                            "paymentMethod",
                            default = existing.paymentMethod
                        )
                        val newStatus = payload.safeString("status", default = "served")
                        val defaultArchived = existing.orderType == "mesa"
                        val archived = if (payload.has("archived")) {
                            payload.safeBoolean("archived", default = defaultArchived)
                        } else {
                            defaultArchived
                        }
                        val updatedOrder = existing.copy(
                            paymentStatus = "paid",
                            paymentMethod = paymentMethod,
                            status = if (newStatus == "completed") "served" else newStatus,
                            archived = archived,
                            docType = payload.safeString("doc_type", "docType", default = existing.docType),
                            customerName = payload.safeString("customer_name", "customerName", default = existing.customerName),
                            customerDoc = payload.safeString("customer_doc", "customerDoc", default = existing.customerDoc),
                            customerDocType = payload.safeString("customer_doc_type", "customerDocType", default = existing.customerDocType),
                            updatedAt = opTimeIso,
                            isPendingSync = true
                        )
                        orders[idx] = updatedOrder
                        if (!wasPaid) {
                            cashShift = applyOrderSaleToCashShift(cashShift, updatedOrder.total, paymentMethod)
                        }
                    }
                }

                PendingOpType.CANCEL_ORDER -> {
                    val idx = findOrderIndex(orders, op.targetOrderId, op.tempId)
                    if (idx >= 0) {
                        val existing = orders[idx]
                        restoreLocalStock(products, existing.items)
                        orders[idx] = existing.copy(
                            status = "cancelled",
                            archived = true,
                            updatedAt = opTimeIso,
                            isPendingSync = true
                        )
                    }
                }

                PendingOpType.OPEN_CASH_SHIFT -> {
                    val initialCash = payload.safeDouble("initial_amount", "initialAmount", default = 0.0)
                    val initialYape = payload.safeDouble("initial_yape_amount", "initialYapeAmount", default = 0.0)
                    val cashierName = payload.safeString("cashier_name", "cashierName", default = "Cajero")
                    val shiftInfo = CashShiftInfo(
                        id = op.opId,
                        status = "open",
                        openedAt = opTimeIso,
                        cashierName = cashierName,
                        initialAmount = initialCash,
                        initialYapeAmount = initialYape
                    )
                    val updatedSummary = CashShiftSummary(
                        totalInCash = initialCash,
                        initialAmount = initialCash,
                        initialYapeAmount = initialYape,
                        totalInYape = initialYape
                    )
                    cashShift = CashShiftSnapshot(
                        isOpen = true,
                        activeShift = shiftInfo,
                        summary = updatedSummary,
                        paymentMethods = emptyList(),
                        movements = emptyList()
                    )
                }

                PendingOpType.ADD_CASH_MOVEMENT -> {
                    if (cashShift.movements.none { it.id == op.opId }) {
                        val movType = payload.safeString("type", default = "egreso").lowercase()
                        val amount = payload.safeDouble("amount", default = 0.0)
                        val reason = payload.safeString("reason", "description")
                        val responsible = payload.safeString("responsible", default = "Cajero")

                        val newMovement = CashMovement(
                            id = op.opId,
                            type = movType,
                            amount = amount,
                            reason = reason,
                            responsible = responsible,
                            createdAt = opTimeIso,
                            isPendingSync = true
                        )

                        val curSummary = cashShift.summary
                        val nextSummary = when (movType) {
                            "ingreso" -> curSummary.copy(
                                totalIngresos = curSummary.totalIngresos + amount,
                                totalInCash = curSummary.totalInCash + amount
                            )
                            "adelanto" -> curSummary.copy(
                                totalAdelantos = curSummary.totalAdelantos + amount,
                                totalInCash = curSummary.totalInCash - amount
                            )
                            else -> curSummary.copy(
                                totalEgresos = curSummary.totalEgresos + amount,
                                totalInCash = curSummary.totalInCash - amount
                            )
                        }

                        cashShift = cashShift.copy(
                            summary = nextSummary,
                            movements = listOf(newMovement) + cashShift.movements
                        )
                    }
                }

                PendingOpType.CLOSE_CASH_SHIFT -> {
                    cashShift = cashShift.copy(
                        isOpen = false,
                        activeShift = cashShift.activeShift?.copy(status = "closed")
                    )
                }

                PendingOpType.UPDATE_PRODUCT -> {
                    val payloadId = payload.safeString("id", "ventify_id")
                    val targetId = op.targetOrderId?.takeIf { it.isNotBlank() } ?: payloadId
                    if (targetId.isNotBlank()) {
                        val idx = products.indexOfFirst {
                            it.id == targetId || (payloadId.isNotBlank() && it.id == payloadId)
                        }
                        if (idx >= 0) {
                            val existing = products[idx]
                            val newPrice = if (payload.has("price") && !payload.isNull("price")) {
                                payload.safeDouble("price", default = existing.price)
                            } else {
                                existing.price
                            }
                            val hasTrackStock = (payload.has("track_stock") && !payload.isNull("track_stock")) ||
                                (payload.has("trackStock") && !payload.isNull("trackStock"))
                            val newTrackStock = if (hasTrackStock) {
                                payload.safeBoolean("track_stock", "trackStock", default = existing.trackStock)
                            } else {
                                existing.trackStock
                            }
                            val newStock = when {
                                payload.has("stock") -> payload.safeNullableDouble("stock")
                                hasTrackStock && !newTrackStock -> null
                                else -> existing.stock
                            }
                            val hasIsActive = (payload.has("is_active") && !payload.isNull("is_active")) ||
                                (payload.has("isActive") && !payload.isNull("isActive"))
                            val newIsActive = if (hasIsActive) {
                                payload.safeBoolean("is_active", "isActive", default = existing.isActive)
                            } else {
                                existing.isActive
                            }
                            val newTitle = if (payload.has("title") && !payload.isNull("title")) {
                                payload.safeString("title", "name", default = existing.title)
                                    .ifBlank { existing.title }
                            } else {
                                existing.title
                            }
                            val hasCategoryId = (payload.has("category_id") && !payload.isNull("category_id")) ||
                                (payload.has("categoryId") && !payload.isNull("categoryId"))
                            val newCategoryId = if (hasCategoryId) {
                                payload.safeString("category_id", "categoryId", default = existing.categoryId)
                                    .ifBlank { existing.categoryId }
                            } else {
                                existing.categoryId
                            }
                            val newCategoryName = if (hasCategoryId) {
                                base.categories.firstOrNull { it.id == newCategoryId }?.name
                                    ?: payload.safeString("category_name", "categoryName", default = existing.categoryName)
                            } else {
                                existing.categoryName
                            }

                            products[idx] = existing.copy(
                                title = newTitle,
                                price = newPrice,
                                categoryId = newCategoryId,
                                categoryName = newCategoryName,
                                stock = newStock,
                                trackStock = newTrackStock,
                                isActive = newIsActive
                            )
                        }
                    }
                }

                PendingOpType.CREATE_PRODUCT -> {
                    val productId = op.targetOrderId?.takeIf { it.isNotBlank() } ?: op.opId
                    if (products.none { it.id == productId }) {
                        val rawCatId = payload.safeString("category_id", "categoryId")
                        val matchedCat = if (rawCatId.isNotBlank()) {
                            base.categories.firstOrNull {
                                it.id == rawCatId ||
                                    it.slug == rawCatId ||
                                    it.name.equals(rawCatId, ignoreCase = true)
                            }
                        } else {
                            null
                        }
                        val categoryId = matchedCat?.id ?: rawCatId.ifBlank { "General" }
                        val categoryName = matchedCat?.name
                            ?: payload.safeString(
                                "category_name",
                                "categoryName",
                                default = if (rawCatId.isNotBlank()) rawCatId else "General"
                            )
                        val trackStock = payload.safeBoolean("track_stock", "trackStock", default = false)
                        val stock = if (trackStock) payload.safeNullableDouble("stock") else null
                        val newProduct = ProductItem(
                            id = productId,
                            title = payload.safeString("title", "name", default = "Nuevo Producto"),
                            price = payload.safeDouble("price", default = 0.0),
                            categoryId = categoryId,
                            categoryName = categoryName,
                            imageUrl = payload.safeNullableString("image", "image_url", "imageUrl"),
                            stock = stock,
                            trackStock = trackStock,
                            isActive = payload.safeBoolean("is_active", "isActive", default = true),
                            sendToKitchen = payload.safeBoolean("send_to_kitchen", "sendToKitchen", default = true)
                        )
                        products.add(0, newProduct)
                    }
                }
            }
        }

        return base.copy(
            products = products,
            orders = orders,
            cashShift = cashShift
        )
    }

    private fun findOrderIndex(
        orders: List<OrderRecord>,
        targetOrderId: String?,
        tempId: Long?
    ): Int {
        val tempIdStr = tempId?.toString()
        return orders.indexOfFirst { order ->
            (targetOrderId != null && order.id == targetOrderId) ||
                (tempId != null && (order.tempId == tempId || order.id == tempIdStr))
        }
    }

    private fun parseLineItems(array: JSONArray?): List<OrderLineItem> {
        if (array == null) return emptyList()
        val list = mutableListOf<OrderLineItem>()
        for (i in 0 until array.length()) {
            array.optJSONObject(i)?.let { list.add(ModelJson.orderLineFromJson(it)) }
        }
        return list
    }

    private fun deductLocalStock(products: MutableList<ProductItem>, items: List<OrderLineItem>) {
        for (item in items) {
            val targetId = item.productId.ifBlank { item.id }
            if (targetId.isBlank()) continue
            val idx = products.indexOfFirst { it.id == targetId }
            if (idx >= 0) {
                val p = products[idx]
                if (p.trackStock && p.stock != null) {
                    val remaining = (p.stock - item.quantity.toDouble()).coerceAtLeast(0.0)
                    products[idx] = p.copy(stock = remaining)
                }
            }
        }
    }

    private fun deductLocalStockDelta(
        products: MutableList<ProductItem>,
        previousItems: List<OrderLineItem>,
        updatedItems: List<OrderLineItem>
    ) {
        val prevQtyById = HashMap<String, Int>()
        previousItems.forEach { item ->
            val key = item.productId.ifBlank { item.id }
            if (key.isNotBlank()) prevQtyById[key] = (prevQtyById[key] ?: 0) + item.quantity
        }
        val nextQtyById = HashMap<String, Int>()
        updatedItems.forEach { item ->
            val key = item.productId.ifBlank { item.id }
            if (key.isNotBlank()) nextQtyById[key] = (nextQtyById[key] ?: 0) + item.quantity
        }
        nextQtyById.forEach { (key, nextQty) ->
            val delta = nextQty - (prevQtyById[key] ?: 0)
            if (delta > 0) {
                val idx = products.indexOfFirst { it.id == key }
                if (idx >= 0) {
                    val p = products[idx]
                    if (p.trackStock && p.stock != null) {
                        products[idx] = p.copy(stock = (p.stock - delta.toDouble()).coerceAtLeast(0.0))
                    }
                }
            }
        }
    }

    private fun restoreLocalStock(products: MutableList<ProductItem>, items: List<OrderLineItem>) {
        for (item in items) {
            val targetId = item.productId.ifBlank { item.id }
            if (targetId.isBlank()) continue
            val idx = products.indexOfFirst { it.id == targetId }
            if (idx >= 0) {
                val p = products[idx]
                if (p.trackStock && p.stock != null) {
                    products[idx] = p.copy(stock = p.stock + item.quantity.toDouble())
                }
            }
        }
    }

    private fun applyOrderSaleToCashShift(
        shift: CashShiftSnapshot,
        amount: Double,
        paymentMethod: String
    ): CashShiftSnapshot {
        val curSummary = shift.summary
        val nextSales = curSummary.totalSales + amount
        val nextCount = curSummary.salesCount + 1
        val nextAvg = if (nextCount > 0) nextSales / nextCount else 0.0

        val pmNorm = paymentMethod.lowercase().trim()
        val methodKey = when {
            pmNorm.contains("yape") -> "yape"
            pmNorm.contains("plin") -> "plin"
            pmNorm.contains("tarjeta") || pmNorm.contains("culqi") || pmNorm.contains("pos") -> "tarjeta"
            pmNorm.contains("transfer") -> "transferencia"
            else -> "efectivo"
        }

        val nextCash = if (methodKey == "efectivo") curSummary.totalInCash + amount else curSummary.totalInCash
        val nextYape = if (methodKey == "yape") curSummary.totalInYape + amount else curSummary.totalInYape

        val updatedSummary = curSummary.copy(
            totalInCash = nextCash,
            totalInYape = nextYape,
            totalSales = nextSales,
            salesCount = nextCount,
            avgTicket = nextAvg
        )

        val methods = shift.paymentMethods.toMutableList()
        val existingIdx = methods.indexOfFirst { it.key == methodKey }
        if (existingIdx >= 0) {
            val existing = methods[existingIdx]
            methods[existingIdx] = existing.copy(
                amount = existing.amount + amount,
                count = existing.count + 1
            )
        } else {
            val displayName = when (methodKey) {
                "yape" -> "Yape"
                "plin" -> "Plin"
                "tarjeta" -> "CULQI / Tarjeta"
                "transferencia" -> "Transferencia"
                else -> "Efectivo"
            }
            methods.add(
                PaymentMethodSummary(
                    key = methodKey,
                    name = displayName,
                    amount = amount,
                    count = 1,
                    percent = 100
                )
            )
        }
        val denom = if (nextSales > 0.0) nextSales else 1.0
        val recalculatedMethods = methods.map { m ->
            m.copy(percent = ((m.amount / denom) * 100.0).toInt().coerceIn(0, 100))
        }

        return shift.copy(
            summary = updatedSummary,
            paymentMethods = recalculatedMethods
        )
    }

    private fun readOpsLocked(): List<PendingOp> {
        if (!outboxFile.exists() || !outboxFile.isFile) {
            return emptyList()
        }
        return try {
            val raw = outboxFile.readText(Charsets.UTF_8)
            if (raw.isBlank()) return emptyList()
            val arr = JSONArray(raw)
            val result = mutableListOf<PendingOp>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { result.add(ModelJson.pendingOpFromJson(it)) }
            }
            result
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun writeOpsLocked(ops: List<PendingOp>) {
        val arr = JSONArray()
        ops.forEach { arr.put(ModelJson.pendingOpToJson(it)) }
        val content = arr.toString()
        outboxFile.parentFile?.mkdirs()
        tempFile.writeText(content, Charsets.UTF_8)
        if (!tempFile.renameTo(outboxFile)) {
            outboxFile.writeText(content, Charsets.UTF_8)
            tempFile.delete()
        }
    }

    private fun parseJsonSafe(raw: String): JSONObject = try {
        JSONObject(raw)
    } catch (_: Exception) {
        JSONObject()
    }

    private fun formatIsoUtc(millis: Long): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date(millis))
    }

    companion object {
        private const val OUTBOX_FILE_NAME = "komi_offline_outbox.json"
        private const val SEQ_PREFS_NAME = "komi_native_outbox_seq"
        private const val KEY_LAST_TEMP_ID = "last_temp_id"
    }
}
