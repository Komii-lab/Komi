package app.komi.staff

import app.komi.staff.background.OfflineOrderReminderEngine
import app.komi.staff.data.OfflineCacheStore
import app.komi.staff.data.OfflineOutboxStore
import app.komi.staff.data.PendingOp
import app.komi.staff.data.PendingOpType
import app.komi.staff.data.SessionStore
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class OfflineEngineTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun cacheStore_persistsAtomicallyAcrossFreshInstanceAndSurvivesCorruptJson() {
        val ctx = FakeAndroidContext(tempFolder.newFolder("cache"))
        val store1 = OfflineCacheStore(ctx)
        val snap = TestData.sampleSnapshot()

        store1.saveSnapshot(snap)
        val store2 = OfflineCacheStore(ctx)
        val loaded = store2.loadSnapshot()

        assertEquals(2, loaded.tables.size)
        assertEquals(2, loaded.products.size)
        assertEquals("Ceviche Clásico", loaded.products[0].title)
        assertEquals(10.0, loaded.products[1].stock ?: -1.0, 0.001)
        assertFalse(File(ctx.filesDir, "komi_offline_snapshot.json.tmp").exists())

        // Corrupt JSON recovers safely to empty snapshot instead of crashing
        File(ctx.filesDir, "komi_offline_snapshot.json").writeText("{corrupt-json")
        val recovered = OfflineCacheStore(ctx).loadSnapshot()
        assertTrue(recovered.products.isEmpty())
        assertTrue(recovered.orders.isEmpty())
    }

    @Test
    fun offlineOrderLifecycle_createEditServeAndPay_updatesOrdersStockAndCashShift() {
        val ctx = FakeAndroidContext(tempFolder.newFolder("order_lifecycle"))
        val outbox = OfflineOutboxStore(ctx)
        val base = TestData.sampleSnapshot()

        outbox.enqueue(
            PendingOp(
                opId = "op-open-shift",
                type = PendingOpType.OPEN_CASH_SHIFT,
                payloadJson = JSONObject().apply {
                    put("action", "open_shift")
                    put("initial_amount", 100.0)
                    put("initial_yape_amount", 20.0)
                    put("cashier_name", "Ana")
                }.toString()
            )
        )

        val tempId = outbox.nextTempId()
        assertTrue(tempId < 0L)

        outbox.enqueue(
            PendingOp(
                opId = "op-create-order",
                type = PendingOpType.CREATE_ORDER,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = JSONObject().apply {
                    put("tempId", tempId)
                    put("restaurant_id", "rest-111")
                    put("waiter_name", "Luis")
                    put("table_number", "1")
                    put("order_type", "mesa")
                    put(
                        "items",
                        JSONArray().apply {
                            put(JSONObject().apply {
                                put("product_id", "prod-ceviche")
                                put("title", "Ceviche Clásico")
                                put("price", 32.0)
                                put("quantity", 1)
                            })
                            put(JSONObject().apply {
                                put("product_id", "prod-pilsen")
                                put("title", "Cerveza Pilsen 630ml")
                                put("price", 12.0)
                                put("quantity", 2)
                                put("skip_kitchen", true)
                            })
                        }
                    )
                    put("subtotal", 56.0)
                    put("total", 56.0)
                    put("status", "pending")
                    put("payment_status", "pending")
                }.toString()
            )
        )

        outbox.enqueue(
            PendingOp(
                opId = "op-update-items",
                type = PendingOpType.UPDATE_ORDER_ITEMS,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = JSONObject().apply {
                    put(
                        "items",
                        JSONArray().apply {
                            put(JSONObject().apply {
                                put("product_id", "prod-ceviche")
                                put("title", "Ceviche Clásico")
                                put("price", 32.0)
                                put("quantity", 2)
                            })
                            put(JSONObject().apply {
                                put("product_id", "prod-pilsen")
                                put("title", "Cerveza Pilsen 630ml")
                                put("price", 12.0)
                                put("quantity", 2)
                                put("skip_kitchen", true)
                            })
                        }
                    )
                    put("subtotal", 88.0)
                    put("total", 88.0)
                    put("status", "preparing")
                }.toString()
            )
        )

        outbox.enqueue(
            PendingOp(
                opId = "op-pay",
                type = PendingOpType.PAY_ORDER,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = JSONObject().apply {
                    put("payment_method", "efectivo")
                    put("payment_status", "paid")
                    put("status", "served")
                    put("archived", true)
                    put("doc_type", "NTV")
                }.toString()
            )
        )

        val effective = outbox.applyPendingOpsToSnapshot(base)

        assertEquals(1, effective.orders.size)
        val ord = effective.orders.first()
        assertEquals(88.0, ord.total, 0.001)
        assertEquals("paid", ord.paymentStatus)
        assertEquals("served", ord.status)
        assertTrue(ord.archived)
        assertTrue(ord.isPendingSync)

        // Tracked product stock deducted (10 - 2 = 8), untracked stays null
        val pilsen = effective.products.first { it.id == "prod-pilsen" }
        val ceviche = effective.products.first { it.id == "prod-ceviche" }
        assertEquals(8.0, pilsen.stock ?: -1.0, 0.001)
        assertNull(ceviche.stock)

        // Cash shift reflects opening + efectivo sale
        assertTrue(effective.cashShift.isOpen)
        assertEquals(88.0, effective.cashShift.summary.totalSales, 0.001)
        assertEquals(188.0, effective.cashShift.summary.totalInCash, 0.001)
    }

    @Test
    fun smartCancel_unsyncedNegativeTempOrder_purgesCreateAndEditsCompletely() {
        val ctx = FakeAndroidContext(tempFolder.newFolder("smart_cancel"))
        val outbox = OfflineOutboxStore(ctx)
        val tempId = outbox.nextTempId()

        outbox.enqueue(
            PendingOp(
                opId = "op-create",
                type = PendingOpType.CREATE_ORDER,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = """{"tempId":$tempId,"total":30}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-edit",
                type = PendingOpType.UPDATE_ORDER_STATUS,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = """{"status":"preparing"}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-cash",
                type = PendingOpType.ADD_CASH_MOVEMENT,
                payloadJson = """{"type":"egreso","amount":15,"reason":"Hielo"}"""
            )
        )

        val remaining = outbox.enqueueWithSmartCancel(
            PendingOp(
                opId = "op-cancel",
                type = PendingOpType.CANCEL_ORDER,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = """{"status":"cancelled","archived":true}"""
            )
        )

        // Order ops removed cleanly; unrelated cash movement preserved
        assertEquals(1, remaining.size)
        assertEquals("op-cash", remaining.first().opId)
        assertEquals(1, outbox.count())
    }

    @Test
    fun offlineCashShiftAndOwnerCatalogMutations_applyOptimisticallyAndIdempotently() {
        val ctx = FakeAndroidContext(tempFolder.newFolder("cash_and_catalog"))
        val outbox = OfflineOutboxStore(ctx)
        val base = TestData.sampleSnapshot()

        outbox.enqueue(
            PendingOp(
                opId = "op-open",
                type = PendingOpType.OPEN_CASH_SHIFT,
                payloadJson = """{"initial_amount":200,"initial_yape_amount":50,"cashier_name":"Cajero 1"}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-egreso",
                type = PendingOpType.ADD_CASH_MOVEMENT,
                payloadJson = """{"type":"egreso","amount":30,"reason":"Limones","responsible":"Cajero 1"}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-ingreso",
                type = PendingOpType.ADD_CASH_MOVEMENT,
                payloadJson = """{"type":"ingreso","amount":45,"reason":"Sencillo","responsible":"Cajero 1"}"""
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-create-prod",
                type = PendingOpType.CREATE_PRODUCT,
                targetOrderId = "local-prod-1",
                payloadJson = JSONObject().apply {
                    put("title", "Inca Kola 1.5L")
                    put("price", 10.0)
                    put("category_id", "cat-2")
                    put("track_stock", true)
                    put("stock", 12.0)
                }.toString()
            )
        )
        outbox.enqueue(
            PendingOp(
                opId = "op-update-prod",
                type = PendingOpType.UPDATE_PRODUCT,
                targetOrderId = "local-prod-1",
                payloadJson = JSONObject().apply {
                    put("id", "local-prod-1")
                    put("price", 11.5)
                    put("stock", 9.0)
                    put("track_stock", true)
                    put("is_active", false)
                }.toString()
            )
        )

        val snap = outbox.applyPendingOpsToSnapshot(base)
        assertEquals(215.0, snap.cashShift.summary.totalInCash, 0.001)
        assertEquals(2, snap.cashShift.movements.size)
        assertEquals(3, snap.products.size)

        val newProd = snap.products.first { it.id == "local-prod-1" }
        assertEquals("Inca Kola 1.5L", newProd.title)
        assertEquals("Bebidas", newProd.categoryName)
        assertEquals(11.5, newProd.price, 0.001)
        assertEquals(9.0, newProd.stock ?: -1.0, 0.001)
        assertFalse(newProd.isActive)

        // Closing shift marks isOpen = false
        outbox.enqueue(
            PendingOp(
                opId = "op-close",
                type = PendingOpType.CLOSE_CASH_SHIFT,
                payloadJson = """{"counted_cash":215,"counted_yape":50,"notes":"Cuadrado"}"""
            )
        )
        val afterClose = outbox.applyPendingOpsToSnapshot(base)
        assertFalse(afterClose.cashShift.isOpen)
    }

    @Test
    fun sessionStore_preservesLastOwnerAcrossClearSessionAndClearsOnExplicitLogout() {
        val ctx = FakeAndroidContext(tempFolder.newFolder("session_store"))
        val store = SessionStore(ctx)
        val session = TestData.sampleSession()

        store.saveSession(session)
        assertNotNull(store.getSession())
        assertEquals("user-owner-1" to "rest-111", store.getLastOwner())

        store.clearSession()
        assertNull(store.getSession())
        assertEquals("user-owner-1" to "rest-111", store.getLastOwner())

        store.clearLastOwner()
        assertNull(store.getLastOwner())
    }

    @Test
    fun reminderEngine_parsesVariousIso8601FormatsSafely() {
        val utcMs = OfflineOrderReminderEngine.parseTimestampMs("2026-12-07T04:00:00Z")
        val limaMs = OfflineOrderReminderEngine.parseTimestampMs("2026-12-06 23:00:00.123-05:00")
        assertNotNull(utcMs)
        assertNotNull(limaMs)
        assertEquals(utcMs, limaMs)
        assertNull(OfflineOrderReminderEngine.parseTimestampMs("invalid"))
    }
}
