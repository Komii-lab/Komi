package app.komi.staff.background

import android.content.Context
import app.komi.staff.data.KomiRepository
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.RepositoryException
import app.komi.staff.data.RolePermissions
import app.komi.staff.data.SessionExpiredException
import app.komi.staff.data.SessionStore
import app.komi.staff.data.StaffUser
import app.komi.staff.viewmodel.AppSection
import java.util.Locale

/**
 * Sondeo ligero de órdenes en vivo para alertas operativas por rol.
 */
object AlertPoller {

    private const val PREFS_NAME = "komi_alert_poller_state"
    private const val KEY_SCOPE = "__scope__"
    private const val KEY_PRIMED = "__primed__"
    private const val PREFIX_STATUS = "st_"
    private const val PREFIX_COUNT = "cnt_"
    private const val TOKEN_RENEW_WINDOW_MS = 86_400_000L
    private const val POLL_LIMIT = 25

    suspend fun poll(context: Context) {
        val appContext = context.applicationContext
        val sessionStore = SessionStore(appContext)
        val session = sessionStore.getSession() ?: return
        val user = session.user

        val role = user.role.lowercase(Locale.US).trim()
        val restaurantId = user.restaurantId.ifBlank { user.storeSlug }.trim()
        if (restaurantId.isBlank() || restaurantId == "platform") return

        val repository = KomiRepository(appContext, sessionStore)

        val deviceToken = ensureDeviceToken(sessionStore, repository, user) ?: return

        val orders = try {
            repository.pollLiveOrders(deviceToken, restaurantId, POLL_LIMIT)
        } catch (e: RepositoryException) {
            if (e.httpStatus == 401) {
                retryPollAfterReRegister(sessionStore, repository, user, restaurantId)
            } else {
                return
            }
        } catch (_: SessionExpiredException) {
            retryPollAfterReRegister(sessionStore, repository, user, restaurantId)
        } catch (_: Exception) {
            return
        } ?: return

        evaluateAndNotify(appContext, user, restaurantId, role, orders)
    }

    private suspend fun ensureDeviceToken(
        sessionStore: SessionStore,
        repository: KomiRepository,
        user: app.komi.staff.data.StaffUser
    ): String? {
        val cached = sessionStore.getDeviceToken()
        val expMs = sessionStore.getDeviceTokenExpMs()
        val now = System.currentTimeMillis()
        if (!cached.isNullOrBlank() && (expMs - now) >= TOKEN_RENEW_WINDOW_MS) {
            return cached
        }
        return try {
            val (token, newExp) = repository.registerLiveDeviceSession(user)
            if (token.isBlank()) null else {
                sessionStore.saveDeviceToken(token, newExp)
                token
            }
        } catch (_: Exception) {
            null
        }
    }

    private suspend fun retryPollAfterReRegister(
        sessionStore: SessionStore,
        repository: KomiRepository,
        user: app.komi.staff.data.StaffUser,
        restaurantId: String
    ): List<OrderRecord>? {
        sessionStore.clearDeviceToken()
        return try {
            val (newToken, newExp) = repository.registerLiveDeviceSession(user)
            if (newToken.isBlank()) return null
            sessionStore.saveDeviceToken(newToken, newExp)
            repository.pollLiveOrders(newToken, restaurantId, POLL_LIMIT)
        } catch (_: Exception) {
            null
        }
    }

    private fun evaluateAndNotify(
        context: Context,
        user: StaffUser,
        restaurantId: String,
        rawRole: String,
        orders: List<OrderRecord>
    ) {
        val userId = user.uid
        val userName = user.name
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val scopeKey = "$restaurantId:$userId:$rawRole"
        val prevScope = prefs.getString(KEY_SCOPE, null)
        val isScopeChanged = prevScope != scopeKey
        val isPrimed = !isScopeChanged && prefs.getBoolean(KEY_PRIMED, false)

        val editor = prefs.edit()
        if (isScopeChanged) {
            editor.clear()
            editor.putString(KEY_SCOPE, scopeKey)
        }

        if (!isPrimed) {
            orders.forEach { order ->
                editor.putString(PREFIX_STATUS + order.id, order.status.lowercase(Locale.US))
                editor.putInt(PREFIX_COUNT + order.id, order.items.size)
            }
            editor.putBoolean(KEY_PRIMED, true)
            editor.apply()
            return
        }

        val isChef = RolePermissions.canAccessSection(user, AppSection.KDS, user.isImpersonating)
        val canTables = RolePermissions.canAccessSection(user, AppSection.TABLES, user.isImpersonating)
        val canOrders = RolePermissions.canAccessSection(user, AppSection.ORDERS, user.isImpersonating)
        val isFloorOps = canTables || canOrders

        if (!isChef && !isFloorOps) {
            orders.forEach { order ->
                editor.putString(PREFIX_STATUS + order.id, order.status.lowercase(Locale.US))
                editor.putInt(PREFIX_COUNT + order.id, order.items.size)
            }
            editor.apply()
            return
        }

        for (order in orders) {
            val status = order.status.lowercase(Locale.US).trim()
            val prevStatus = prefs.getString(PREFIX_STATUS + order.id, null)
            val prevCount = prefs.getInt(PREFIX_COUNT + order.id, -1)

            editor.putString(PREFIX_STATUS + order.id, status)
            editor.putInt(PREFIX_COUNT + order.id, order.items.size)

            if (order.archived || status == "cancelled") continue

            val tableNum = order.tableNumber?.trim().orEmpty()
            val isMesa = order.orderType.equals("mesa", ignoreCase = true) ||
                (tableNum.isNotBlank() &&
                    !tableNum.equals("Delivery", ignoreCase = true) &&
                    !tableNum.equals("Web", ignoreCase = true) &&
                    !tableNum.equals("Para Llevar", ignoreCase = true))

            val locationLabel = when {
                isMesa && tableNum.isNotBlank() -> "Mesa #$tableNum"
                order.orderType.equals("delivery", ignoreCase = true) ||
                    tableNum.equals("Delivery", ignoreCase = true) -> "Delivery"
                tableNum.equals("Web", ignoreCase = true) -> "Pedido Web"
                else -> "Para Llevar"
            }

            val itemsSummary = formatItemsSummary(order)

            if (isChef) {
                val isKitchenStatus = status == "pending" || status == "confirmed"
                val hasKitchenItems = order.items.any { !it.skipKitchen }
                val isNewOrUpdated = prevStatus == null ||
                    prevStatus != status ||
                    (prevCount in 0 until order.items.size)

                if (isKitchenStatus && hasKitchenItems && isNewOrUpdated) {
                    val title = if (prevStatus != null) {
                        "Comanda actualizada • $locationLabel"
                    } else {
                        "Nueva comanda en cocina • $locationLabel"
                    }
                    val message = buildString {
                        if (order.waiterName.isNotBlank()) append("Mozo: ${order.waiterName}")
                        if (order.customerName.isNotBlank()) {
                            if (isNotEmpty()) append(" • ")
                            append(order.customerName)
                        }
                        if (itemsSummary.isNotBlank()) {
                            if (isNotEmpty()) append("\n")
                            append(itemsSummary)
                        }
                        if (isEmpty()) append("Nueva orden pendiente de preparación")
                    }
                    NotificationHelper.showAlert(
                        context = context,
                        notificationId = stableId("chef_${order.id}"),
                        title = title,
                        message = message,
                        targetSection = AppSection.KDS,
                        subTarget = order.id
                    )
                }
            }

            if (isFloorOps) {
                val transitionedToServed = status == "served" && prevStatus != "served"
                val hasKitchenItems = order.items.any { !it.skipKitchen }
                if (transitionedToServed &&
                    !order.paymentStatus.equals("paid", ignoreCase = true) &&
                    (prevStatus != null || hasKitchenItems)
                ) {
                    val target = if (isMesa && tableNum.isNotBlank() && canTables) {
                        AppSection.TABLES
                    } else {
                        AppSection.ORDERS
                    }
                    val message = buildString {
                        append(locationLabel)
                        if (order.customerName.isNotBlank()) append(" (${order.customerName})")
                        if (itemsSummary.isNotBlank()) append(" — $itemsSummary")
                    }
                    NotificationHelper.showAlert(
                        context = context,
                        notificationId = stableId("ready_${order.id}"),
                        title = "¡Pedido listo en cocina!",
                        message = message,
                        targetSection = target,
                        subTarget = tableNum.ifBlank { order.id }
                    )
                }

                val isNewPendingWebOrDelivery = prevStatus == null &&
                    status == "pending" &&
                    isWebOrDeliveryOrder(order, userName)
                if (isNewPendingWebOrDelivery) {
                    val label = if (order.orderType.equals("delivery", ignoreCase = true) ||
                        tableNum.equals("Delivery", ignoreCase = true)
                    ) {
                        "Delivery"
                    } else {
                        "Web / Llevar"
                    }
                    val message = buildString {
                        if (order.customerName.isNotBlank()) append(order.customerName)
                        if (order.total > 0.0) {
                            if (isNotEmpty()) append(" • ")
                            append(String.format(Locale.US, "S/ %.2f", order.total))
                        }
                        if (itemsSummary.isNotBlank()) {
                            if (isNotEmpty()) append("\n")
                            append(itemsSummary)
                        }
                        if (isEmpty()) append("Nuevo pedido pendiente de atención")
                    }
                    NotificationHelper.showAlert(
                        context = context,
                        notificationId = stableId("web_${order.id}"),
                        title = "Nuevo pedido $label",
                        message = message,
                        targetSection = AppSection.ORDERS,
                        subTarget = order.id
                    )
                }
            }
        }

        // Prevent unbounded prefs growth across long shifts while preserving recent history.
        if (prefs.all.size > 300) {
            val activeIds = orders.map { it.id }.toSet()
            for (key in prefs.all.keys) {
                val id = when {
                    key.startsWith(PREFIX_STATUS) -> key.removePrefix(PREFIX_STATUS)
                    key.startsWith(PREFIX_COUNT) -> key.removePrefix(PREFIX_COUNT)
                    else -> null
                }
                if (id != null && id !in activeIds) {
                    editor.remove(key)
                }
            }
        }

        editor.apply()
    }

    private fun isWebOrDeliveryOrder(order: OrderRecord, currentUserName: String): Boolean {
        if (order.orderType.equals("delivery", ignoreCase = true)) return true
        val table = order.tableNumber?.trim().orEmpty()
        if (table.equals("Delivery", ignoreCase = true) ||
            table.equals("Web", ignoreCase = true) ||
            table.equals("Para Llevar", ignoreCase = true)
        ) {
            return true
        }
        if (order.waiterName.equals("Sistema Web", ignoreCase = true)) return true
        return order.orderType.equals("llevar", ignoreCase = true) &&
            !order.waiterName.equals(currentUserName.trim(), ignoreCase = true)
    }

    private fun formatItemsSummary(order: OrderRecord): String {
        if (order.items.isEmpty()) return ""
        val head = order.items.take(3).joinToString(", ") { "${it.quantity}x ${it.title}" }
        val extra = order.items.size - 3
        return if (extra > 0) "$head (+$extra)" else head
    }

    private fun stableId(key: String): Int = (key.hashCode() and 0x7FFFFFFF).coerceAtLeast(1000)
}
