package app.komi.staff.background

import android.content.Context
import app.komi.staff.data.OfflineCacheStore
import app.komi.staff.data.OfflineOutboxStore
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.SessionStore
import app.komi.staff.viewmodel.AppSection
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Motor local sin red que detecta comandas demoradas en cocina o mesas servidas sin cobro
 * a partir del snapshot offline superpuesto con la cola de operaciones pendientes.
 */
object OfflineOrderReminderEngine {

    private const val PREFS_NAME = "komi_offline_reminders"
    private const val LIMA_TZ_ID = "America/Lima"
    private const val KITCHEN_DELAY_MS = 15L * 60_000L
    private const val UNPAID_SERVED_DELAY_MS = 10L * 60_000L
    private const val RETENTION_MS = 24L * 60L * 60_000L
    private val KITCHEN_STATUSES = setOf("pending", "confirmed", "preparing")

    fun check(context: Context) {
        val appContext = context.applicationContext
        val session = SessionStore(appContext).getSession() ?: return

        val limaTz = TimeZone.getTimeZone(LIMA_TZ_ID)
        val nowMs = System.currentTimeMillis()
        val dayKey = formatLimaDayKey(nowMs, limaTz)

        val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val editor = prefs.edit()
        val cutoffMs = nowMs - RETENTION_MS
        for ((key, rawVal) in prefs.all) {
            val recordedAtMs = (rawVal as? Number)?.toLong() ?: 0L
            if (recordedAtMs < cutoffMs) {
                editor.remove(key)
            }
        }

        val cacheStore = OfflineCacheStore(appContext)
        val outboxStore = OfflineOutboxStore(appContext)
        val snapshot = outboxStore.applyPendingOpsToSnapshot(cacheStore.loadSnapshot())

        val role = session.user.role.lowercase(Locale.US).trim()
        val isChef = role == "chef" || role.contains("cocin")

        for (order in snapshot.orders) {
            val status = order.status.lowercase(Locale.US).trim()
            if (order.archived || status == "cancelled") continue

            val paymentStatus = order.paymentStatus.lowercase(Locale.US).trim()
            val locationLabel = formatOrderLocation(order)
            val isMesa = order.orderType.equals("mesa", ignoreCase = true) &&
                !order.tableNumber.isNullOrBlank()

            if (status in KITCHEN_STATUSES) {
                val createdAtMs = parseTimestampMs(order.createdAt)
                    ?: parseTimestampMs(order.updatedAt)
                    ?: continue
                val ageMs = nowMs - createdAtMs
                if (ageMs > KITCHEN_DELAY_MS) {
                    val dedupKey = "${order.id}_kitchen_${dayKey}"
                    if (!prefs.contains(dedupKey)) {
                        val ageMin = (ageMs / 60_000L).coerceAtLeast(16L)
                        val target = if (isChef) AppSection.KDS else AppSection.ORDERS
                        val message = buildString {
                            append("Lleva $ageMin min en cocina")
                            if (order.customerName.isNotBlank()) append(" • ${order.customerName}")
                            if (order.isPendingSync) append(" (pendiente de sincronizar)")
                        }
                        NotificationHelper.showAlert(
                            context = appContext,
                            notificationId = stableNotificationId(dedupKey),
                            title = "Demora en cocina • $locationLabel",
                            message = message,
                            targetSection = target,
                            subTarget = order.id
                        )
                        editor.putLong(dedupKey, nowMs)
                    }
                }
            } else if (status == "served" && paymentStatus != "paid") {
                val servedAtMs = parseTimestampMs(order.updatedAt)
                    ?: parseTimestampMs(order.createdAt)
                    ?: continue
                val ageMs = nowMs - servedAtMs
                if (ageMs > UNPAID_SERVED_DELAY_MS) {
                    val dedupKey = "${order.id}_unpaid_${dayKey}"
                    if (!prefs.contains(dedupKey)) {
                        val ageMin = (ageMs / 60_000L).coerceAtLeast(11L)
                        val target = when {
                            isChef -> AppSection.KDS
                            isMesa -> AppSection.TABLES
                            else -> AppSection.ORDERS
                        }
                        val amountText = String.format(Locale.US, "S/ %.2f", order.total)
                        val message = buildString {
                            append("Servido hace $ageMin min sin cobro • $amountText")
                            if (order.customerName.isNotBlank()) append(" • ${order.customerName}")
                        }
                        NotificationHelper.showAlert(
                            context = appContext,
                            notificationId = stableNotificationId(dedupKey),
                            title = "Cobro pendiente • $locationLabel",
                            message = message,
                            targetSection = target,
                            subTarget = order.tableNumber?.trim().takeIf { !it.isNullOrBlank() } ?: order.id
                        )
                        editor.putLong(dedupKey, nowMs)
                    }
                }
            }
        }

        editor.apply()
    }

    private fun formatLimaDayKey(epochMs: Long, limaTz: TimeZone): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        sdf.timeZone = limaTz
        return sdf.format(Date(epochMs))
    }

    internal fun parseTimestampMs(raw: String): Long? {
        val clean = raw.trim()
        if (clean.length < 19) return null

        val normalized = if (clean[10] == ' ') {
            clean.substring(0, 10) + "T" + clean.substring(11)
        } else {
            clean
        }
        val basePart = normalized.substring(0, 19)
        var rest = normalized.substring(19)
        if (rest.startsWith(".")) {
            var idx = 1
            while (idx < rest.length && rest[idx].isDigit()) {
                idx++
            }
            rest = rest.substring(idx)
        }

        val tz = when {
            rest.isEmpty() || rest.equals("Z", ignoreCase = true) -> TimeZone.getTimeZone("UTC")
            rest.startsWith("+") || rest.startsWith("-") -> {
                val sign = rest[0]
                val digits = rest.substring(1).filter { it.isDigit() }
                val gmtSpec = when (digits.length) {
                    2 -> "GMT$sign${digits}:00"
                    4 -> "GMT$sign${digits.substring(0, 2)}:${digits.substring(2, 4)}"
                    else -> "UTC"
                }
                TimeZone.getTimeZone(gmtSpec)
            }
            else -> TimeZone.getTimeZone("UTC")
        }

        return try {
            val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US)
            sdf.isLenient = false
            sdf.timeZone = tz
            sdf.parse(basePart)?.time
        } catch (_: Exception) {
            null
        }
    }

    private fun formatOrderLocation(order: OrderRecord): String {
        val table = order.tableNumber?.trim().orEmpty()
        return when {
            order.orderType.equals("mesa", ignoreCase = true) && table.isNotBlank() -> "Mesa #$table"
            order.orderType.equals("delivery", ignoreCase = true) -> "Delivery"
            table.isNotBlank() -> table
            else -> "Para Llevar"
        }
    }

    private fun stableNotificationId(key: String): Int =
        (key.hashCode() and 0x7FFFFFFF).coerceAtLeast(2000)
}
