package app.komi.staff

import app.komi.staff.BuildConfig
import app.komi.staff.data.KomiRepository
import app.komi.staff.data.OfflineCacheStore
import app.komi.staff.data.OfflineOutboxStore
import app.komi.staff.data.OfflineSyncManager
import app.komi.staff.data.PendingOp
import app.komi.staff.data.PendingOpType
import app.komi.staff.data.ProductItem
import app.komi.staff.data.RepositoryException
import app.komi.staff.data.SessionStore
import app.komi.staff.ui.theme.parseIsoDateMs
import app.komi.staff.viewmodel.CartItem
import app.komi.staff.viewmodel.MainViewModel
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.Closeable
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.Locale
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

class LocalTestHttpServer(
    private val onRequest: (method: String, rawTarget: String, headers: Map<String, String>, body: String) -> Pair<Int, String>
) : Closeable {
    private val socket = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))
    private val running = AtomicBoolean(true)
    private val executor = Executors.newCachedThreadPool()

    val port: Int get() = socket.localPort

    fun start() {
        executor.execute {
            while (running.get()) {
                try {
                    val client = socket.accept()
                    executor.execute { handleClient(client) }
                } catch (_: Exception) {
                    if (!running.get()) break
                }
            }
        }
    }

    private fun handleClient(client: Socket) {
        client.use { s ->
            s.soTimeout = 5000
            val input = BufferedInputStream(s.getInputStream())
            val headerBytes = ByteArrayOutputStream()
            var matchCount = 0
            while (true) {
                val b = input.read()
                if (b == -1) return
                headerBytes.write(b)
                val c = b.toChar()
                matchCount = when {
                    (matchCount == 0 || matchCount == 2) && c == '\r' -> matchCount + 1
                    (matchCount == 1 || matchCount == 3) && c == '\n' -> matchCount + 1
                    c == '\r' -> 1
                    else -> 0
                }
                if (matchCount == 4) break
            }

            val headerText = headerBytes.toString(Charsets.UTF_8.name())
            val lines = headerText.split("\r\n").filter { it.isNotEmpty() }
            if (lines.isEmpty()) return

            val requestParts = lines[0].split(" ")
            val method = requestParts.getOrElse(0) { "GET" }
            val rawTarget = requestParts.getOrElse(1) { "/" }
            val headers = LinkedHashMap<String, String>()
            for (i in 1 until lines.size) {
                val colon = lines[i].indexOf(':')
                if (colon > 0) {
                    val k = lines[i].substring(0, colon).trim().lowercase(Locale.US)
                    val v = lines[i].substring(colon + 1).trim()
                    headers[k] = v
                }
            }

            val contentLength = headers["content-length"]?.toIntOrNull() ?: 0
            val bodyBytes = ByteArray(contentLength)
            var readTotal = 0
            while (readTotal < contentLength) {
                val n = input.read(bodyBytes, readTotal, contentLength - readTotal)
                if (n <= 0) break
                readTotal += n
            }
            val body = String(bodyBytes, 0, readTotal, Charsets.UTF_8)

            val (status, respBody) = onRequest(method, rawTarget, headers, body)
            val respBytes = respBody.toByteArray(Charsets.UTF_8)
            val reason = when (status) {
                200 -> "OK"
                201 -> "Created"
                401 -> "Unauthorized"
                402 -> "Payment Required"
                409 -> "Conflict"
                503 -> "Service Unavailable"
                else -> "Error"
            }
            val respHeaders = "HTTP/1.1 $status $reason\r\n" +
                "Content-Type: application/json; charset=utf-8\r\n" +
                "Content-Length: ${respBytes.size}\r\n" +
                "Connection: close\r\n\r\n"
            val out = s.getOutputStream()
            out.write(respHeaders.toByteArray(Charsets.US_ASCII))
            out.write(respBytes)
            out.flush()
        }
    }

    override fun close() {
        running.set(false)
        runCatching { socket.close() }
        executor.shutdownNow()
    }
}

class OfflineSyncAndResilienceTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: LocalTestHttpServer
    private lateinit var baseUrl: String
    private val recordedRequests = CopyOnWriteArrayList<RecordedRequest>()

    @Volatile
    private var handler: (String, String, Map<String, String>, String) -> Pair<Int, String> =
        { _, _, _, _ -> 200 to "{}" }

    data class RecordedRequest(
        val method: String,
        val path: String,
        val body: String,
        val idempotencyHeader: String?,
        val authHeader: String?
    )

    @Before
    fun setUp() {
        recordedRequests.clear()
        server = LocalTestHttpServer { method, rawTarget, headers, body ->
            recordedRequests.add(
                RecordedRequest(
                    method = method,
                    path = rawTarget,
                    body = body,
                    idempotencyHeader = headers["x-idempotency-key"],
                    authHeader = headers["authorization"]
                )
            )
            handler(method, rawTarget, headers, body)
        }
        server.start()
        baseUrl = "http://127.0.0.1:${server.port}"
    }

    @After
    fun tearDown() {
        server.close()
    }

    @Test
    fun unreachableServer_stopsSyncCleanlyWithoutLosingSessionOrOutbox() = runBlocking {
        val deadPort = ServerSocket(0).use { it.localPort }
        val ctx = FakeAndroidContext(tempFolder.newFolder("unreachable"))
        val sessionStore = SessionStore(ctx).apply { saveSession(TestData.sampleSession()) }
        val outbox = OfflineOutboxStore(ctx)
        outbox.enqueue(
            PendingOp(
                opId = "op-offline-1",
                type = PendingOpType.ADD_CASH_MOVEMENT,
                payloadJson = """{"type":"egreso","amount":20,"reason":"Gas"}"""
            )
        )

        val syncManager = OfflineSyncManager.createForTest(ctx, "http://127.0.0.1:$deadPort")
        val res = syncManager.syncNow()

        assertTrue(res.stoppedOffline)
        assertFalse(res.sessionExpired)
        assertEquals(0, res.syncedCount)
        assertEquals(1, outbox.count())
        assertNotNull(sessionStore.getSession())
    }

    @Test
    fun transientServerErrorsAndCaptivePortal_preserveSessionAndOutbox() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("transient"))
        val nearExpiry = System.currentTimeMillis() + 60_000L
        val sessionStore = SessionStore(ctx).apply {
            saveSession(TestData.sampleSession(expiresAtMs = nearExpiry))
        }
        val outbox = OfflineOutboxStore(ctx)
        outbox.enqueue(
            PendingOp(
                opId = "op-keep-1",
                type = PendingOpType.ADD_CASH_MOVEMENT,
                payloadJson = """{"type":"ingreso","amount":50,"reason":"Cambio"}"""
            )
        )

        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)

        // 1) Vercel 503 outage during proactive refresh
        handler = { _, _, _, _ -> 503 to """{"error":"Service Unavailable"}""" }
        val res503 = syncManager.syncNow()
        assertTrue(res503.stoppedOffline)
        assertFalse(res503.sessionExpired)
        assertNotNull(sessionStore.getSession())
        assertEquals(1, outbox.count())

        // 2) Vercel 402 DEPLOYMENT_DISABLED during proactive refresh
        handler = { _, _, _, _ -> 402 to "Payment required\nDEPLOYMENT_DISABLED" }
        val res402 = syncManager.syncNow()
        assertTrue(res402.stoppedOffline)
        assertFalse(res402.sessionExpired)
        assertNotNull(sessionStore.getSession())
        assertEquals(1, outbox.count())

        // 3) Captive portal Wi-Fi returning 200 HTML instead of JSON
        handler = { _, _, _, _ -> 200 to "<html><body>WiFi Login Portal</body></html>" }
        val resHtml = syncManager.syncNow()
        assertTrue(resHtml.stoppedOffline)
        assertFalse(resHtml.sessionExpired)
        assertNotNull(sessionStore.getSession())
        assertEquals(1, outbox.count())
    }

    @Test
    fun genuine401OnRefresh_expiresSessionButPreservesOutboxAndLastOwner() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("expired_401"))
        val nearExpiry = System.currentTimeMillis() + 60_000L
        val sessionStore = SessionStore(ctx).apply {
            saveSession(TestData.sampleSession(expiresAtMs = nearExpiry))
        }
        val outbox = OfflineOutboxStore(ctx)
        outbox.enqueue(
            PendingOp(
                opId = "op-important-order",
                type = PendingOpType.CREATE_ORDER,
                targetOrderId = "-999",
                tempId = -999L,
                payloadJson = """{"tempId":-999,"total":45,"order_type":"mesa","table_number":"2","items":[]}"""
            )
        )

        handler = { _, _, _, _ -> 401 to """{"ok":false,"error":"Token expirado"}""" }
        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)
        val res = syncManager.syncNow()

        assertTrue(res.sessionExpired)
        assertNull(sessionStore.getSession())
        assertEquals("user-owner-1" to "rest-111", sessionStore.getLastOwner())
        assertEquals(1, outbox.count())
    }

    @Test
    fun login_parsesBackendExpiresAtCorrectly() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("login_expires"))
        val sessionStore = SessionStore(ctx)
        val repo = KomiRepository(ctx, sessionStore, baseUrl)
        val expectedExp = System.currentTimeMillis() + 604_800_000L

        handler = { _, _, _, _ ->
            200 to JSONObject().apply {
                put("ok", true)
                put("token", "header.payload.sig")
                put("refreshToken", "refresh-tok-30d")
                put("expiresAt", expectedExp)
                put(
                    "user",
                    JSONObject().apply {
                        put("uid", "user-owner-1")
                        put("email", "owner@quebravazo.pe")
                        put("name", "Carlos")
                        put("role", "owner")
                        put("restaurantId", "rest-111")
                        put("storeSlug", "quebravazo")
                    }
                )
            }.toString()
        }

        val session = repo.login("12345678", "secret")
        assertEquals(expectedExp, session.expiresAtMs)
        assertEquals("refresh-tok-30d", session.refreshToken)
        assertEquals("user-owner-1" to "rest-111", sessionStore.getLastOwner())
    }

    @Test
    fun reconnectSync_executesFifoRemapsTempOrderAndProductIdsAndUpdatesCache() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("full_sync"))
        SessionStore(ctx).saveSession(TestData.sampleSession())
        val cache = OfflineCacheStore(ctx).apply { saveSnapshot(TestData.sampleSnapshot()) }
        val outbox = OfflineOutboxStore(ctx)

        val tempOrderId = outbox.nextTempId()
        outbox.enqueue(
            PendingOp(
                opId = "op-1-shift",
                type = PendingOpType.OPEN_CASH_SHIFT,
                payloadJson = """{"action":"open_shift","initial_amount":100,"initial_yape_amount":0,"cashier_name":"Carlos"}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-2-create-order",
                type = PendingOpType.CREATE_ORDER,
                targetOrderId = tempOrderId.toString(),
                tempId = tempOrderId,
                payloadJson = JSONObject().apply {
                    put("tempId", tempOrderId)
                    put("restaurant_id", "rest-111")
                    put("order_type", "mesa")
                    put("table_number", "1")
                    put("items", JSONArray().apply {
                        put(JSONObject().apply {
                            put("product_id", "prod-ceviche")
                            put("title", "Ceviche Clásico")
                            put("price", 32.0)
                            put("quantity", 1)
                        })
                    })
                    put("subtotal", 32.0)
                    put("total", 32.0)
                }.toString()
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-3-edit-order",
                type = PendingOpType.UPDATE_ORDER_ITEMS,
                targetOrderId = tempOrderId.toString(),
                tempId = tempOrderId,
                payloadJson = """{"subtotal":64.0,"total":64.0,"status":"preparing","items":[]}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-4-pay-order",
                type = PendingOpType.PAY_ORDER,
                targetOrderId = tempOrderId.toString(),
                tempId = tempOrderId,
                payloadJson = """{"payment_method":"yape","payment_status":"paid","status":"served","archived":true}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-5-create-prod",
                type = PendingOpType.CREATE_PRODUCT,
                targetOrderId = "local-prod-temp",
                payloadJson = """{"title":"Chicha Morada","price":15.0,"category_id":"cat-2","track_stock":false}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-6-update-prod",
                type = PendingOpType.UPDATE_PRODUCT,
                targetOrderId = "local-prod-temp",
                payloadJson = """{"id":"local-prod-temp","price":18.0,"is_active":false}"""
            )
        )

        val serverOrderJson = JSONObject().apply {
            put("id", "srv-ord-uuid-999")
            put("table_number", "1")
            put("order_type", "mesa")
            put("total", 64.0)
            put("status", "served")
            put("payment_status", "paid")
            put("payment_method", "yape")
        }

        handler = { method, rawTarget, _, _ ->
            val path = rawTarget.substringBefore("?")
            when {
                method == "POST" && path == "/api/admin/cash-shift" ->
                    200 to """{"ok":true}"""
                method == "POST" && path == "/api/waiter/orders" ->
                    201 to JSONObject().put("data", JSONObject(serverOrderJson.toString()).put("status", "pending").put("payment_status", "pending")).toString()
                method == "PUT" && path == "/api/waiter/orders/srv-ord-uuid-999" ->
                    200 to JSONObject().put("data", JSONObject(serverOrderJson.toString())).toString()
                method == "PUT" && path == "/api/waiter/orders/srv-ord-uuid-999/payment" ->
                    200 to JSONObject().put("data", JSONObject(serverOrderJson.toString()).put("status", "served").put("payment_status", "paid")).toString()
                method == "POST" && path == "/api/admin/product-mappings" ->
                    200 to """{"data":{"id":"srv-prod-uuid-888","title":"Chicha Morada","price":15.0,"category_id":"cat-2","is_active":true}}"""
                method == "PUT" && path == "/api/admin/product-mappings/srv-prod-uuid-888" ->
                    200 to """{"data":{"id":"srv-prod-uuid-888","title":"Chicha Morada","price":18.0,"category_id":"cat-2","is_active":false}}"""
                method == "GET" && path == "/api/admin/tables" ->
                    200 to """{"data":{"tables":[{"id":"t1","number":"1","label":"Mesa 1","is_active":true}]}}"""
                method == "GET" && path == "/api/admin/product-mappings" ->
                    200 to """{"products":[{"id":"srv-prod-uuid-888","title":"Chicha Morada","price":18.0,"category_id":"cat-2","is_active":false}],"categories":[{"id":"cat-2","name":"Bebidas"}]}"""
                method == "GET" && path == "/api/waiter/orders" ->
                    200 to JSONObject().put("data", JSONArray().put(serverOrderJson)).toString()
                method == "GET" && path == "/api/admin/cash-shift" ->
                    200 to """{"isOpen":true,"summary":{"totalSales":64.0}}"""
                method == "GET" && path == "/api/admin/modules/status" ->
                    200 to """{"ok":true,"has_billing_permission":false}"""
                else -> 404 to """{"error":"Not found: $method $path"}"""
            }
        }

        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)
        val res = syncManager.syncNow()

        assertEquals(6, res.syncedCount)
        assertEquals(0, res.failedCount)
        assertFalse(res.stoppedOffline)
        assertFalse(res.sessionExpired)
        assertEquals(0, outbox.count())

        val createReq = recordedRequests.first { it.method == "POST" && it.path == "/api/waiter/orders" }
        assertEquals("op-2-create-order", createReq.idempotencyHeader)
        assertEquals("op-2-create-order", JSONObject(createReq.body).getString("idempotency_key"))

        assertTrue(recordedRequests.any { it.method == "PUT" && it.path == "/api/waiter/orders/srv-ord-uuid-999" })
        assertTrue(recordedRequests.any { it.method == "PUT" && it.path == "/api/waiter/orders/srv-ord-uuid-999/payment" })
        assertTrue(recordedRequests.any { it.method == "PUT" && it.path == "/api/admin/product-mappings/srv-prod-uuid-888" })

        val updatedSnapshot = cache.loadSnapshot()
        assertTrue(updatedSnapshot.orders.any { it.id == "srv-ord-uuid-999" && it.paymentStatus == "paid" })
        assertTrue(updatedSnapshot.products.any { it.id == "srv-prod-uuid-888" && it.price == 18.0 && !it.isActive })
    }

    @Test
    fun permanent409OnCreateOrder_prunesDependentOpsOnlyAndSyncsRest() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("prune_409"))
        SessionStore(ctx).saveSession(TestData.sampleSession())
        val outbox = OfflineOutboxStore(ctx)
        val tempId = outbox.nextTempId()

        outbox.enqueue(
            PendingOp(
                opId = "op-bad-create",
                type = PendingOpType.CREATE_ORDER,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = """{"tempId":$tempId,"total":25}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-bad-pay",
                type = PendingOpType.PAY_ORDER,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = """{"payment_method":"efectivo"}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-good-mov",
                type = PendingOpType.ADD_CASH_MOVEMENT,
                payloadJson = """{"action":"add_movement","type":"egreso","amount":10,"reason":"Bolsas"}"""
            )
        )

        handler = { _, rawTarget, _, _ ->
            val path = rawTarget.substringBefore("?")
            when {
                path == "/api/waiter/orders" -> 409 to """{"error":"Stock insuficiente"}"""
                path == "/api/admin/cash-shift" -> 200 to """{"ok":true}"""
                else -> 200 to """{"ok":true,"data":[]}"""
            }
        }

        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)
        val res = syncManager.syncNow()

        assertEquals(1, res.failedCount)
        assertEquals(1, res.syncedCount)
        assertEquals(0, outbox.count())
        assertFalse(recordedRequests.any { it.path.contains("/payment") })
        assertTrue(recordedRequests.any { it.method == "POST" && it.path == "/api/admin/cash-shift" })
    }

    @Test
    fun concurrentSyncNow_sendsQueuedOpExactlyOnce() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("mutex_sync"))
        SessionStore(ctx).saveSession(TestData.sampleSession())
        val outbox = OfflineOutboxStore(ctx)
        outbox.enqueue(
            PendingOp(
                opId = "op-single-1",
                type = PendingOpType.ADD_CASH_MOVEMENT,
                payloadJson = """{"action":"add_movement","type":"egreso","amount":5,"reason":"Servilletas"}"""
            )
        )

        val postCount = AtomicInteger(0)
        handler = { method, rawTarget, _, _ ->
            if (method == "POST" && rawTarget.substringBefore("?") == "/api/admin/cash-shift") {
                Thread.sleep(60)
                postCount.incrementAndGet()
            }
            200 to """{"ok":true,"data":[]}"""
        }

        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)
        val results = listOf(
            async { syncManager.syncNow() },
            async { syncManager.syncNow() },
            async { syncManager.syncNow() }
        ).awaitAll()

        assertEquals(1, postCount.get())
        assertEquals(1, results.sumOf { it.syncedCount })
        assertEquals(0, outbox.count())
    }

    @Test
    fun buildConfig_usesLiveProductionUrl() {
        assertEquals("https://komi-lab.vercel.app", BuildConfig.API_BASE_URL)
        assertFalse(BuildConfig.API_BASE_URL.contains("komi-com.vercel.app"))
    }

    @Test
    fun login_nestedJsonError_isParsedCleanly() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("nested_error"))
        val sessionStore = SessionStore(ctx)
        val repo = KomiRepository(ctx, sessionStore, baseUrl)

        // Nested 500 error JSON object
        handler = { _, _, _, _ ->
            500 to """{"error":{"code":"500","message":"Falla interna controlada"}}"""
        }
        var thrown500: RepositoryException? = null
        try {
            repo.login("12345678", "secret")
        } catch (e: RepositoryException) {
            thrown500 = e
        }
        assertNotNull(thrown500)
        assertEquals(500, thrown500?.httpStatus)
        assertEquals("500", thrown500?.errorCode)
        assertEquals("Falla interna controlada", thrown500?.message)
        assertFalse(thrown500?.message.orEmpty().contains("{"))

        // Vercel 402 DEPLOYMENT_DISABLED nested error JSON object
        handler = { _, _, _, _ ->
            402 to """{"error":{"code":"402","message":"Payment required"}}"""
        }
        var thrown402: RepositoryException? = null
        try {
            repo.login("12345678", "secret")
        } catch (e: RepositoryException) {
            thrown402 = e
        }
        assertNotNull(thrown402)
        assertEquals(402, thrown402?.httpStatus)
        assertEquals("402", thrown402?.errorCode)
        assertFalse(thrown402?.message.orEmpty().contains("{"))
    }

    @Test
    fun retry403PermissionDenied_afterRefresh_preservesValidSession() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("retry_403"))
        val sessionStore = SessionStore(ctx).apply {
            saveSession(TestData.sampleSession())
        }
        val repo = KomiRepository(ctx, sessionStore, baseUrl)
        val cashShiftCalls = AtomicInteger(0)

        handler = { method, rawTarget, _, _ ->
            val path = rawTarget.substringBefore("?")
            when {
                method == "GET" && path == "/api/admin/cash-shift" -> {
                    if (cashShiftCalls.getAndIncrement() == 0) {
                        401 to """{"ok":false,"error":"Token expirado"}"""
                    } else {
                        403 to """{"ok":false,"error":"No autorizado para ver caja"}"""
                    }
                }
                method == "POST" && path == "/api/admin/refresh" -> {
                    200 to JSONObject().apply {
                        put("ok", true)
                        put("token", "fresh-token-abc")
                        put("refreshToken", "fresh-refresh-xyz")
                        put("expiresAt", System.currentTimeMillis() + 604_800_000L)
                    }.toString()
                }
                else -> 404 to """{"error":"Not found"}"""
            }
        }

        var thrown: RepositoryException? = null
        try {
            repo.fetchCashShift("quebravazo")
        } catch (e: RepositoryException) {
            thrown = e
        }

        assertNotNull(thrown)
        assertEquals(403, thrown?.httpStatus)
        val preserved = sessionStore.getSession()
        assertNotNull(preserved)
        assertEquals("fresh-token-abc", preserved?.accessToken)
    }

    @Test
    fun parseIsoDateMs_handlesMicrosecondsAndLimaFormats() {
        val microMs = parseIsoDateMs("2026-12-11T17:03:17.123456+00:00")
        val millisMs = parseIsoDateMs("2026-12-11T17:03:17.123Z")
        assertNotNull(microMs)
        assertEquals(millisMs, microMs)

        val dateOnlyMs = parseIsoDateMs("2026-12-31")
        val endOfDayLimaMs = parseIsoDateMs("2026-12-31T23:59:59-05:00")
        assertNotNull(dateOnlyMs)
        assertEquals(endOfDayLimaMs, dateOnlyMs)

        val naiveMinuteMs = parseIsoDateMs("2026-12-31T23:59")
        val explicitMinuteMs = parseIsoDateMs("2026-12-31T23:59:00-05:00")
        assertNotNull(naiveMinuteMs)
        assertEquals(explicitMinuteMs, naiveMinuteMs)
    }

    @Test
    fun syncNow_stopsWithSubscriptionBlockedFlagOn403SubscriptionBlocked() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("sub_blocked"))
        SessionStore(ctx).saveSession(TestData.sampleSession())
        val outbox = OfflineOutboxStore(ctx)
        outbox.enqueue(
            PendingOp(
                opId = "op-blocked-order",
                type = PendingOpType.CREATE_ORDER,
                targetOrderId = "-500",
                tempId = -500L,
                payloadJson = """{"tempId":-500,"total":35,"order_type":"mesa","table_number":"1","items":[]}"""
            )
        )

        handler = { _, _, _, _ ->
            403 to """{"error":"Suscripción pausada o vencida","subscription_blocked":true}"""
        }

        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)
        val res = syncManager.syncNow()

        assertTrue(res.subscriptionBlocked)
        assertFalse(res.sessionExpired)
        assertEquals(1, res.failedCount)
        assertEquals(1, outbox.count())
    }

    @Test
    fun updateSubscription_sendsCustomDeadlineAndSurfacesRequiresNewDeadline() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("sub_deadline"))
        val sessionStore = SessionStore(ctx).apply {
            saveSession(TestData.sampleSession())
        }
        val repo = KomiRepository(ctx, sessionStore, baseUrl)

        handler = { method, rawTarget, _, body ->
            val path = rawTarget.substringBefore("?")
            if (method == "PATCH" && path == "/api/superadmin/subscriptions") {
                val reqJson = JSONObject(body)
                if (reqJson.optString("status") == "active" && !reqJson.has("nextBillingDate")) {
                    400 to """{"ok":false,"error":"La suscripción ya venció","code":"REQUIRES_NEW_DEADLINE"}"""
                } else {
                    200 to JSONObject().apply {
                        put("ok", true)
                        put("data", JSONObject().apply {
                            put("id", "sub-1")
                            put("accountId", "rest-111")
                            put("accountName", "Restaurante Demo")
                            put("planId", "plan_pro")
                            put("planName", "Pro Restobar")
                            put("billingCycle", "monthly")
                            put("price", 149.0)
                            put("status", "active")
                            put("nextBillingDate", reqJson.optString("nextBillingDate"))
                        })
                    }.toString()
                }
            } else {
                404 to """{"error":"Not found"}"""
            }
        }

        var requiresDeadlineEx: RepositoryException? = null
        try {
            repo.updateSubscription(subscriptionId = "sub-1", status = "active")
        } catch (e: RepositoryException) {
            requiresDeadlineEx = e
        }
        assertNotNull(requiresDeadlineEx)
        assertEquals("REQUIRES_NEW_DEADLINE", requiresDeadlineEx?.errorCode)

        val updated = repo.updateSubscription(
            subscriptionId = "sub-1",
            status = "active",
            nextBillingDate = "2026-12-31T23:59:00-05:00"
        )
        assertEquals("active", updated.status)
        assertEquals("2026-12-31T23:59:00-05:00", updated.nextBillingDate)
    }

    @Test
    fun syncNow_preservesOutboxAndSetsCashClosedFlagOn400CashClosed() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("cash_closed_400"))
        SessionStore(ctx).saveSession(TestData.sampleSession())
        val outbox = OfflineOutboxStore(ctx)
        outbox.enqueue(
            PendingOp(
                opId = "op-cash-closed-pay",
                type = PendingOpType.PAY_ORDER,
                targetOrderId = "ord-123",
                payloadJson = """{"payment_method":"efectivo","payment_status":"paid"}"""
            )
        )

        handler = { _, _, _, _ ->
            400 to """{"error":"No se pueden procesar cobros con la caja cerrada.","cash_closed":true}"""
        }

        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)
        val res = syncManager.syncNow()

        assertTrue(res.cashClosed)
        assertEquals(0, res.syncedCount)
        assertEquals(1, outbox.count())
    }

    @Test
    fun syncNow_cancelOrderCallsDeleteAndPayOrderFallsBackOn400Transferencia() = runBlocking {
        val ctx = FakeAndroidContext(tempFolder.newFolder("delete_and_transfer"))
        SessionStore(ctx).saveSession(TestData.sampleSession())
        val outbox = OfflineOutboxStore(ctx)
        outbox.enqueue(
            PendingOp(
                opId = "op-pay-transfer",
                type = PendingOpType.PAY_ORDER,
                targetOrderId = "ord-tx-1",
                payloadJson = """{"payment_method":"transferencia","payment_status":"paid","status":"served"}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-del-order",
                type = PendingOpType.CANCEL_ORDER,
                targetOrderId = "ord-cancel-9",
                payloadJson = """{"status":"cancelled","archived":true}"""
            )
        )

        handler = { method, rawTarget, _, _ ->
            val path = rawTarget.substringBefore("?")
            when {
                method == "PUT" && path == "/api/waiter/orders/ord-tx-1/payment" ->
                    400 to """{"error":"Método de pago inválido"}"""
                method == "PUT" && path == "/api/waiter/orders/ord-tx-1" ->
                    200 to """{"data":{"id":"ord-tx-1","payment_method":"transferencia","payment_status":"paid","status":"served"}}"""
                method == "DELETE" && path == "/api/waiter/orders/ord-cancel-9" ->
                    200 to """{"ok":true,"id":"ord-cancel-9"}"""
                method.startsWith("GET") -> 200 to """{"data":[]}"""
                else -> 404 to """{"error":"Not found"}"""
            }
        }

        val syncManager = OfflineSyncManager.createForTest(ctx, baseUrl)
        val res = syncManager.syncNow()

        assertEquals(2, res.syncedCount)
        assertEquals(0, res.failedCount)
        assertEquals(0, outbox.count())
        assertTrue(recordedRequests.any { it.method == "PUT" && it.path == "/api/waiter/orders/ord-tx-1" })
        assertTrue(recordedRequests.any { it.method == "DELETE" && it.path == "/api/waiter/orders/ord-cancel-9" })
    }

    @Test
    fun taperCalculation_chargesOnlyEligibleLlevarItemsAndNeverDeliveryOrDrinks() {
        val food = ProductItem(id = "f1", title = "Lomo Saltado", price = 35.0, chargesTaper = true, taperPrice = 1.5)
        val drink = ProductItem(id = "d1", title = "Inca Kola", price = 6.0, chargesTaper = false, taperPrice = 1.0)
        val cart = listOf(
            CartItem(product = food, quantity = 2, takeaway = true),
            CartItem(product = drink, quantity = 3, takeaway = true)
        )

        assertEquals(3.0, MainViewModel.computeTaperCharge(cart, "llevar"), 0.001)
        assertEquals(0.0, MainViewModel.computeTaperCharge(cart, "delivery"), 0.001)
        assertEquals(0.0, MainViewModel.computeTaperCharge(cart, "mesa"), 0.001)
    }
}
