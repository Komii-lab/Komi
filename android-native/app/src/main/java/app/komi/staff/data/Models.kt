package app.komi.staff.data

import org.json.JSONArray
import org.json.JSONObject

data class StaffUser(
    val uid: String,
    val email: String,
    val name: String,
    val dni: String = "",
    val role: String,
    val isSuperAdmin: Boolean = false,
    val restaurantId: String = "",
    val restaurantName: String = "",
    val storeSlug: String = "",
    val branch: String = "",
    val permissions: List<String> = emptyList(),
    val isImpersonating: Boolean = false
)

data class SessionData(
    val accessToken: String,
    val refreshToken: String = "",
    val expiresAtMs: Long,
    val user: StaffUser
)

data class ProductItem(
    val id: String,
    val title: String,
    val price: Double,
    val categoryId: String = "General",
    val categoryName: String = "General",
    val imageUrl: String? = null,
    val stock: Double? = null,
    val trackStock: Boolean = false,
    val isActive: Boolean = true,
    val chargesTaper: Boolean = false,
    val taperPrice: Double = 1.0,
    val sendToKitchen: Boolean = true
)

data class OrderLineItem(
    val id: String = "",
    val productId: String = "",
    val title: String,
    val price: Double,
    val quantity: Int,
    val notes: String = "",
    val skipKitchen: Boolean = false,
    val ready: Boolean = false,
    val takeaway: Boolean = false
)

data class IssuedInvoiceInfo(
    val formattedNumber: String = "",
    val emisorRuc: String = "",
    val emisorRazonSocial: String = "",
    val emisorDireccion: String = "",
    val subtotal: Double = 0.0,
    val igv: Double = 0.0,
    val total: Double = 0.0,
    val amountInWords: String = "",
    val qrString: String = "",
    val hash: String = ""
)

data class OrderRecord(
    val id: String,
    val tempId: Long? = null,
    val waiterId: String = "",
    val waiterName: String = "",
    val tableNumber: String? = null,
    val orderType: String = "mesa",
    val items: List<OrderLineItem> = emptyList(),
    val subtotal: Double = 0.0,
    val takeawayCharge: Double = 0.0,
    val total: Double = 0.0,
    val status: String = "pending",
    val paymentStatus: String = "pending",
    val paymentMethod: String = "efectivo",
    val archived: Boolean = false,
    val customerName: String = "",
    val customerPhone: String = "",
    val customerDoc: String = "",
    val customerDocType: String = "",
    val docType: String = "NTV",
    val notes: String = "",
    val createdAt: String = "",
    val updatedAt: String = "",
    val isPendingSync: Boolean = false,
    val issuedInvoice: IssuedInvoiceInfo? = null
)

data class RestaurantTable(
    val id: String,
    val number: String,
    val label: String,
    val capacity: Int = 4,
    val zone: String = "Salón Principal",
    val isActive: Boolean = true
)

data class CashShiftInfo(
    val id: String = "",
    val status: String = "closed",
    val openedAt: String = "",
    val cashierName: String = "",
    val initialAmount: Double = 0.0,
    val initialYapeAmount: Double = 0.0
)

data class PaymentMethodSummary(
    val key: String,
    val name: String,
    val amount: Double,
    val count: Int,
    val percent: Int
)

data class CashMovement(
    val id: String,
    val type: String,
    val amount: Double,
    val reason: String,
    val responsible: String,
    val createdAt: String = "",
    val isPendingSync: Boolean = false
)

data class CashShiftSummary(
    val totalInCash: Double = 0.0,
    val initialAmount: Double = 0.0,
    val initialYapeAmount: Double = 0.0,
    val totalInYape: Double = 0.0,
    val totalSales: Double = 0.0,
    val salesCount: Int = 0,
    val avgTicket: Double = 0.0,
    val hoursActive: Int = 0,
    val minsActive: Int = 0,
    val totalEgresos: Double = 0.0,
    val totalAdelantos: Double = 0.0,
    val totalIngresos: Double = 0.0
)

data class CashShiftSnapshot(
    val isOpen: Boolean = false,
    val activeShift: CashShiftInfo? = null,
    val summary: CashShiftSummary = CashShiftSummary(),
    val paymentMethods: List<PaymentMethodSummary> = emptyList(),
    val movements: List<CashMovement> = emptyList()
)

data class AdminCategoryItem(
    val id: String,
    val name: String,
    val slug: String = ""
)

data class SuperAdminOverviewData(
    val totalAccounts: Int = 0,
    val activeSubscriptions: Int = 0,
    val mrr: Double = 0.0,
    val totalProcessedSales: Double = 0.0,
    val totalUsers: Int = 0,
    val pendingApprovalsCount: Int = 0
)

data class SuperAdminAccountItem(
    val id: String,
    val name: String,
    val slug: String,
    val ruc: String = "",
    val planId: String = "",
    val planName: String = "",
    val status: String = "active",
    val ownerName: String = "",
    val ownerEmail: String = "",
    val phone: String = "",
    val salesCount: Int = 0,
    val totalRevenue: Double = 0.0,
    val productsCount: Int = 0
)

data class SuperAdminSubscriptionItem(
    val id: String,
    val accountId: String,
    val accountName: String,
    val planId: String = "",
    val planName: String = "",
    val billingCycle: String = "monthly",
    val price: Double = 0.0,
    val status: String = "active",
    val startDate: String = "",
    val nextBillingDate: String = "",
    val autoRenew: Boolean = false,
    val pausedAt: String? = null,
    val pausedRemainingMs: Long? = null
)

data class SuperAdminPendingPaymentItem(
    val id: String,
    val accountId: String,
    val accountName: String,
    val planId: String = "",
    val planName: String = "",
    val amount: Double = 0.0,
    val billingCycle: String = "monthly",
    val method: String = "yape",
    val reference: String = "",
    val voucherUrl: String = "",
    val status: String = "pending",
    val createdAt: String = "",
    val notes: String = ""
)

data class SubscriptionPaymentDetails(
    val yapeActive: Boolean = false,
    val yapeNumber: String = "",
    val yapeHolder: String = "",
    val bankActive: Boolean = false,
    val bankName: String = "",
    val bankAccount: String = "",
    val bankCci: String = "",
    val bankHolder: String = ""
)

data class RestaurantTicketSettings(
    val name: String = "",
    val ruc: String = "",
    val address: String = "",
    val phone: String = "",
    val logoUrl: String = "",
    val ticketFooter: String = "¡Gracias por su preferencia!",
    val ticketLegal: String = "Comprobante sin valor tributario"
)

data class CustomerRecord(
    val id: String = "",
    val name: String = "",
    val phone: String = "",
    val docType: String = "DNI",
    val docNumber: String = ""
)

data class TenantSubscriptionStatus(
    val isBlocked: Boolean = false,
    val status: String = "active",
    val reason: String = "none",
    val title: String = "",
    val message: String = "",
    val accountName: String = "",
    val tenantSlug: String = "",
    val planId: String = "",
    val planName: String = "",
    val billingCycle: String = "monthly",
    val price: Double = 0.0,
    val nextBillingDate: String? = null,
    val pausedRemainingMs: Long? = null,
    val daysOverdue: Int = 0,
    val contactPhone: String = "",
    val paymentDetails: SubscriptionPaymentDetails = SubscriptionPaymentDetails()
)

data class OfflineSnapshot(
    val tables: List<RestaurantTable> = emptyList(),
    val products: List<ProductItem> = emptyList(),
    val orders: List<OrderRecord> = emptyList(),
    val cashShift: CashShiftSnapshot = CashShiftSnapshot(),
    val hasBillingPermission: Boolean = false,
    val savedAtMs: Long = 0L,
    val categories: List<AdminCategoryItem> = emptyList(),
    val superAdminOverview: SuperAdminOverviewData? = null,
    val superAdminAccounts: List<SuperAdminAccountItem> = emptyList(),
    val superAdminSubscriptions: List<SuperAdminSubscriptionItem> = emptyList(),
    val superAdminPendingPayments: List<SuperAdminPendingPaymentItem> = emptyList(),
    val subscriptionStatus: TenantSubscriptionStatus? = null,
    val maxProducts: Int? = null,
    val productsLimitType: String = "unlimited"
)

enum class PendingOpType {
    CREATE_ORDER,
    UPDATE_ORDER_ITEMS,
    UPDATE_ORDER_STATUS,
    PAY_ORDER,
    CANCEL_ORDER,
    ADD_CASH_MOVEMENT,
    OPEN_CASH_SHIFT,
    CLOSE_CASH_SHIFT,
    UPDATE_PRODUCT,
    CREATE_PRODUCT
}

data class PendingOp(
    val opId: String,
    val type: PendingOpType,
    val targetOrderId: String? = null,
    val tempId: Long? = null,
    val payloadJson: String,
    val createdAtMs: Long = System.currentTimeMillis()
)

class OfflineException(
    message: String = "Sin conexión a internet",
    cause: Throwable? = null
) : Exception(message, cause)

class SessionExpiredException(
    message: String = "Tu sesión expiró. Inicia sesión nuevamente.",
    cause: Throwable? = null
) : Exception(message, cause)

class RepositoryException(
    message: String,
    val httpStatus: Int = 0,
    val errorCode: String? = null,
    cause: Throwable? = null
) : Exception(message, cause)

internal fun JSONObject.safeString(vararg keys: String, default: String = ""): String {
    for (key in keys) {
        if (has(key) && !isNull(key)) {
            val raw = optString(key, "").trim()
            if (raw.isNotEmpty() && !raw.equals("null", ignoreCase = true)) {
                return raw
            }
        }
    }
    return default
}

internal fun JSONObject.safeNullableString(vararg keys: String): String? {
    for (key in keys) {
        if (has(key) && !isNull(key)) {
            val raw = optString(key, "").trim()
            if (raw.isNotEmpty() && !raw.equals("null", ignoreCase = true)) {
                return raw
            }
        }
    }
    return null
}

internal fun JSONObject.safeDouble(vararg keys: String, default: Double = 0.0): Double {
    for (key in keys) {
        if (has(key) && !isNull(key)) {
            val value = optDouble(key, Double.NaN)
            if (!value.isNaN() && !value.isInfinite()) {
                return value
            }
            val raw = optString(key, "").trim().toDoubleOrNull()
            if (raw != null && !raw.isNaN() && !raw.isInfinite()) {
                return raw
            }
        }
    }
    return default
}

internal fun JSONObject.safeNullableDouble(vararg keys: String): Double? {
    for (key in keys) {
        if (has(key) && !isNull(key)) {
            val value = optDouble(key, Double.NaN)
            if (!value.isNaN() && !value.isInfinite()) {
                return value
            }
            val raw = optString(key, "").trim().toDoubleOrNull()
            if (raw != null && !raw.isNaN() && !raw.isInfinite()) {
                return raw
            }
        }
    }
    return null
}

internal fun JSONObject.safeInt(vararg keys: String, default: Int = 0): Int {
    for (key in keys) {
        if (has(key) && !isNull(key)) {
            val raw = opt(key)
            when (raw) {
                is Number -> return raw.toInt()
                is String -> raw.trim().toIntOrNull()?.let { return it }
            }
        }
    }
    return default
}

internal fun JSONObject.safeNullableLong(vararg keys: String): Long? {
    for (key in keys) {
        if (has(key) && !isNull(key)) {
            val raw = opt(key)
            when (raw) {
                is Number -> return raw.toLong()
                is String -> raw.trim().toLongOrNull()?.let { return it }
            }
        }
    }
    return null
}

internal fun JSONObject.safeBoolean(vararg keys: String, default: Boolean = false): Boolean {
    for (key in keys) {
        if (has(key) && !isNull(key)) {
            val raw = opt(key)
            when (raw) {
                is Boolean -> return raw
                is Number -> return raw.toInt() != 0
                is String -> {
                    val norm = raw.trim().lowercase()
                    if (norm == "true" || norm == "1") return true
                    if (norm == "false" || norm == "0") return false
                }
            }
        }
    }
    return default
}

object ModelJson {

    fun staffUserToJson(user: StaffUser): JSONObject {
        val perms = JSONArray()
        user.permissions.forEach { perms.put(it) }
        return JSONObject().apply {
            put("uid", user.uid)
            put("email", user.email)
            put("name", user.name)
            put("dni", user.dni)
            put("role", user.role)
            put("isSuperAdmin", user.isSuperAdmin)
            put("restaurantId", user.restaurantId)
            put("restaurantName", user.restaurantName)
            put("storeSlug", user.storeSlug)
            put("branch", user.branch)
            put("permissions", perms)
            put("isImpersonating", user.isImpersonating)
        }
    }

    fun staffUserFromJson(json: JSONObject): StaffUser {
        val perms = mutableListOf<String>()
        val permsArray = json.optJSONArray("permissions")
        if (permsArray != null) {
            for (i in 0 until permsArray.length()) {
                val p = permsArray.optString(i, "").trim()
                if (p.isNotEmpty() && !p.equals("null", ignoreCase = true)) {
                    perms.add(p)
                }
            }
        }
        val restaurantId = json.safeString("restaurantId", "restaurant_id", "accountId", "tenantId")
        val role = json.safeString("role", default = "staff").lowercase()
        return StaffUser(
            uid = json.safeString("uid", "id"),
            email = json.safeString("email"),
            name = json.safeString("name"),
            dni = json.safeString("dni"),
            role = role,
            isSuperAdmin = json.safeBoolean("isSuperAdmin", "is_super_admin", default = role == "superadmin"),
            restaurantId = restaurantId,
            restaurantName = json.safeString("restaurantName", "restaurant_name"),
            storeSlug = json.safeString("storeSlug", "store_slug", "slug"),
            branch = json.safeString("branch"),
            permissions = perms,
            isImpersonating = json.safeBoolean("isImpersonating", "is_impersonating", default = false)
        )
    }

    fun sessionToJson(session: SessionData): JSONObject = JSONObject().apply {
        put("accessToken", session.accessToken)
        put("refreshToken", session.refreshToken)
        put("expiresAtMs", session.expiresAtMs)
        put("user", staffUserToJson(session.user))
    }

    fun sessionFromJson(json: JSONObject): SessionData {
        val userObj = json.optJSONObject("user") ?: JSONObject()
        return SessionData(
            accessToken = json.safeString("accessToken", "token"),
            refreshToken = json.safeString("refreshToken", "refresh_token"),
            expiresAtMs = json.optLong("expiresAtMs", 0L),
            user = staffUserFromJson(userObj)
        )
    }

    fun productToJson(item: ProductItem): JSONObject = JSONObject().apply {
        put("id", item.id)
        put("title", item.title)
        put("price", item.price)
        put("categoryId", item.categoryId)
        put("categoryName", item.categoryName)
        if (item.imageUrl != null) put("imageUrl", item.imageUrl) else put("imageUrl", JSONObject.NULL)
        if (item.stock != null) put("stock", item.stock) else put("stock", JSONObject.NULL)
        put("trackStock", item.trackStock)
        put("isActive", item.isActive)
        put("chargesTaper", item.chargesTaper)
        put("taperPrice", item.taperPrice)
        put("sendToKitchen", item.sendToKitchen)
    }

    fun productFromJson(json: JSONObject): ProductItem {
        val extra = json.optJSONObject("extra_data")
        val catName = json.safeString("categoryName", "category_name", "category", "original_category", default = "General")
        val catId = json.safeString("categoryId", "category_id", default = catName)
        val rawTaperPrice = json.safeDouble("taperPrice", "taper_price", default = 1.0)
        val hasTopTrack = (json.has("trackStock") && !json.isNull("trackStock")) ||
            (json.has("track_stock") && !json.isNull("track_stock"))
        val trackStock = if (hasTopTrack) {
            json.safeBoolean("trackStock", "track_stock", default = false)
        } else {
            extra?.safeBoolean("trackStock", "track_stock", default = false) ?: false
        }
        val stock = if (json.has("stock")) {
            json.safeNullableDouble("stock")
        } else {
            extra?.safeNullableDouble("stock")
        }
        val hasTopSendToKitchen = (json.has("sendToKitchen") && !json.isNull("sendToKitchen")) ||
            (json.has("send_to_kitchen") && !json.isNull("send_to_kitchen"))
        val sendToKitchen = if (hasTopSendToKitchen) {
            json.safeBoolean("sendToKitchen", "send_to_kitchen", default = true)
        } else {
            extra?.safeBoolean("sendToKitchen", "send_to_kitchen", default = true) ?: true
        }
        val title = json.safeString("title", "name", default = "Producto")
        val hasExplicitTaper = json.has("chargesTaper") && !json.isNull("chargesTaper") ||
            json.has("charges_taper") && !json.isNull("charges_taper") ||
            json.has("takeaway_tax_enabled") && !json.isNull("takeaway_tax_enabled")
        val isDrinkOrSnack = Regex(
            "(bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina)",
            RegexOption.IGNORE_CASE
        ).containsMatchIn("$catName $title")
        val chargesTaper = if (hasExplicitTaper) {
            json.safeBoolean("chargesTaper", "charges_taper", "takeaway_tax_enabled", default = !isDrinkOrSnack)
        } else {
            !isDrinkOrSnack
        }
        return ProductItem(
            id = json.safeString("id", "ventify_id"),
            title = title,
            price = json.safeDouble("price", default = 0.0),
            categoryId = catId,
            categoryName = catName,
            imageUrl = json.safeNullableString("imageUrl", "image_url", "image"),
            stock = stock,
            trackStock = trackStock,
            isActive = json.safeBoolean("isActive", "is_active", default = true),
            chargesTaper = chargesTaper,
            taperPrice = if (rawTaperPrice > 0.0) rawTaperPrice else 1.0,
            sendToKitchen = sendToKitchen
        )
    }

    fun orderLineToJson(line: OrderLineItem): JSONObject = JSONObject().apply {
        put("id", line.id.ifBlank { line.productId })
        put("product_id", line.productId.ifBlank { line.id })
        put("title", line.title)
        put("price", line.price)
        put("quantity", line.quantity)
        put("notes", line.notes)
        put("skip_kitchen", line.skipKitchen)
        put("ready", line.ready)
        put("takeaway", line.takeaway)
    }

    fun orderLineFromJson(json: JSONObject): OrderLineItem {
        val id = json.safeString("id", "productId", "product_id")
        val productId = json.safeString("productId", "product_id", "id")
        return OrderLineItem(
            id = id,
            productId = productId,
            title = json.safeString("title", "name", default = "Producto"),
            price = json.safeDouble("price", default = 0.0),
            quantity = json.safeInt("quantity", "qty", default = 1),
            notes = json.safeString("notes"),
            skipKitchen = json.safeBoolean("skipKitchen", "skip_kitchen", default = false),
            ready = json.safeBoolean("ready", default = false),
            takeaway = json.safeBoolean("takeaway", default = false)
        )
    }

    fun orderToJson(order: OrderRecord): JSONObject {
        val itemsArr = JSONArray()
        order.items.forEach { itemsArr.put(orderLineToJson(it)) }
        return JSONObject().apply {
            put("id", order.id)
            if (order.tempId != null) put("tempId", order.tempId) else put("tempId", JSONObject.NULL)
            put("waiterId", order.waiterId)
            put("waiterName", order.waiterName)
            if (order.tableNumber != null) put("tableNumber", order.tableNumber) else put("tableNumber", JSONObject.NULL)
            put("orderType", order.orderType)
            put("items", itemsArr)
            put("subtotal", order.subtotal)
            put("takeawayCharge", order.takeawayCharge)
            put("total", order.total)
            put("status", order.status)
            put("paymentStatus", order.paymentStatus)
            put("paymentMethod", order.paymentMethod)
            put("archived", order.archived)
            put("customerName", order.customerName)
            put("customerPhone", order.customerPhone)
            put("customerDoc", order.customerDoc)
            put("customerDocType", order.customerDocType)
            put("docType", order.docType)
            put("notes", order.notes)
            put("createdAt", order.createdAt)
            put("updatedAt", order.updatedAt)
            put("isPendingSync", order.isPendingSync)
            if (order.issuedInvoice != null) {
                put("issuedInvoice", issuedInvoiceToJson(order.issuedInvoice))
            }
        }
    }

    fun issuedInvoiceToJson(inv: IssuedInvoiceInfo): JSONObject = JSONObject().apply {
        put("formattedNumber", inv.formattedNumber)
        put("emisorRuc", inv.emisorRuc)
        put("emisorRazonSocial", inv.emisorRazonSocial)
        put("emisorDireccion", inv.emisorDireccion)
        put("subtotal", inv.subtotal)
        put("igv", inv.igv)
        put("total", inv.total)
        put("amountInWords", inv.amountInWords)
        put("qrString", inv.qrString)
        put("hash", inv.hash)
    }

    fun issuedInvoiceFromJson(json: JSONObject): IssuedInvoiceInfo {
        val emisor = json.optJSONObject("emisor")
        val totals = json.optJSONObject("totals")
        return IssuedInvoiceInfo(
            formattedNumber = json.safeString("formattedNumber", "formatted_number"),
            emisorRuc = json.safeString("emisorRuc").ifBlank { emisor?.safeString("ruc").orEmpty() },
            emisorRazonSocial = json.safeString("emisorRazonSocial").ifBlank { emisor?.safeString("razonSocial").orEmpty() },
            emisorDireccion = json.safeString("emisorDireccion").ifBlank { emisor?.safeString("direccion").orEmpty() },
            subtotal = json.safeDouble("subtotal", default = totals?.safeDouble("opGravada", default = 0.0) ?: 0.0),
            igv = json.safeDouble("igv", default = totals?.safeDouble("igv", default = 0.0) ?: 0.0),
            total = json.safeDouble("total", default = totals?.safeDouble("total", default = 0.0) ?: 0.0),
            amountInWords = json.safeString("amountInWords", "amount_in_words"),
            qrString = json.safeString("qrString", "qr_string"),
            hash = json.safeString("hash")
        )
    }

    fun orderFromJson(json: JSONObject): OrderRecord {
        val itemsList = mutableListOf<OrderLineItem>()
        val itemsArr = json.optJSONArray("items")
        if (itemsArr != null) {
            for (i in 0 until itemsArr.length()) {
                itemsArr.optJSONObject(i)?.let { itemsList.add(orderLineFromJson(it)) }
            }
        }
        val parsedTempId = json.safeNullableLong("tempId", "temp_id")
        val id = json.safeString("id").ifBlank { parsedTempId?.toString().orEmpty() }
        return OrderRecord(
            id = id,
            tempId = parsedTempId,
            waiterId = json.safeString("waiterId", "waiter_id"),
            waiterName = json.safeString("waiterName", "waiter_name"),
            tableNumber = json.safeNullableString("tableNumber", "table_number"),
            orderType = json.safeString("orderType", "order_type", default = "mesa"),
            items = itemsList,
            subtotal = json.safeDouble("subtotal", default = 0.0),
            takeawayCharge = json.safeDouble("takeawayCharge", "takeaway_charge", default = 0.0),
            total = json.safeDouble("total", default = 0.0),
            status = json.safeString("status", default = "pending"),
            paymentStatus = json.safeString("paymentStatus", "payment_status", default = "pending"),
            paymentMethod = json.safeString("paymentMethod", "payment_method", default = "efectivo"),
            archived = json.safeBoolean("archived", default = false),
            customerName = json.safeString("customerName", "customer_name"),
            customerPhone = json.safeString("customerPhone", "customer_phone"),
            customerDoc = json.safeString("customerDoc", "customer_doc"),
            customerDocType = json.safeString("customerDocType", "customer_doc_type"),
            docType = json.safeString("docType", "doc_type", default = "NTV"),
            notes = json.safeString("notes"),
            createdAt = json.safeString("createdAt", "created_at"),
            updatedAt = json.safeString("updatedAt", "updated_at"),
            isPendingSync = json.safeBoolean("isPendingSync", "is_pending_sync", default = false),
            issuedInvoice = json.optJSONObject("issuedInvoice")?.let { issuedInvoiceFromJson(it) }
        )
    }

    fun tableToJson(table: RestaurantTable): JSONObject = JSONObject().apply {
        put("id", table.id)
        put("number", table.number)
        put("label", table.label)
        put("capacity", table.capacity)
        put("zone", table.zone)
        put("isActive", table.isActive)
    }

    fun tableFromJson(json: JSONObject): RestaurantTable {
        val number = json.safeString("number")
        val label = json.safeString("label", "name").ifBlank {
            if (number.isNotBlank()) "Mesa $number" else "Mesa"
        }
        val id = json.safeString("id").ifBlank { "table_$number" }
        val capacity = json.safeInt("capacity", default = 4).let { if (it > 0) it else 4 }
        return RestaurantTable(
            id = id,
            number = number,
            label = label,
            capacity = capacity,
            zone = json.safeString("zone", default = "Salón Principal"),
            isActive = json.safeBoolean("isActive", "is_active", default = true)
        )
    }

    fun cashShiftInfoToJson(info: CashShiftInfo): JSONObject = JSONObject().apply {
        put("id", info.id)
        put("status", info.status)
        put("openedAt", info.openedAt)
        put("cashierName", info.cashierName)
        put("initialAmount", info.initialAmount)
        put("initialYapeAmount", info.initialYapeAmount)
    }

    fun cashShiftInfoFromJson(json: JSONObject): CashShiftInfo = CashShiftInfo(
        id = json.safeString("id"),
        status = json.safeString("status", default = "closed"),
        openedAt = json.safeString("openedAt", "opened_at"),
        cashierName = json.safeString("cashierName", "cashier_name"),
        initialAmount = json.safeDouble("initialAmount", "initial_amount", default = 0.0),
        initialYapeAmount = json.safeDouble("initialYapeAmount", "initial_yape_amount", default = 0.0)
    )

    fun paymentMethodSummaryToJson(summary: PaymentMethodSummary): JSONObject = JSONObject().apply {
        put("key", summary.key)
        put("name", summary.name)
        put("amount", summary.amount)
        put("count", summary.count)
        put("percent", summary.percent)
    }

    fun paymentMethodSummaryFromJson(json: JSONObject): PaymentMethodSummary = PaymentMethodSummary(
        key = json.safeString("key"),
        name = json.safeString("name"),
        amount = json.safeDouble("amount", default = 0.0),
        count = json.safeInt("count", default = 0),
        percent = json.safeInt("percent", default = 0)
    )

    fun cashMovementToJson(movement: CashMovement): JSONObject = JSONObject().apply {
        put("id", movement.id)
        put("type", movement.type)
        put("amount", movement.amount)
        put("reason", movement.reason)
        put("responsible", movement.responsible)
        put("createdAt", movement.createdAt)
        put("isPendingSync", movement.isPendingSync)
    }

    fun cashMovementFromJson(json: JSONObject): CashMovement = CashMovement(
        id = json.safeString("id"),
        type = json.safeString("type", default = "egreso"),
        amount = json.safeDouble("amount", default = 0.0),
        reason = json.safeString("reason", "description"),
        responsible = json.safeString("responsible"),
        createdAt = json.safeString("createdAt", "created_at"),
        isPendingSync = json.safeBoolean("isPendingSync", "is_pending_sync", default = false)
    )

    fun cashShiftSummaryToJson(summary: CashShiftSummary): JSONObject = JSONObject().apply {
        put("totalInCash", summary.totalInCash)
        put("initialAmount", summary.initialAmount)
        put("initialYapeAmount", summary.initialYapeAmount)
        put("totalInYape", summary.totalInYape)
        put("totalSales", summary.totalSales)
        put("salesCount", summary.salesCount)
        put("avgTicket", summary.avgTicket)
        put("hoursActive", summary.hoursActive)
        put("minsActive", summary.minsActive)
        put("totalEgresos", summary.totalEgresos)
        put("totalAdelantos", summary.totalAdelantos)
        put("totalIngresos", summary.totalIngresos)
    }

    fun cashShiftSummaryFromJson(json: JSONObject): CashShiftSummary = CashShiftSummary(
        totalInCash = json.safeDouble("totalInCash", "total_in_cash", default = 0.0),
        initialAmount = json.safeDouble("initialAmount", "initial_amount", default = 0.0),
        initialYapeAmount = json.safeDouble("initialYapeAmount", "initial_yape_amount", default = 0.0),
        totalInYape = json.safeDouble("totalInYape", "total_in_yape", default = 0.0),
        totalSales = json.safeDouble("totalSales", "total_sales", default = 0.0),
        salesCount = json.safeInt("salesCount", "sales_count", default = 0),
        avgTicket = json.safeDouble("avgTicket", "avg_ticket", default = 0.0),
        hoursActive = json.safeInt("hoursActive", "hours_active", default = 0),
        minsActive = json.safeInt("minsActive", "mins_active", default = 0),
        totalEgresos = json.safeDouble("totalEgresos", "total_egresos", default = 0.0),
        totalAdelantos = json.safeDouble("totalAdelantos", "total_adelantos", default = 0.0),
        totalIngresos = json.safeDouble("totalIngresos", "total_ingresos", default = 0.0)
    )

    fun cashShiftToJson(shift: CashShiftSnapshot): JSONObject {
        val methodsArr = JSONArray()
        shift.paymentMethods.forEach { methodsArr.put(paymentMethodSummaryToJson(it)) }
        val movementsArr = JSONArray()
        shift.movements.forEach { movementsArr.put(cashMovementToJson(it)) }
        return JSONObject().apply {
            put("isOpen", shift.isOpen)
            if (shift.activeShift != null) {
                put("activeShift", cashShiftInfoToJson(shift.activeShift))
            } else {
                put("activeShift", JSONObject.NULL)
            }
            put("summary", cashShiftSummaryToJson(shift.summary))
            put("paymentMethods", methodsArr)
            put("movements", movementsArr)
        }
    }

    fun cashShiftFromJson(json: JSONObject): CashShiftSnapshot {
        val activeObj = json.optJSONObject("activeShift")
        val activeShift = activeObj?.let { cashShiftInfoFromJson(it) }
        val isOpen = json.safeBoolean("isOpen", "is_open", default = activeShift?.status == "open")

        val summaryObj = json.optJSONObject("summary")
        val summary = summaryObj?.let { cashShiftSummaryFromJson(it) } ?: CashShiftSummary()

        val methodsList = mutableListOf<PaymentMethodSummary>()
        val methodsArr = json.optJSONArray("paymentMethods")
        if (methodsArr != null) {
            for (i in 0 until methodsArr.length()) {
                methodsArr.optJSONObject(i)?.let { methodsList.add(paymentMethodSummaryFromJson(it)) }
            }
        }

        val movementsList = mutableListOf<CashMovement>()
        val movementsArr = json.optJSONArray("movements")
            ?: json.optJSONArray("egresosList")
            ?: json.optJSONArray("allMovements")
        if (movementsArr != null) {
            for (i in 0 until movementsArr.length()) {
                movementsArr.optJSONObject(i)?.let { movementsList.add(cashMovementFromJson(it)) }
            }
        }

        return CashShiftSnapshot(
            isOpen = isOpen,
            activeShift = activeShift,
            summary = summary,
            paymentMethods = methodsList,
            movements = movementsList
        )
    }

    fun adminCategoryToJson(item: AdminCategoryItem): JSONObject = JSONObject().apply {
        put("id", item.id)
        put("name", item.name)
        put("slug", item.slug)
    }

    fun adminCategoryFromJson(json: JSONObject): AdminCategoryItem = AdminCategoryItem(
        id = json.safeString("id"),
        name = json.safeString("name"),
        slug = json.safeString("slug")
    )

    fun superAdminOverviewToJson(overview: SuperAdminOverviewData): JSONObject = JSONObject().apply {
        put("totalAccounts", overview.totalAccounts)
        put("activeSubscriptions", overview.activeSubscriptions)
        put("mrr", overview.mrr)
        put("totalProcessedSales", overview.totalProcessedSales)
        put("totalUsers", overview.totalUsers)
        put("pendingApprovalsCount", overview.pendingApprovalsCount)
    }

    fun superAdminOverviewFromJson(json: JSONObject): SuperAdminOverviewData {
        val src = json.optJSONObject("kpis") ?: json
        return SuperAdminOverviewData(
            totalAccounts = src.safeInt("totalAccounts", "total_accounts", default = 0),
            activeSubscriptions = src.safeInt("activeSubscriptions", "active_subscriptions", default = 0),
            mrr = src.safeDouble("mrr", default = 0.0),
            totalProcessedSales = src.safeDouble("totalProcessedSales", "total_processed_sales", default = 0.0),
            totalUsers = src.safeInt("totalUsers", "total_users", default = 0),
            pendingApprovalsCount = src.safeInt("pendingApprovalsCount", "pending_approvals_count", default = 0)
        )
    }

    fun superAdminAccountToJson(account: SuperAdminAccountItem): JSONObject = JSONObject().apply {
        put("id", account.id)
        put("name", account.name)
        put("slug", account.slug)
        put("ruc", account.ruc)
        put("planId", account.planId)
        put("planName", account.planName)
        put("status", account.status)
        put("ownerName", account.ownerName)
        put("ownerEmail", account.ownerEmail)
        put("phone", account.phone)
        put("salesCount", account.salesCount)
        put("totalRevenue", account.totalRevenue)
        put("productsCount", account.productsCount)
    }

    fun superAdminAccountFromJson(json: JSONObject): SuperAdminAccountItem = SuperAdminAccountItem(
        id = json.safeString("id"),
        name = json.safeString("name"),
        slug = json.safeString("slug"),
        ruc = json.safeString("ruc"),
        planId = json.safeString("planId", "plan_id"),
        planName = json.safeString("planName", "plan_name"),
        status = json.safeString("status", default = "active"),
        ownerName = json.safeString("ownerName", "owner_name"),
        ownerEmail = json.safeString("ownerEmail", "owner_email"),
        phone = json.safeString("phone"),
        salesCount = json.safeInt("salesCount", "sales_count", default = 0),
        totalRevenue = json.safeDouble("totalRevenue", "total_revenue", default = 0.0),
        productsCount = json.safeInt("productsCount", "products_count", default = 0)
    )

    fun superAdminSubscriptionToJson(sub: SuperAdminSubscriptionItem): JSONObject = JSONObject().apply {
        put("id", sub.id)
        put("accountId", sub.accountId)
        put("accountName", sub.accountName)
        put("planId", sub.planId)
        put("planName", sub.planName)
        put("billingCycle", sub.billingCycle)
        put("price", sub.price)
        put("status", sub.status)
        put("startDate", sub.startDate)
        put("nextBillingDate", sub.nextBillingDate)
        put("autoRenew", sub.autoRenew)
        if (sub.pausedAt != null) put("pausedAt", sub.pausedAt) else put("pausedAt", JSONObject.NULL)
        if (sub.pausedRemainingMs != null) put("pausedRemainingMs", sub.pausedRemainingMs) else put("pausedRemainingMs", JSONObject.NULL)
    }

    fun superAdminSubscriptionFromJson(json: JSONObject): SuperAdminSubscriptionItem = SuperAdminSubscriptionItem(
        id = json.safeString("id"),
        accountId = json.safeString("accountId", "account_id"),
        accountName = json.safeString("accountName", "account_name"),
        planId = json.safeString("planId", "plan_id"),
        planName = json.safeString("planName", "plan_name"),
        billingCycle = json.safeString("billingCycle", "billing_cycle", default = "monthly"),
        price = json.safeDouble("price", default = 0.0),
        status = json.safeString("status", default = "active"),
        startDate = json.safeString("startDate", "start_date"),
        nextBillingDate = json.safeString("nextBillingDate", "next_billing_date"),
        autoRenew = json.safeBoolean("autoRenew", "auto_renew", default = false),
        pausedAt = json.safeNullableString("pausedAt", "paused_at"),
        pausedRemainingMs = json.safeNullableLong("pausedRemainingMs", "paused_remaining_ms")
    )

    fun superAdminPendingPaymentToJson(item: SuperAdminPendingPaymentItem): JSONObject = JSONObject().apply {
        put("id", item.id)
        put("accountId", item.accountId)
        put("accountName", item.accountName)
        put("planId", item.planId)
        put("planName", item.planName)
        put("amount", item.amount)
        put("billingCycle", item.billingCycle)
        put("method", item.method)
        put("reference", item.reference)
        put("voucherUrl", item.voucherUrl)
        put("status", item.status)
        put("createdAt", item.createdAt)
        put("notes", item.notes)
    }

    fun superAdminPendingPaymentFromJson(json: JSONObject): SuperAdminPendingPaymentItem = SuperAdminPendingPaymentItem(
        id = json.safeString("id"),
        accountId = json.safeString("accountId", "account_id"),
        accountName = json.safeString("accountName", "account_name"),
        planId = json.safeString("planId", "plan_id"),
        planName = json.safeString("planName", "plan_name"),
        amount = json.safeDouble("amount", default = 0.0),
        billingCycle = json.safeString("billingCycle", "billing_cycle", default = "monthly"),
        method = json.safeString("method", default = "yape"),
        reference = json.safeString("reference"),
        voucherUrl = json.safeString("voucherUrl", "voucher_url"),
        status = json.safeString("status", default = "pending"),
        createdAt = json.safeString("createdAt", "created_at"),
        notes = json.safeString("notes")
    )

    fun subscriptionPaymentDetailsToJson(details: SubscriptionPaymentDetails): JSONObject = JSONObject().apply {
        put("yapeActive", details.yapeActive)
        put("yapeNumber", details.yapeNumber)
        put("yapeHolder", details.yapeHolder)
        put("bankActive", details.bankActive)
        put("bankName", details.bankName)
        put("bankAccount", details.bankAccount)
        put("bankCci", details.bankCci)
        put("bankHolder", details.bankHolder)
    }

    fun subscriptionPaymentDetailsFromJson(json: JSONObject): SubscriptionPaymentDetails = SubscriptionPaymentDetails(
        yapeActive = json.safeBoolean("yapeActive", "yape_active", default = false),
        yapeNumber = json.safeString("yapeNumber", "yape_number"),
        yapeHolder = json.safeString("yapeHolder", "yape_holder"),
        bankActive = json.safeBoolean("bankActive", "bank_active", default = false),
        bankName = json.safeString("bankName", "bank_name"),
        bankAccount = json.safeString("bankAccount", "bank_account"),
        bankCci = json.safeString("bankCci", "bank_cci"),
        bankHolder = json.safeString("bankHolder", "bank_holder")
    )

    fun tenantSubscriptionStatusToJson(sub: TenantSubscriptionStatus): JSONObject = JSONObject().apply {
        put("isBlocked", sub.isBlocked)
        put("status", sub.status)
        put("reason", sub.reason)
        put("title", sub.title)
        put("message", sub.message)
        put("accountName", sub.accountName)
        put("tenantSlug", sub.tenantSlug)
        put("planId", sub.planId)
        put("planName", sub.planName)
        put("billingCycle", sub.billingCycle)
        put("price", sub.price)
        if (sub.nextBillingDate != null) put("nextBillingDate", sub.nextBillingDate) else put("nextBillingDate", JSONObject.NULL)
        if (sub.pausedRemainingMs != null) put("pausedRemainingMs", sub.pausedRemainingMs) else put("pausedRemainingMs", JSONObject.NULL)
        put("daysOverdue", sub.daysOverdue)
        put("contactPhone", sub.contactPhone)
        put("paymentDetails", subscriptionPaymentDetailsToJson(sub.paymentDetails))
    }

    fun tenantSubscriptionStatusFromJson(json: JSONObject): TenantSubscriptionStatus = TenantSubscriptionStatus(
        isBlocked = json.safeBoolean("isBlocked", "is_blocked", default = false),
        status = json.safeString("status", default = "active"),
        reason = json.safeString("reason", default = "none"),
        title = json.safeString("title"),
        message = json.safeString("message"),
        accountName = json.safeString("accountName", "account_name"),
        tenantSlug = json.safeString("tenantSlug", "tenant_slug"),
        planId = json.safeString("planId", "plan_id"),
        planName = json.safeString("planName", "plan_name"),
        billingCycle = json.safeString("billingCycle", "billing_cycle", default = "monthly"),
        price = json.safeDouble("price", default = 0.0),
        nextBillingDate = json.safeNullableString("nextBillingDate", "next_billing_date"),
        pausedRemainingMs = json.safeNullableLong("pausedRemainingMs", "paused_remaining_ms"),
        daysOverdue = json.safeInt("daysOverdue", "days_overdue", default = 0),
        contactPhone = json.safeString("contactPhone", "contact_phone"),
        paymentDetails = json.optJSONObject("paymentDetails")?.let { subscriptionPaymentDetailsFromJson(it) }
            ?: SubscriptionPaymentDetails()
    )

    fun snapshotToJson(snapshot: OfflineSnapshot): JSONObject {
        val tablesArr = JSONArray()
        snapshot.tables.forEach { tablesArr.put(tableToJson(it)) }
        val productsArr = JSONArray()
        snapshot.products.forEach { productsArr.put(productToJson(it)) }
        val categoriesArr = JSONArray()
        snapshot.categories.forEach { categoriesArr.put(adminCategoryToJson(it)) }
        val ordersArr = JSONArray()
        snapshot.orders.forEach { ordersArr.put(orderToJson(it)) }
        val accountsArr = JSONArray()
        snapshot.superAdminAccounts.forEach { accountsArr.put(superAdminAccountToJson(it)) }
        val subsArr = JSONArray()
        snapshot.superAdminSubscriptions.forEach { subsArr.put(superAdminSubscriptionToJson(it)) }
        val pendingArr = JSONArray()
        snapshot.superAdminPendingPayments.forEach { pendingArr.put(superAdminPendingPaymentToJson(it)) }

        return JSONObject().apply {
            put("tables", tablesArr)
            put("products", productsArr)
            put("categories", categoriesArr)
            put("orders", ordersArr)
            put("cashShift", cashShiftToJson(snapshot.cashShift))
            put("hasBillingPermission", snapshot.hasBillingPermission)
            put("savedAtMs", snapshot.savedAtMs)
            if (snapshot.superAdminOverview != null) {
                put("superAdminOverview", superAdminOverviewToJson(snapshot.superAdminOverview))
            } else {
                put("superAdminOverview", JSONObject.NULL)
            }
            put("superAdminAccounts", accountsArr)
            put("superAdminSubscriptions", subsArr)
            put("superAdminPendingPayments", pendingArr)
            if (snapshot.subscriptionStatus != null) {
                put("subscriptionStatus", tenantSubscriptionStatusToJson(snapshot.subscriptionStatus))
            } else {
                put("subscriptionStatus", JSONObject.NULL)
            }
            if (snapshot.maxProducts != null) put("maxProducts", snapshot.maxProducts) else put("maxProducts", JSONObject.NULL)
            put("productsLimitType", snapshot.productsLimitType)
        }
    }

    fun snapshotFromJson(json: JSONObject): OfflineSnapshot {
        val tablesList = mutableListOf<RestaurantTable>()
        val tablesArr = json.optJSONArray("tables")
        if (tablesArr != null) {
            for (i in 0 until tablesArr.length()) {
                tablesArr.optJSONObject(i)?.let { tablesList.add(tableFromJson(it)) }
            }
        }

        val productsList = mutableListOf<ProductItem>()
        val productsArr = json.optJSONArray("products")
        if (productsArr != null) {
            for (i in 0 until productsArr.length()) {
                productsArr.optJSONObject(i)?.let { productsList.add(productFromJson(it)) }
            }
        }

        val categoriesList = mutableListOf<AdminCategoryItem>()
        val categoriesArr = json.optJSONArray("categories")
        if (categoriesArr != null) {
            for (i in 0 until categoriesArr.length()) {
                categoriesArr.optJSONObject(i)?.let { categoriesList.add(adminCategoryFromJson(it)) }
            }
        }

        val ordersList = mutableListOf<OrderRecord>()
        val ordersArr = json.optJSONArray("orders")
        if (ordersArr != null) {
            for (i in 0 until ordersArr.length()) {
                ordersArr.optJSONObject(i)?.let { ordersList.add(orderFromJson(it)) }
            }
        }

        val cashShift = json.optJSONObject("cashShift")?.let { cashShiftFromJson(it) } ?: CashShiftSnapshot()
        val superAdminOverview = json.optJSONObject("superAdminOverview")?.let { superAdminOverviewFromJson(it) }

        val superAdminAccounts = mutableListOf<SuperAdminAccountItem>()
        val accountsArr = json.optJSONArray("superAdminAccounts")
        if (accountsArr != null) {
            for (i in 0 until accountsArr.length()) {
                accountsArr.optJSONObject(i)?.let { superAdminAccounts.add(superAdminAccountFromJson(it)) }
            }
        }

        val superAdminSubscriptions = mutableListOf<SuperAdminSubscriptionItem>()
        val subsArr = json.optJSONArray("superAdminSubscriptions")
        if (subsArr != null) {
            for (i in 0 until subsArr.length()) {
                subsArr.optJSONObject(i)?.let { superAdminSubscriptions.add(superAdminSubscriptionFromJson(it)) }
            }
        }

        val superAdminPendingPayments = mutableListOf<SuperAdminPendingPaymentItem>()
        val pendingArr = json.optJSONArray("superAdminPendingPayments")
        if (pendingArr != null) {
            for (i in 0 until pendingArr.length()) {
                pendingArr.optJSONObject(i)?.let { superAdminPendingPayments.add(superAdminPendingPaymentFromJson(it)) }
            }
        }

        val subscriptionStatus = json.optJSONObject("subscriptionStatus")?.let { tenantSubscriptionStatusFromJson(it) }
        val maxProdRaw = if (json.has("maxProducts") && !json.isNull("maxProducts")) json.optInt("maxProducts", -1) else -1

        return OfflineSnapshot(
            tables = tablesList,
            products = productsList,
            orders = ordersList,
            cashShift = cashShift,
            hasBillingPermission = json.safeBoolean("hasBillingPermission", "has_billing_permission", default = false),
            savedAtMs = json.optLong("savedAtMs", 0L),
            categories = categoriesList,
            superAdminOverview = superAdminOverview,
            superAdminAccounts = superAdminAccounts,
            superAdminSubscriptions = superAdminSubscriptions,
            superAdminPendingPayments = superAdminPendingPayments,
            subscriptionStatus = subscriptionStatus,
            maxProducts = maxProdRaw.takeIf { it > 0 },
            productsLimitType = json.safeString("productsLimitType", default = "unlimited")
        )
    }

    fun pendingOpToJson(op: PendingOp): JSONObject = JSONObject().apply {
        put("opId", op.opId)
        put("type", op.type.name)
        if (op.targetOrderId != null) put("targetOrderId", op.targetOrderId) else put("targetOrderId", JSONObject.NULL)
        if (op.tempId != null) put("tempId", op.tempId) else put("tempId", JSONObject.NULL)
        put("payloadJson", op.payloadJson)
        put("createdAtMs", op.createdAtMs)
    }

    fun pendingOpFromJson(json: JSONObject): PendingOp {
        val rawType = json.safeString("type", default = PendingOpType.CREATE_ORDER.name)
        val opType = runCatching { PendingOpType.valueOf(rawType) }.getOrDefault(PendingOpType.CREATE_ORDER)
        return PendingOp(
            opId = json.safeString("opId"),
            type = opType,
            targetOrderId = json.safeNullableString("targetOrderId", "orderId"),
            tempId = json.safeNullableLong("tempId"),
            payloadJson = json.safeString("payloadJson", default = "{}"),
            createdAtMs = json.optLong("createdAtMs", System.currentTimeMillis())
        )
    }
}
