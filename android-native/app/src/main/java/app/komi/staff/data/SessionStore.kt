package app.komi.staff.data

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONObject
import java.util.UUID

class SessionStore(context: Context) {

    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Synchronized
    fun getSession(): SessionData? {
        val raw = prefs.getString(KEY_SESSION_JSON, null) ?: return null
        if (raw.isBlank()) return null
        return try {
            val parsed = ModelJson.sessionFromJson(JSONObject(raw))
            if (parsed.accessToken.isBlank()) null else parsed
        } catch (_: Exception) {
            null
        }
    }

    @Synchronized
    fun saveSession(session: SessionData) {
        val serialized = ModelJson.sessionToJson(session).toString()
        prefs.edit()
            .putString(KEY_SESSION_JSON, serialized)
            .putString(KEY_LAST_OWNER_UID, session.user.uid)
            .putString(KEY_LAST_OWNER_RESTAURANT_ID, session.user.restaurantId)
            .apply()
    }

    @Synchronized
    fun clearSession() {
        // Preserva KEY_DEVICE_ID, KEY_LAST_OWNER_* y KEY_PRINTER_* si la sesión expira sin red
        prefs.edit()
            .remove(KEY_SESSION_JSON)
            .remove(KEY_DEVICE_TOKEN)
            .remove(KEY_DEVICE_TOKEN_EXP)
            .apply()
    }

    @Synchronized
    fun getLastOwner(): Pair<String, String>? {
        val uid = prefs.getString(KEY_LAST_OWNER_UID, null)?.trim().orEmpty()
        if (uid.isEmpty()) return null
        val restId = prefs.getString(KEY_LAST_OWNER_RESTAURANT_ID, null)?.trim().orEmpty()
        return uid to restId
    }

    @Synchronized
    fun clearLastOwner() {
        prefs.edit()
            .remove(KEY_LAST_OWNER_UID)
            .remove(KEY_LAST_OWNER_RESTAURANT_ID)
            .apply()
    }

    @Synchronized
    fun getOrCreateDeviceId(): String {
        val existing = prefs.getString(KEY_DEVICE_ID, null)
        if (!existing.isNullOrBlank()) {
            return existing
        }
        val created = UUID.randomUUID().toString()
        prefs.edit().putString(KEY_DEVICE_ID, created).apply()
        return created
    }

    @Synchronized
    fun getDeviceToken(): String? {
        val token = prefs.getString(KEY_DEVICE_TOKEN, null)
        return if (token.isNullOrBlank()) null else token
    }

    @Synchronized
    fun getDeviceTokenExpMs(): Long = prefs.getLong(KEY_DEVICE_TOKEN_EXP, 0L)

    @Synchronized
    fun saveDeviceToken(token: String, expiresAtMs: Long) {
        prefs.edit()
            .putString(KEY_DEVICE_TOKEN, token)
            .putLong(KEY_DEVICE_TOKEN_EXP, expiresAtMs)
            .apply()
    }

    @Synchronized
    fun clearDeviceToken() {
        prefs.edit()
            .remove(KEY_DEVICE_TOKEN)
            .remove(KEY_DEVICE_TOKEN_EXP)
            .apply()
    }

    @Synchronized
    fun getSelectedPrinter(): Pair<String, String>? {
        val address = prefs.getString(KEY_PRINTER_ADDRESS, null)?.trim().orEmpty()
        if (address.isEmpty()) return null
        val name = prefs.getString(KEY_PRINTER_NAME, null)?.trim().orEmpty().ifEmpty { "Impresora BT" }
        return address to name
    }

    @Synchronized
    fun saveSelectedPrinter(address: String, name: String) {
        prefs.edit()
            .putString(KEY_PRINTER_ADDRESS, address.trim())
            .putString(KEY_PRINTER_NAME, name.trim())
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "komi_native_session"
        private const val KEY_SESSION_JSON = "session_json"
        private const val KEY_DEVICE_ID = "device_id"
        private const val KEY_DEVICE_TOKEN = "device_token"
        private const val KEY_DEVICE_TOKEN_EXP = "device_token_exp"
        private const val KEY_PRINTER_ADDRESS = "selected_printer_address"
        private const val KEY_PRINTER_NAME = "selected_printer_name"
        private const val KEY_LAST_OWNER_UID = "last_owner_uid"
        private const val KEY_LAST_OWNER_RESTAURANT_ID = "last_owner_restaurant_id"
    }
}
