package app.komi.staff.data

import android.content.Context
import android.util.Base64
import app.komi.staff.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.URLEncoder
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLException

data class AdminCatalogResult(
    val products: List<ProductItem>,
    val categories: List<AdminCategoryItem>,
    val maxProducts: Int? = null,
    val productsLimitType: String = "unlimited"
)

data class DniRucLookupResult(
    val type: String,
    val number: String,
    val name: String,
    val address: String = "",
    val estado: String = "",
    val condicion: String = ""
)

class KomiRepository(
    context: Context,
    private val sessionStore: SessionStore,
    baseUrlOverride: String = BuildConfig.API_BASE_URL
) {
    @Suppress("unused")
    private val appContext = context.applicationContext
    private val baseUrl = baseUrlOverride.trimEnd('/')

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()

    suspend fun login(identifier: String, password: String): SessionData {
        val cleanId = identifier.trim()
        val bodyJson = JSONObject().apply {
            put("dni", cleanId)
            put("email", cleanId)
            put("password", password)
        }.toString()

        val rawResponse = executePublicPost("/api/admin/login", bodyJson)
        val root = try {
            JSONObject(rawResponse)
        } catch (e: Exception) {
            throw RepositoryException("Respuesta inválida del servidor al iniciar sesión.", cause = e)
        }

        if (!root.optBoolean("ok", false)) {
            val errorMsg = root.safeString("error", "message", default = "Credenciales incorrectas.")
            throw RepositoryException(errorMsg, httpStatus = 401)
        }

        val token = root.safeString("token", "accessToken")
        if (token.isBlank()) {
            throw RepositoryException("El servidor no devolvió token de sesión.")
        }

        val refreshToken = root.safeString("refreshToken", "refresh_token")
        val expiresAtMs = extractExpiresAtMs(root, token)
        val userObj = root.optJSONObject("user") ?: JSONObject()
        val user = ModelJson.staffUserFromJson(userObj)

        val session = SessionData(
            accessToken = token,
            refreshToken = refreshToken,
            expiresAtMs = expiresAtMs,
            user = user
        )
        sessionStore.saveSession(session)
        return session
    }

    suspend fun refreshSession(): SessionData = refreshSessionInternal(expectedOldToken = null)

    suspend fun fetchTables(slug: String): List<RestaurantTable> {
        val qs = if (slug.isNotBlank()) "?slug=${urlEncode(slug)}" else ""
        val raw = executeAuthed("GET", "/api/admin/tables$qs")
        val root = JSONObject(raw)
        val tablesArray = root.optJSONObject("data")?.optJSONArray("tables")
            ?: root.optJSONArray("tables")
            ?: JSONArray()

        val tables = mutableListOf<RestaurantTable>()
        for (i in 0 until tablesArray.length()) {
            tablesArray.optJSONObject(i)?.let { obj ->
                val table = ModelJson.tableFromJson(obj)
                if (table.isActive && table.number.isNotBlank()) {
                    tables.add(table)
                }
            }
        }

        if (tables.isEmpty()) {
            for (n in 1..5) {
                tables.add(
                    RestaurantTable(
                        id = "table_$n",
                        number = n.toString(),
                        label = "Mesa $n",
                        capacity = 4,
                        zone = "Salón Principal",
                        isActive = true
                    )
                )
            }
        }
        return tables
    }

    suspend fun fetchProducts(slug: String, restaurantId: String): List<ProductItem> {
        val qs = buildTenantQuery(slug, restaurantId)

        var rawArray = try {
            val raw = executeAuthed("GET", "/api/products$qs")
            JSONObject(raw).optJSONArray("data") ?: JSONArray()
        } catch (e: RepositoryException) {
            JSONArray()
        }

        if (rawArray.length() == 0) {
            val role = sessionStore.getSession()?.user?.role?.lowercase().orEmpty()
            if (role in setOf("owner", "admin", "superadmin", "chef", "dueño", "dueno", "cocinero", "cocina")) {
                try {
                    val adminRaw = executeAuthed(
                        method = "GET",
                        path = "/api/admin/product-mappings$qs",
                        clearSessionOn401 = false
                    )
                    val adminObj = JSONObject(adminRaw)
                    rawArray = adminObj.optJSONArray("products")
                        ?: adminObj.optJSONArray("data")
                        ?: JSONArray()
                } catch (_: RepositoryException) {
                    // Fallback opcional; si no hay permisos o falla, devolver vacío sin romper sesión
                }
            }
        }

        val list = mutableListOf<ProductItem>()
        for (i in 0 until rawArray.length()) {
            rawArray.optJSONObject(i)?.let { obj ->
                val item = ModelJson.productFromJson(obj)
                if (item.id.isNotBlank() && item.isActive) {
                    list.add(item)
                }
            }
        }
        return list
    }

    suspend fun fetchAdminCatalog(
        slug: String,
        restaurantId: String
    ): AdminCatalogResult {
        val qs = buildTenantQuery(slug, restaurantId)
        val raw = executeAuthed("GET", "/api/admin/product-mappings$qs")
        val root = JSONObject(raw)

        val productsArray = root.optJSONArray("products")
            ?: root.optJSONArray("data")
            ?: JSONArray()
        val categoriesArray = root.optJSONArray("categories") ?: JSONArray()

        val products = mutableListOf<ProductItem>()
        for (i in 0 until productsArray.length()) {
            productsArray.optJSONObject(i)?.let { obj ->
                val item = ModelJson.productFromJson(obj)
                if (item.id.isNotBlank()) {
                    products.add(item)
                }
            }
        }

        val categories = mutableListOf<AdminCategoryItem>()
        for (i in 0 until categoriesArray.length()) {
            categoriesArray.optJSONObject(i)?.let { obj ->
                val cat = ModelJson.adminCategoryFromJson(obj)
                if (cat.id.isNotBlank() && cat.name.isNotBlank()) {
                    categories.add(cat)
                }
            }
        }

        val limitsObj = root.optJSONObject("plan")?.optJSONObject("limits")
        val maxProd = limitsObj?.optInt("maxProducts", -1)?.takeIf { it > 0 }
        val limitType = limitsObj?.safeString("productsLimitType", default = "unlimited").orEmpty().ifBlank { "unlimited" }

        return AdminCatalogResult(
            products = products,
            categories = categories,
            maxProducts = maxProd,
            productsLimitType = limitType
        )
    }

    suspend fun updateProduct(productId: String, payloadJson: String): ProductItem {
        val raw = executeAuthed(
            method = "PUT",
            path = "/api/admin/product-mappings/${urlEncode(productId)}",
            bodyJson = payloadJson
        )
        val root = JSONObject(raw)
        val productObj = root.optJSONObject("data")
            ?: root.optJSONObject("product")
            ?: root
        return ModelJson.productFromJson(productObj)
    }

    suspend fun createProduct(payloadJson: String): ProductItem {
        val raw = executeAuthed(
            method = "POST",
            path = "/api/admin/product-mappings",
            bodyJson = payloadJson
        )
        val root = JSONObject(raw)
        val productObj = root.optJSONObject("data")
            ?: root.optJSONArray("data")?.optJSONObject(0)
            ?: root.optJSONObject("product")
            ?: root.optJSONArray("products")?.optJSONObject(0)
            ?: root
        return ModelJson.productFromJson(productObj)
    }

    suspend fun fetchSuperAdminOverview(): SuperAdminOverviewData {
        val raw = executeAuthed("GET", "/api/superadmin/overview?refresh=true&t=${System.currentTimeMillis()}")
        val root = JSONObject(raw)
        val dataObj = root.optJSONObject("data") ?: root
        return ModelJson.superAdminOverviewFromJson(dataObj)
    }

    suspend fun fetchSuperAdminAccounts(): List<SuperAdminAccountItem> {
        val raw = executeAuthed("GET", "/api/superadmin/accounts?refresh=true&t=${System.currentTimeMillis()}")
        val root = JSONObject(raw)
        val arr = root.optJSONArray("data") ?: JSONArray()
        val list = mutableListOf<SuperAdminAccountItem>()
        for (i in 0 until arr.length()) {
            arr.optJSONObject(i)?.let { obj ->
                val account = ModelJson.superAdminAccountFromJson(obj)
                if (account.id.isNotBlank()) {
                    list.add(account)
                }
            }
        }
        return list
    }

    suspend fun fetchSuperAdminSubscriptions(): List<SuperAdminSubscriptionItem> {
        val raw = executeAuthed("GET", "/api/superadmin/subscriptions?_t=${System.currentTimeMillis()}")
        val root = JSONObject(raw)
        val arr = root.optJSONArray("data") ?: JSONArray()
        val list = mutableListOf<SuperAdminSubscriptionItem>()
        for (i in 0 until arr.length()) {
            arr.optJSONObject(i)?.let { obj ->
                val sub = ModelJson.superAdminSubscriptionFromJson(obj)
                if (sub.id.isNotBlank()) {
                    list.add(sub)
                }
            }
        }
        return list
    }

    suspend fun fetchSuperAdminPendingPayments(): List<SuperAdminPendingPaymentItem> {
        val raw = executeAuthed("GET", "/api/superadmin/pending-payments?_t=${System.currentTimeMillis()}")
        val root = JSONObject(raw)
        val arr = root.optJSONArray("data") ?: JSONArray()
        val list = mutableListOf<SuperAdminPendingPaymentItem>()
        for (i in 0 until arr.length()) {
            arr.optJSONObject(i)?.let { obj ->
                val item = ModelJson.superAdminPendingPaymentFromJson(obj)
                if (item.id.isNotBlank()) {
                    list.add(item)
                }
            }
        }
        return list
    }

    suspend fun reviewPendingPayment(paymentId: String, action: String, reason: String = "") {
        val body = JSONObject().apply {
            put("id", paymentId)
            put("action", action)
            if (reason.isNotBlank()) put("reason", reason)
        }.toString()
        executeAuthed("POST", "/api/superadmin/pending-payments", body)
    }

    suspend fun updateAccountStatus(accountId: String, status: String): SuperAdminAccountItem {
        val body = JSONObject().apply {
            put("id", accountId)
            put("status", status)
        }.toString()
        val raw = executeAuthed("PUT", "/api/superadmin/accounts", body)
        val root = JSONObject(raw)
        val dataObj = root.optJSONObject("data") ?: root
        return ModelJson.superAdminAccountFromJson(dataObj)
    }

    suspend fun updateSubscription(
        subscriptionId: String,
        status: String? = null,
        extendDays: Int? = null,
        nextBillingDate: String? = null,
        startDate: String? = null,
        planId: String? = null,
        billingCycle: String? = null,
        price: Double? = null
    ): SuperAdminSubscriptionItem {
        val body = JSONObject().apply {
            put("id", subscriptionId)
            if (!status.isNullOrBlank()) put("status", status)
            if (extendDays != null) put("extendDays", extendDays)
            if (!nextBillingDate.isNullOrBlank()) put("nextBillingDate", nextBillingDate)
            if (!startDate.isNullOrBlank()) put("startDate", startDate)
            if (!planId.isNullOrBlank()) put("planId", planId)
            if (!billingCycle.isNullOrBlank()) put("billingCycle", billingCycle)
            if (price != null) put("price", price)
        }.toString()
        val raw = executeAuthed("PATCH", "/api/superadmin/subscriptions", body)
        val root = JSONObject(raw)
        val dataObj = root.optJSONObject("data") ?: root
        return ModelJson.superAdminSubscriptionFromJson(dataObj)
    }

    suspend fun updateSubscriptionStatus(
        subscriptionId: String,
        status: String,
        extendDays: Int? = null
    ): SuperAdminSubscriptionItem = updateSubscription(
        subscriptionId = subscriptionId,
        status = status.ifBlank { null },
        extendDays = extendDays
    )

    suspend fun fetchTenantSubscriptionStatus(
        slug: String,
        restaurantId: String,
        bypassCache: Boolean = false
    ): TenantSubscriptionStatus {
        val params = mutableListOf<String>()
        if (slug.isNotBlank()) params.add("slug=${urlEncode(slug)}")
        if (restaurantId.isNotBlank()) params.add("restaurantId=${urlEncode(restaurantId)}")
        if (bypassCache) {
            params.add("refresh=true")
            params.add("_t=${System.currentTimeMillis()}")
        }
        val qs = if (params.isNotEmpty()) "?${params.joinToString("&")}" else ""
        val raw = executeAuthed("GET", "/api/tenant/subscription-status$qs")
        val root = JSONObject(raw)
        val dataObj = root.optJSONObject("data") ?: root
        return ModelJson.tenantSubscriptionStatusFromJson(dataObj)
    }

    suspend fun submitTenantRenewalRequest(
        method: String,
        reference: String,
        billingCycle: String,
        notes: String = ""
    ) {
        val body = JSONObject().apply {
            put("method", method)
            put("reference", reference)
            put("billingCycle", billingCycle)
            if (notes.isNotBlank()) put("notes", notes)
        }.toString()
        executeAuthed("POST", "/api/tenant/renewal-request", body)
    }

    suspend fun fetchOrders(slug: String): List<OrderRecord> = coroutineScope {
        val slugPart = if (slug.isNotBlank()) "&slug=${urlEncode(slug)}" else ""
        val activeDeferred = async {
            try {
                val raw = executeAuthed("GET", "/api/waiter/orders?active_only=true&limit=150$slugPart")
                parseOrdersResponse(raw)
            } catch (e: RepositoryException) {
                val rawFallback = executeAuthed("GET", "/api/waiter/orders?limit=80$slugPart")
                parseOrdersResponse(rawFallback)
            }
        }
        val recentDeferred = async {
            try {
                val raw = executeAuthed("GET", "/api/waiter/orders?archived=true&limit=100$slugPart")
                parseOrdersResponse(raw)
            } catch (e: OfflineException) {
                throw e
            } catch (e: SessionExpiredException) {
                throw e
            } catch (_: Exception) {
                emptyList()
            }
        }

        val activeOrders = activeDeferred.await()
        val recentOrders = recentDeferred.await()

        val merged = LinkedHashMap<String, OrderRecord>()
        activeOrders.forEach { order ->
            if (order.id.isNotBlank()) merged[order.id] = order
        }
        recentOrders.forEach { order ->
            if (order.id.isNotBlank() && !merged.containsKey(order.id)) {
                merged[order.id] = order
            }
        }
        merged.values.sortedByDescending { it.createdAt }
    }

    suspend fun fetchCashShift(slug: String): CashShiftSnapshot {
        val qs = if (slug.isNotBlank()) "?slug=${urlEncode(slug)}" else ""
        val raw = executeAuthed("GET", "/api/admin/cash-shift$qs")
        return ModelJson.cashShiftFromJson(JSONObject(raw))
    }

    suspend fun fetchBillingPermission(slug: String, restaurantId: String): Boolean {
        val qs = buildTenantQuery(slug, restaurantId)
        val raw = executeAuthed("GET", "/api/admin/modules/status$qs")
        val json = JSONObject(raw)
        return json.safeBoolean("has_billing_permission", "hasBillingPermission", default = false)
    }

    suspend fun fetchRestaurantTicketSettings(slug: String): RestaurantTicketSettings {
        val qs = if (slug.isNotBlank()) "&slug=${urlEncode(slug)}" else ""
        val raw = executeAuthed("GET", "/api/admin/settings?key=restaurant_settings$qs")
        val json = JSONObject(raw)
        val value = json.optJSONObject("value") ?: return RestaurantTicketSettings()
        val logo = value.optString("ticket_logo_url", "").trim()
            .ifEmpty { value.optString("logo_url", "").trim() }
        return RestaurantTicketSettings(
            name = value.optString("name", "").trim(),
            ruc = value.optString("ruc", "").trim(),
            address = value.optString("address", "").trim(),
            phone = value.optString("phone", "").trim(),
            logoUrl = logo,
            ticketFooter = value.optString("ticket_footer", "").trim()
                .ifEmpty { "¡Gracias por su preferencia!" },
            ticketLegal = value.optString("ticket_legal", "").trim()
                .ifEmpty { "Comprobante sin valor tributario" }
        )
    }

    suspend fun fetchCustomers(slug: String): List<CustomerRecord> {
        val qs = if (slug.isNotBlank()) "?slug=${urlEncode(slug)}" else ""
        val raw = executeAuthed("GET", "/api/waiter/customers$qs")
        val arr = JSONObject(raw).optJSONArray("customers") ?: JSONArray()
        return buildList {
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val id = obj.optString("id", "").trim()
                val name = obj.optString("name", "").trim()
                if (name.isEmpty()) continue
                add(
                    CustomerRecord(
                        id = id,
                        name = name,
                        phone = obj.optString("whatsapp", "").trim()
                            .ifEmpty { obj.optString("phone", "").trim() },
                        docType = obj.optString("doc_type", "DNI").trim().ifEmpty { "DNI" },
                        docNumber = obj.optString("doc_number", "").trim()
                    )
                )
            }
        }
    }

    suspend fun createCustomer(
        name: String,
        phone: String = "",
        docType: String = "DNI",
        docNumber: String = ""
    ): CustomerRecord {
        val body = JSONObject().apply {
            put("name", name.trim())
            if (phone.isNotBlank()) put("whatsapp", phone.trim())
            put("doc_type", docType)
            if (docNumber.isNotBlank()) put("doc_number", docNumber.trim())
        }
        val raw = executeAuthed("POST", "/api/waiter/customers", body.toString())
        val obj = JSONObject(raw).optJSONObject("customer") ?: JSONObject(raw)
        return CustomerRecord(
            id = obj.optString("id", "").trim(),
            name = obj.optString("name", name.trim()).trim(),
            phone = obj.optString("whatsapp", phone.trim()).trim()
                .ifEmpty { obj.optString("phone", phone.trim()).trim() },
            docType = obj.optString("doc_type", docType).trim().ifEmpty { docType },
            docNumber = obj.optString("doc_number", docNumber.trim()).trim()
        )
    }

    suspend fun fetchSnapshot(user: StaffUser): OfflineSnapshot = coroutineScope {
        if (user.isSuperAdmin && !user.isImpersonating) {
            val overviewDeferred = async { runCatching { fetchSuperAdminOverview() }.getOrNull() }
            val accountsDeferred = async { fetchSuperAdminAccounts() }
            val subscriptionsDeferred = async { fetchSuperAdminSubscriptions() }
            val pendingDeferred = async { runCatching { fetchSuperAdminPendingPayments() }.getOrDefault(emptyList()) }

            return@coroutineScope OfflineSnapshot(
                superAdminOverview = overviewDeferred.await(),
                superAdminAccounts = accountsDeferred.await(),
                superAdminSubscriptions = subscriptionsDeferred.await(),
                superAdminPendingPayments = pendingDeferred.await(),
                savedAtMs = System.currentTimeMillis()
            )
        }

        val slug = user.storeSlug
        val restaurantId = user.restaurantId
        val isCatalogAdmin = RolePermissions.canToggleStock(user, user.isImpersonating)
        val canReadCash = RolePermissions.canManageCash(user, user.isImpersonating) ||
            RolePermissions.canCheckout(user, user.isImpersonating) ||
            RolePermissions.canCreateOrders(user, user.isImpersonating)

        val tablesDeferred = async { fetchTables(slug) }
        val catalogDeferred = async {
            if (isCatalogAdmin) {
                try {
                    fetchAdminCatalog(slug, restaurantId)
                } catch (e: OfflineException) {
                    throw e
                } catch (e: SessionExpiredException) {
                    throw e
                } catch (e: RepositoryException) {
                    if (e.httpStatus == 401) throw e
                    AdminCatalogResult(fetchProducts(slug, restaurantId), emptyList())
                } catch (_: Exception) {
                    AdminCatalogResult(fetchProducts(slug, restaurantId), emptyList())
                }
            } else {
                AdminCatalogResult(fetchProducts(slug, restaurantId), emptyList())
            }
        }
        val ordersDeferred = async { fetchOrders(slug) }
        val cashShiftDeferred = async {
            if (!canReadCash) {
                CashShiftSnapshot()
            } else {
                try {
                    fetchCashShift(slug)
                } catch (e: RepositoryException) {
                    if (e.httpStatus == 403 || e.httpStatus == 401) {
                        CashShiftSnapshot()
                    } else {
                        throw e
                    }
                }
            }
        }
        val billingDeferred = async {
            try {
                fetchBillingPermission(slug, restaurantId)
            } catch (e: RepositoryException) {
                false
            }
        }
        val subscriptionDeferred = async {
            if (user.isSuperAdmin) {
                null
            } else {
                runCatching { fetchTenantSubscriptionStatus(slug, restaurantId) }.getOrNull()
            }
        }

        val catalog = catalogDeferred.await()

        OfflineSnapshot(
            tables = tablesDeferred.await(),
            products = catalog.products,
            orders = ordersDeferred.await(),
            cashShift = cashShiftDeferred.await(),
            hasBillingPermission = billingDeferred.await(),
            savedAtMs = System.currentTimeMillis(),
            categories = catalog.categories,
            subscriptionStatus = subscriptionDeferred.await(),
            maxProducts = catalog.maxProducts,
            productsLimitType = catalog.productsLimitType
        )
    }

    suspend fun createOrder(payloadJson: String, idempotencyKey: String): OrderRecord {
        val payloadObj = try {
            JSONObject(payloadJson)
        } catch (_: Exception) {
            JSONObject()
        }
        payloadObj.remove("tempId")
        payloadObj.put("idempotency_key", idempotencyKey)

        val raw = executeAuthed(
            method = "POST",
            path = "/api/waiter/orders",
            bodyJson = payloadObj.toString(),
            extraHeaders = mapOf("x-idempotency-key" to idempotencyKey)
        )
        val root = JSONObject(raw)
        val orderObj = root.optJSONObject("data") ?: root
        return ModelJson.orderFromJson(orderObj)
    }

    suspend fun updateOrder(orderId: String, payloadJson: String): OrderRecord {
        val raw = executeAuthed(
            method = "PUT",
            path = "/api/waiter/orders/${urlEncode(orderId)}",
            bodyJson = payloadJson
        )
        val root = JSONObject(raw)
        val orderObj = root.optJSONObject("data") ?: root
        return ModelJson.orderFromJson(orderObj)
    }

    suspend fun payOrder(orderId: String, payloadJson: String): OrderRecord {
        val encodedId = urlEncode(orderId)
        val raw = try {
            executeAuthed(
                method = "PUT",
                path = "/api/waiter/orders/$encodedId/payment",
                bodyJson = payloadJson
            )
        } catch (e: RepositoryException) {
            if (e.httpStatus == 404 || (e.httpStatus == 400 && e.errorCode != "CASH_CLOSED")) {
                executeAuthed(
                    method = "PUT",
                    path = "/api/waiter/orders/$encodedId",
                    bodyJson = payloadJson
                )
            } else {
                throw e
            }
        }
        val root = JSONObject(raw)
        val orderObj = root.optJSONObject("data") ?: root
        return ModelJson.orderFromJson(orderObj)
    }

    suspend fun cancelOrder(orderId: String): OrderRecord? {
        val raw = executeAuthed(
            method = "DELETE",
            path = "/api/waiter/orders/${urlEncode(orderId)}"
        )
        val root = runCatching { JSONObject(raw) }.getOrNull() ?: return null
        val orderObj = root.optJSONObject("data") ?: return null
        return ModelJson.orderFromJson(orderObj)
    }

    suspend fun verifySession(): StaffUser? {
        val current = sessionStore.getSession() ?: return null
        val raw = executeAuthed(
            method = "POST",
            path = "/api/admin/verify",
            bodyJson = "{}",
            clearSessionOn401 = true
        )
        val json = runCatching { JSONObject(raw) }.getOrNull() ?: return current.user
        if (json.has("admin") && !json.optBoolean("admin", true)) {
            sessionStore.clearSession()
            throw SessionExpiredException("Tu cuenta fue desactivada o no tiene acceso.")
        }
        val userObj = json.optJSONObject("user") ?: return current.user
        val parsed = ModelJson.staffUserFromJson(userObj)
        return current.user.copy(
            uid = parsed.uid.ifBlank { current.user.uid },
            email = parsed.email.ifBlank { current.user.email },
            name = parsed.name.ifBlank { current.user.name },
            dni = parsed.dni.ifBlank { current.user.dni },
            role = parsed.role.ifBlank { current.user.role },
            permissions = parsed.permissions,
            branch = parsed.branch.ifBlank { current.user.branch }
        )
    }

    suspend fun lookupDniRuc(type: String, number: String): DniRucLookupResult {
        val cleanType = type.trim().lowercase()
        val cleanNum = number.filter { it.isDigit() }
        val raw = executeAuthed(
            method = "GET",
            path = "/api/dni-ruc/lookup?type=${urlEncode(cleanType)}&number=${urlEncode(cleanNum)}"
        )
        val json = JSONObject(raw)
        if (json.has("success") && !json.optBoolean("success", true)) {
            throw RepositoryException(
                message = json.safeString("error", default = "No se encontró el documento."),
                httpStatus = 400
            )
        }
        val data = json.optJSONObject("data") ?: json
        return DniRucLookupResult(
            type = data.safeString("type", default = cleanType),
            number = data.safeString("number", default = cleanNum),
            name = data.safeString("name"),
            address = data.safeString("address"),
            estado = data.safeString("estado"),
            condicion = data.safeString("condicion")
        )
    }

    suspend fun openCashShift(payloadJson: String) {
        val bodyObj = JSONObject(payloadJson).apply {
            if (!has("action")) put("action", "open_shift")
        }
        executeAuthed("POST", "/api/admin/cash-shift", bodyObj.toString())
    }

    suspend fun closeCashShift(payloadJson: String) {
        val bodyObj = JSONObject(payloadJson).apply {
            if (!has("action")) put("action", "close_shift")
        }
        executeAuthed("POST", "/api/admin/cash-shift", bodyObj.toString())
    }

    suspend fun addCashMovement(payloadJson: String) {
        val bodyObj = JSONObject(payloadJson).apply {
            if (!has("action")) put("action", "add_movement")
        }
        executeAuthed("POST", "/api/admin/cash-shift", bodyObj.toString())
    }

    suspend fun issueInvoice(slug: String, restaurantId: String, payloadJson: String): JSONObject {
        val qs = buildTenantQuery(slug, restaurantId)

        val raw = executeAuthed("POST", "/api/invoices/issue$qs", payloadJson)
        val json = JSONObject(raw)
        if (json.has("success") && !json.optBoolean("success", true)) {
            throw RepositoryException(
                message = json.safeString("error", "message", default = "Error al emitir el comprobante."),
                httpStatus = 400
            )
        }
        return json
    }

    suspend fun registerLiveDeviceSession(user: StaffUser): Pair<String, Long> {
        val body = JSONObject().apply {
            put("restaurantId", user.restaurantId)
            put("slug", user.storeSlug)
            put("name", user.name)
        }.toString()

        val raw = executeAuthed("POST", "/api/staff/live/session", body)
        val json = JSONObject(raw)
        if (json.has("ok") && !json.optBoolean("ok", true)) {
            throw RepositoryException(json.safeString("error", default = "Error registrando dispositivo"))
        }
        val token = json.safeString("token")
        if (token.isBlank()) {
            throw RepositoryException("El servidor no devolvió token de dispositivo.")
        }
        val expiresAtMs = json.optLong("expiresAt", System.currentTimeMillis() + DEFAULT_DEVICE_TOKEN_TTL_MS)
        sessionStore.saveDeviceToken(token, expiresAtMs)
        return token to expiresAtMs
    }

    suspend fun pollLiveOrders(
        deviceToken: String,
        restaurantId: String,
        limit: Int = 25
    ): List<OrderRecord> {
        val safeLimit = limit.coerceIn(1, 50)
        val qs = buildString {
            append("?limit=").append(safeLimit)
            if (restaurantId.isNotBlank()) {
                append("&restaurantId=").append(urlEncode(restaurantId))
            }
        }
        val request = Request.Builder()
            .url("$baseUrl/api/staff/live/orders$qs")
            .get()
            .addHeader("Accept", "application/json")
            .addHeader("x-komi-token", deviceToken)
            .addHeader("x-device-id", sessionStore.getOrCreateDeviceId())
            .build()

        val (statusCode, rawBody) = executeRawRequest(request)
        if (statusCode == 401) {
            sessionStore.clearDeviceToken()
            throw RepositoryException(
                message = parseErrorMessage(rawBody, "Token de dispositivo inválido."),
                httpStatus = 401,
                errorCode = "DEVICE_TOKEN_INVALID"
            )
        }
        if (statusCode !in 200..299) {
            throw RepositoryException(
                message = parseErrorMessage(rawBody, "Error consultando pedidos en vivo ($statusCode)."),
                httpStatus = statusCode
            )
        }
        return parseOrdersResponse(rawBody)
    }

    private suspend fun executeAuthed(
        method: String,
        path: String,
        bodyJson: String? = null,
        extraHeaders: Map<String, String> = emptyMap(),
        clearSessionOn401: Boolean = true
    ): String {
        var session = sessionStore.getSession()
            ?: throw SessionExpiredException("No hay sesión activa.")

        if (session.expiresAtMs > 0L && (session.expiresAtMs - System.currentTimeMillis() < PROACTIVE_REFRESH_WINDOW_MS)) {
            session = refreshSessionInternal(expectedOldToken = session.accessToken)
        }

        val firstRequest = buildAuthedRequest(method, path, bodyJson, extraHeaders, session)
        val (firstStatus, firstBody) = executeRawRequest(firstRequest)

        if (firstStatus == 401) {
            if (!clearSessionOn401) {
                throw RepositoryException(
                    message = parseErrorMessage(firstBody, "No autorizado."),
                    httpStatus = 401,
                    errorCode = parseErrorCode(firstBody)
                )
            }

            val refreshed = refreshSessionInternal(expectedOldToken = session.accessToken)
            val retryRequest = buildAuthedRequest(method, path, bodyJson, extraHeaders, refreshed)
            val (retryStatus, retryBody) = executeRawRequest(retryRequest)

            val retryCode = parseErrorCode(retryBody)
            if (retryStatus == 401 || (retryStatus == 403 && retryCode in setOf("SESSION_EXPIRED", "TOKEN_EXPIRED", "SUPERADMIN_UNAUTHORIZED_401"))) {
                sessionStore.clearSession()
                throw SessionExpiredException("Tu sesión expiró. Inicia sesión nuevamente.")
            }
            if (isTransientOutageStatus(retryStatus)) {
                throw OfflineException("Servidor temporalmente no disponible ($retryStatus).")
            }
            if (retryStatus !in 200..299) {
                throw RepositoryException(
                    message = parseErrorMessage(retryBody, "Error del servidor ($retryStatus)."),
                    httpStatus = retryStatus,
                    errorCode = parseErrorCode(retryBody)
                )
            }
            return retryBody
        }

        if (isTransientOutageStatus(firstStatus)) {
            throw OfflineException("Servidor temporalmente no disponible ($firstStatus).")
        }
        if (firstStatus !in 200..299) {
            throw RepositoryException(
                message = parseErrorMessage(firstBody, "Error del servidor ($firstStatus)."),
                httpStatus = firstStatus,
                errorCode = parseErrorCode(firstBody)
            )
        }

        return firstBody
    }

    private fun buildAuthedRequest(
        method: String,
        path: String,
        bodyJson: String?,
        extraHeaders: Map<String, String>,
        session: SessionData
    ): Request {
        val url = if (path.startsWith("http://") || path.startsWith("https://")) path else "$baseUrl$path"
        val builder = Request.Builder()
            .url(url)
            .addHeader("Accept", "application/json")
            .addHeader("Authorization", "Bearer ${session.accessToken}")
            .addHeader("x-device-id", sessionStore.getOrCreateDeviceId())

        if (session.user.restaurantId.isNotBlank()) {
            builder.addHeader("x-restaurant-id", session.user.restaurantId)
            builder.addHeader("x-account-id", session.user.restaurantId)
        }
        if (session.user.storeSlug.isNotBlank()) {
            builder.addHeader("x-store-slug", session.user.storeSlug)
        }
        extraHeaders.forEach { (k, v) -> builder.addHeader(k, v) }

        val upperMethod = method.uppercase()
        when (upperMethod) {
            "GET" -> builder.get()
            "DELETE" -> {
                if (bodyJson != null) {
                    builder.delete(bodyJson.toRequestBody(JSON_MEDIA_TYPE))
                } else {
                    builder.delete()
                }
            }
            else -> {
                val payload = (bodyJson ?: "{}").toRequestBody(JSON_MEDIA_TYPE)
                builder.method(upperMethod, payload)
            }
        }
        return builder.build()
    }

    private suspend fun refreshSessionInternal(expectedOldToken: String?): SessionData = refreshMutex.withLock {
        val current = sessionStore.getSession()
            ?: throw SessionExpiredException("No hay sesión activa.")

        if (expectedOldToken != null &&
            current.accessToken != expectedOldToken &&
            current.expiresAtMs - System.currentTimeMillis() >= PROACTIVE_REFRESH_WINDOW_MS
        ) {
            return@withLock current
        }

        val refreshPayload = JSONObject().apply {
            put("token", current.accessToken)
            if (current.refreshToken.isNotBlank()) {
                put("refreshToken", current.refreshToken)
            }
        }.toString()

        val builder = Request.Builder()
            .url("$baseUrl/api/admin/refresh")
            .post(refreshPayload.toRequestBody(JSON_MEDIA_TYPE))
            .addHeader("Accept", "application/json")
            .addHeader("Authorization", "Bearer ${current.accessToken}")
            .addHeader("x-device-id", sessionStore.getOrCreateDeviceId())

        if (current.user.restaurantId.isNotBlank()) {
            builder.addHeader("x-restaurant-id", current.user.restaurantId)
            builder.addHeader("x-account-id", current.user.restaurantId)
        }

        val (statusCode, rawBody) = executeRawRequest(builder.build())
        if (statusCode == 401 || statusCode == 403) {
            sessionStore.clearSession()
            throw SessionExpiredException("Tu sesión expiró. Inicia sesión nuevamente.")
        }
        if (isTransientOutageStatus(statusCode)) {
            throw OfflineException("Servidor temporalmente no disponible ($statusCode).")
        }
        if (statusCode !in 200..299) {
            throw RepositoryException(
                message = parseErrorMessage(rawBody, "Error del servidor ($statusCode)."),
                httpStatus = statusCode,
                errorCode = parseErrorCode(rawBody)
            )
        }

        val json = try {
            JSONObject(rawBody)
        } catch (e: Exception) {
            throw OfflineException("Respuesta no válida del servidor (posible portal cautivo Wi-Fi).", e)
        }

        if (json.has("ok") && !json.optBoolean("ok", true)) {
            val errMsg = json.safeString("error", "message", default = "Error refrescando sesión.")
            val errCode = json.safeNullableString("code")
            if (errCode == "SESSION_EXPIRED" || errCode == "TOKEN_EXPIRED") {
                sessionStore.clearSession()
                throw SessionExpiredException(errMsg)
            }
            throw RepositoryException(message = errMsg, httpStatus = statusCode, errorCode = errCode)
        }

        val newToken = json.safeString("token", "accessToken")
        if (newToken.isBlank()) {
            throw OfflineException("El servidor no devolvió un token válido al refrescar sesión.")
        }

        val newRefresh = json.safeString("refreshToken", "refresh_token").ifBlank { current.refreshToken }
        val newExpiresAtMs = extractExpiresAtMs(json, newToken)
        val parsedUser = json.optJSONObject("user")?.let { ModelJson.staffUserFromJson(it) } ?: current.user
        val updatedUser = if (current.user.isImpersonating) {
            parsedUser.copy(
                isImpersonating = true,
                restaurantId = current.user.restaurantId,
                restaurantName = current.user.restaurantName,
                storeSlug = current.user.storeSlug,
                branch = current.user.branch
            )
        } else {
            parsedUser
        }

        val updated = SessionData(
            accessToken = newToken,
            refreshToken = newRefresh,
            expiresAtMs = newExpiresAtMs,
            user = updatedUser
        )
        sessionStore.saveSession(updated)
        updated
    }

    private suspend fun executePublicPost(path: String, bodyJson: String): String {
        val request = Request.Builder()
            .url("$baseUrl$path")
            .post(bodyJson.toRequestBody(JSON_MEDIA_TYPE))
            .addHeader("Accept", "application/json")
            .addHeader("x-device-id", sessionStore.getOrCreateDeviceId())
            .build()

        val (statusCode, rawBody) = executeRawRequest(request)
        if (statusCode !in 200..299) {
            val code = parseErrorCode(rawBody)
            val message = when {
                statusCode == 402 -> "El servidor de Komi no está disponible temporalmente (402). Verifica la actualización de la app o contacta a soporte."
                statusCode in 500..599 || statusCode == 408 -> parseErrorMessage(
                    rawBody,
                    "El servidor no responde temporalmente ($statusCode). Intenta nuevamente."
                )
                else -> parseErrorMessage(rawBody, "Error del servidor ($statusCode).")
            }
            throw RepositoryException(
                message = message,
                httpStatus = statusCode,
                errorCode = code
            )
        }
        return rawBody
    }

    private suspend fun executeRawRequest(request: Request): Pair<Int, String> = withContext(Dispatchers.IO) {
        try {
            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                response.code to body
            }
        } catch (e: SocketTimeoutException) {
            throw OfflineException("Tiempo de espera agotado al conectar con el servidor.", e)
        } catch (e: UnknownHostException) {
            throw OfflineException("Sin conexión a internet o servidor inaccesible.", e)
        } catch (e: SSLException) {
            throw OfflineException("Error de conexión segura (SSL) con el servidor.", e)
        } catch (e: IOException) {
            throw OfflineException("Sin conexión con el servidor", e)
        }
    }

    private fun parseOrdersResponse(raw: String): List<OrderRecord> {
        val root = JSONObject(raw)
        val arr = root.optJSONArray("data") ?: JSONArray()
        val orders = mutableListOf<OrderRecord>()
        for (i in 0 until arr.length()) {
            arr.optJSONObject(i)?.let { obj ->
                orders.add(ModelJson.orderFromJson(obj))
            }
        }
        return orders
    }

    private fun parseErrorMessage(rawBody: String, fallback: String): String {
        if (rawBody.isBlank()) return fallback
        return try {
            val json = JSONObject(rawBody)
            val nestedMsg = json.optJSONObject("error")?.safeString("message", "error", default = "").orEmpty()
            if (nestedMsg.isNotBlank() && !nestedMsg.trimStart().startsWith("{")) {
                return nestedMsg
            }
            val topMsg = json.safeString("error", "message", default = "")
            if (topMsg.isNotBlank() && !topMsg.trimStart().startsWith("{")) {
                topMsg
            } else {
                fallback
            }
        } catch (_: Exception) {
            fallback
        }
    }

    private fun parseErrorCode(rawBody: String): String? {
        if (rawBody.isBlank()) return null
        return try {
            val json = JSONObject(rawBody)
            val explicit = json.safeNullableString("code")
                ?: json.optJSONObject("error")?.safeNullableString("code")
            if (explicit != null) {
                explicit
            } else if (json.optBoolean("subscription_blocked", false)) {
                "SUBSCRIPTION_BLOCKED"
            } else if (json.optBoolean("cash_closed", false)) {
                "CASH_CLOSED"
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun isTransientOutageStatus(statusCode: Int): Boolean {
        return statusCode == 402 || statusCode == 408 || statusCode == 429 || statusCode in 500..599
    }

    private fun extractExpiresAtMs(json: JSONObject, jwtToken: String): Long {
        val fromJsonMs = json.optLong("expiresAtMs", 0L)
        if (fromJsonMs > 0L) return fromJsonMs

        val fromJsonAlt = json.optLong("expiresAt", 0L)
        if (fromJsonAlt > 0L) {
            return if (fromJsonAlt < 10_000_000_000L) fromJsonAlt * 1000L else fromJsonAlt
        }

        val fromSec = json.optLong("expiresIn", 0L)
        if (fromSec > 0L) return System.currentTimeMillis() + fromSec * 1000L

        try {
            val parts = jwtToken.split(".")
            if (parts.size == 3) {
                val bytes = runCatching {
                    Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
                }.getOrNull() ?: java.util.Base64.getUrlDecoder().decode(parts[1])
                val decoded = String(bytes, Charsets.UTF_8)
                val claims = JSONObject(decoded)
                val expSec = claims.optLong("exp", 0L)
                if (expSec > 0L) {
                    return expSec * 1000L
                }
            }
        } catch (_: Throwable) {
            // Fallback al TTL estándar de 7 días
        }
        return System.currentTimeMillis() + DEFAULT_SESSION_TTL_MS
    }

    private fun buildTenantQuery(slug: String, restaurantId: String): String {
        val params = mutableListOf<String>()
        if (slug.isNotBlank()) params.add("slug=${urlEncode(slug)}")
        if (restaurantId.isNotBlank()) params.add("restaurantId=${urlEncode(restaurantId)}")
        return if (params.isNotEmpty()) "?${params.joinToString("&")}" else ""
    }

    private fun urlEncode(value: String): String = URLEncoder.encode(value, "UTF-8")

    companion object {
        private val JSON_MEDIA_TYPE = "application/json; charset=utf-8".toMediaType()
        private const val PROACTIVE_REFRESH_WINDOW_MS = 10 * 60 * 1000L
        private const val DEFAULT_SESSION_TTL_MS = 7L * 24 * 60 * 60 * 1000L
        private const val DEFAULT_DEVICE_TOKEN_TTL_MS = 30L * 24 * 60 * 60 * 1000L
        private val refreshMutex = Mutex()
    }
}
