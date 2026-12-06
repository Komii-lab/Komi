package app.komi.staff.data

import android.content.Context
import org.json.JSONObject
import java.io.File

class OfflineCacheStore(context: Context) {

    private val appContext = context.applicationContext
    private val cacheFile = File(appContext.filesDir, CACHE_FILE_NAME)
    private val tempFile = File(appContext.filesDir, "$CACHE_FILE_NAME.tmp")
    private val lock = Any()

    fun loadSnapshot(): OfflineSnapshot = synchronized(lock) {
        if (!cacheFile.exists() || !cacheFile.isFile) {
            return@synchronized OfflineSnapshot()
        }
        return@synchronized try {
            val raw = cacheFile.readText(Charsets.UTF_8)
            if (raw.isBlank()) {
                OfflineSnapshot()
            } else {
                ModelJson.snapshotFromJson(JSONObject(raw))
            }
        } catch (_: Exception) {
            OfflineSnapshot()
        }
    }

    fun saveSnapshot(snapshot: OfflineSnapshot) = synchronized(lock) {
        val withTimestamp = if (snapshot.savedAtMs > 0L) {
            snapshot
        } else {
            snapshot.copy(savedAtMs = System.currentTimeMillis())
        }
        val content = ModelJson.snapshotToJson(withTimestamp).toString()
        cacheFile.parentFile?.mkdirs()
        tempFile.writeText(content, Charsets.UTF_8)
        if (!tempFile.renameTo(cacheFile)) {
            cacheFile.writeText(content, Charsets.UTF_8)
            tempFile.delete()
        }
    }

    fun clear() = synchronized(lock) {
        if (tempFile.exists()) tempFile.delete()
        if (cacheFile.exists()) cacheFile.delete()
    }

    companion object {
        private const val CACHE_FILE_NAME = "komi_offline_snapshot.json"
    }
}
