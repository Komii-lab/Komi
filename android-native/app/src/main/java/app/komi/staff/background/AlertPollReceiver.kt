package app.komi.staff.background

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import app.komi.staff.data.SessionStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Receptor de alarmas periódicas que ejecuta primero los recordatorios locales sin red,
 * luego consulta alertas remotas si hay internet y reprograma el siguiente ciclo.
 */
class AlertPollReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val appContext = context.applicationContext
        val pendingResult = goAsync()

        val pm = appContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val wakeLock = pm?.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "KomiStaff:AlertPollWakeLock"
        )?.apply {
            setReferenceCounted(false)
        }

        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                try {
                    wakeLock?.acquire(10_000L)
                } catch (_: SecurityException) {
                    // Continue best-effort if wake lock permission is restricted.
                }

                if (SessionStore(appContext).getSession() == null) {
                    return@launch
                }

                // Offline reminders always run before any network checks.
                OfflineOrderReminderEngine.check(appContext)

                if (AlertPollScheduler.isNetworkAvailable(appContext)) {
                    AlertPoller.poll(appContext)
                }

                AlertPollScheduler.scheduleNext(appContext)
            } finally {
                try {
                    if (wakeLock?.isHeld == true) {
                        wakeLock.release()
                    }
                } catch (_: Exception) {
                }
                try {
                    pendingResult.finish()
                } catch (_: Exception) {
                }
            }
        }
    }
}
