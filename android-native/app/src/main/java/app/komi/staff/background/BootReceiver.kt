package app.komi.staff.background

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import app.komi.staff.data.OfflineOutboxStore
import app.komi.staff.data.SessionStore

/**
 * Reinicia la programación de alertas y sincronización pendiente tras reinicio o actualización.
 */
class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            return
        }

        val appContext = context.applicationContext
        if (SessionStore(appContext).getSession() != null) {
            AlertPollScheduler.start(appContext)
        }
        if (OfflineOutboxStore(appContext).count() > 0) {
            OfflineSyncWorker.enqueue(appContext)
        }
    }
}
