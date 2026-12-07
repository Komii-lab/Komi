package app.komi.staff

import android.content.Context
import android.content.ContextWrapper
import android.content.SharedPreferences
import app.komi.staff.data.AdminCategoryItem
import app.komi.staff.data.OfflineSnapshot
import app.komi.staff.data.ProductItem
import app.komi.staff.data.RestaurantTable
import app.komi.staff.data.SessionData
import app.komi.staff.data.StaffUser
import java.io.File
import java.util.concurrent.ConcurrentHashMap

class InMemorySharedPreferences : SharedPreferences {
    private val map = LinkedHashMap<String, Any?>()
    private val lock = Any()

    override fun getAll(): MutableMap<String, *> = synchronized(lock) { LinkedHashMap(map) }

    override fun getString(key: String?, defValue: String?): String? = synchronized(lock) {
        if (key == null || !map.containsKey(key)) defValue else map[key] as? String ?: defValue
    }

    @Suppress("UNCHECKED_CAST")
    override fun getStringSet(key: String?, defValues: MutableSet<String>?): MutableSet<String>? = synchronized(lock) {
        if (key == null || !map.containsKey(key)) defValues else (map[key] as? Set<String>)?.toMutableSet() ?: defValues
    }

    override fun getInt(key: String?, defValue: Int): Int = synchronized(lock) {
        (map[key] as? Number)?.toInt() ?: defValue
    }

    override fun getLong(key: String?, defValue: Long): Long = synchronized(lock) {
        (map[key] as? Number)?.toLong() ?: defValue
    }

    override fun getFloat(key: String?, defValue: Float): Float = synchronized(lock) {
        (map[key] as? Number)?.toFloat() ?: defValue
    }

    override fun getBoolean(key: String?, defValue: Boolean): Boolean = synchronized(lock) {
        (map[key] as? Boolean) ?: defValue
    }

    override fun contains(key: String?): Boolean = synchronized(lock) {
        key != null && map.containsKey(key)
    }

    override fun edit(): SharedPreferences.Editor = EditorImpl()

    override fun registerOnSharedPreferenceChangeListener(
        listener: SharedPreferences.OnSharedPreferenceChangeListener?
    ) {
        // Not needed for unit tests
    }

    override fun unregisterOnSharedPreferenceChangeListener(
        listener: SharedPreferences.OnSharedPreferenceChangeListener?
    ) {
        // Not needed for unit tests
    }

    private inner class EditorImpl : SharedPreferences.Editor {
        private val pending = LinkedHashMap<String, Any?>()
        private var clearAll = false

        override fun putString(key: String?, value: String?): SharedPreferences.Editor {
            if (key != null) pending[key] = value
            return this
        }

        override fun putStringSet(key: String?, values: MutableSet<String>?): SharedPreferences.Editor {
            if (key != null) pending[key] = values?.toSet()
            return this
        }

        override fun putInt(key: String?, value: Int): SharedPreferences.Editor {
            if (key != null) pending[key] = value
            return this
        }

        override fun putLong(key: String?, value: Long): SharedPreferences.Editor {
            if (key != null) pending[key] = value
            return this
        }

        override fun putFloat(key: String?, value: Float): SharedPreferences.Editor {
            if (key != null) pending[key] = value
            return this
        }

        override fun putBoolean(key: String?, value: Boolean): SharedPreferences.Editor {
            if (key != null) pending[key] = value
            return this
        }

        override fun remove(key: String?): SharedPreferences.Editor {
            if (key != null) pending[key] = REMOVED
            return this
        }

        override fun clear(): SharedPreferences.Editor {
            clearAll = true
            return this
        }

        override fun commit(): Boolean {
            synchronized(lock) {
                if (clearAll) {
                    map.clear()
                }
                for ((k, v) in pending) {
                    if (v === REMOVED || v == null) {
                        map.remove(k)
                    } else {
                        map[k] = v
                    }
                }
            }
            return true
        }

        override fun apply() {
            commit()
        }
    }

    companion object {
        private val REMOVED = Any()
    }
}

class FakeAndroidContext(private val rootDir: File) : ContextWrapper(null) {
    private val prefsMap = ConcurrentHashMap<String, InMemorySharedPreferences>()

    init {
        rootDir.mkdirs()
    }

    override fun getApplicationContext(): Context = this

    override fun getFilesDir(): File = rootDir

    override fun getSharedPreferences(name: String?, mode: Int): SharedPreferences {
        val key = name ?: "default"
        return prefsMap.getOrPut(key) { InMemorySharedPreferences() }
    }
}

object TestData {
    fun sampleUser(
        uid: String = "user-owner-1",
        role: String = "owner",
        restaurantId: String = "rest-111",
        storeSlug: String = "quebravazo"
    ) = StaffUser(
        uid = uid,
        email = "owner@quebravazo.pe",
        name = "Carlos Owner",
        dni = "12345678",
        role = role,
        isSuperAdmin = false,
        restaurantId = restaurantId,
        restaurantName = "Que Bravazo",
        storeSlug = storeSlug,
        branch = "Principal"
    )

    fun sampleSession(
        expiresAtMs: Long = System.currentTimeMillis() + 3_600_000L,
        accessToken: String = "jwt-access-1",
        refreshToken: String = "jwt-refresh-1",
        user: StaffUser = sampleUser()
    ) = SessionData(
        accessToken = accessToken,
        refreshToken = refreshToken,
        expiresAtMs = expiresAtMs,
        user = user
    )

    fun sampleSnapshot(): OfflineSnapshot = OfflineSnapshot(
        tables = listOf(
            RestaurantTable(id = "t1", number = "1", label = "Mesa 1"),
            RestaurantTable(id = "t2", number = "2", label = "Mesa 2")
        ),
        products = listOf(
            ProductItem(
                id = "prod-ceviche",
                title = "Ceviche Clásico",
                price = 32.0,
                categoryId = "cat-1",
                categoryName = "Entradas",
                stock = null,
                trackStock = false,
                isActive = true
            ),
            ProductItem(
                id = "prod-pilsen",
                title = "Cerveza Pilsen 630ml",
                price = 12.0,
                categoryId = "cat-2",
                categoryName = "Bebidas",
                stock = 10.0,
                trackStock = true,
                isActive = true,
                sendToKitchen = false
            )
        ),
        categories = listOf(
            AdminCategoryItem(id = "cat-1", name = "Entradas", slug = "entradas"),
            AdminCategoryItem(id = "cat-2", name = "Bebidas", slug = "bebidas")
        ),
        savedAtMs = 1_700_000_000_000L
    )
}
