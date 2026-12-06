package app.komi.staff.background

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.PowerManager
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import app.komi.staff.data.SessionStore
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit

/**
 * Programador adaptativo de sondeo en segundo plano mediante AlarmManager + WorkManager.
 */
object AlertPollScheduler {

    private const val ACTION_POLL_ALERTS = "app.komi.staff.ACTION_POLL_ALERTS"
    private const val ALARM_REQUEST_CODE = 4101
    private const val BACKUP_WORK_NAME = "komi_alert_backup_work"
    private const val LIMA_TZ_ID = "America/Lima"

    private const val DELAY_INTERACTIVE_MS = 25_000L
    private const val DELAY_DAY_IDLE_MS = 60_000L
    private const val DELAY_NIGHT_IDLE_MS = 120_000L

    fun start(context: Context) {
        val appContext = context.applicationContext
        if (SessionStore(appContext).getSession() == null) return
        scheduleNext(appContext)
        enqueueBackupWorker(appContext)
    }

    fun scheduleNext(context: Context) {
        val appContext = context.applicationContext
        if (SessionStore(appContext).getSession() == null) return

        val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val triggerAtMs = System.currentTimeMillis() + computeNextDelayMs(appContext)
        val pendingIntent = buildAlarmPendingIntent(appContext, PendingIntent.FLAG_UPDATE_CURRENT) ?: return

        val canUseExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            alarmManager.canScheduleExactAlarms()
        } else {
            true
        }

        if (canUseExact) {
            try {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMs,
                    pendingIntent
                )
                return
            } catch (_: SecurityException) {
                // Fall through to inexact allow-while-idle alarm.
            }
        }

        alarmManager.setAndAllowWhileIdle(
            AlarmManager.RTC_WAKEUP,
            triggerAtMs,
            pendingIntent
        )
    }

    fun cancel(context: Context) {
        val appContext = context.applicationContext
        val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
        val existingIntent = buildAlarmPendingIntent(appContext, PendingIntent.FLAG_NO_CREATE)
        if (existingIntent != null) {
            alarmManager?.cancel(existingIntent)
            existingIntent.cancel()
        }
        WorkManager.getInstance(appContext).cancelUniqueWork(BACKUP_WORK_NAME)
    }

    private fun enqueueBackupWorker(context: Context) {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.NOT_REQUIRED)
            .build()
        val request = PeriodicWorkRequestBuilder<AlertBackupWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            BACKUP_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }

    internal fun computeNextDelayMs(context: Context): Long {
        val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
        if (pm?.isInteractive == true) return DELAY_INTERACTIVE_MS

        val cal = Calendar.getInstance(TimeZone.getTimeZone(LIMA_TZ_ID), Locale.US)
        val hour = cal.get(Calendar.HOUR_OF_DAY)
        return if (hour in 0..5) DELAY_NIGHT_IDLE_MS else DELAY_DAY_IDLE_MS
    }

    internal fun isNetworkAvailable(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return false
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun buildAlarmPendingIntent(context: Context, extraFlag: Int): PendingIntent? {
        val intent = Intent(context, AlertPollReceiver::class.java).apply {
            action = ACTION_POLL_ALERTS
        }
        return PendingIntent.getBroadcast(
            context,
            ALARM_REQUEST_CODE,
            intent,
            extraFlag or PendingIntent.FLAG_IMMUTABLE
        )
    }
}

class AlertBackupWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        if (SessionStore(applicationContext).getSession() == null) {
            return Result.success()
        }

        OfflineOrderReminderEngine.check(applicationContext)

        if (AlertPollScheduler.isNetworkAvailable(applicationContext)) {
            AlertPoller.poll(applicationContext)
        }

        AlertPollScheduler.scheduleNext(applicationContext)
        return Result.success()
    }
}
