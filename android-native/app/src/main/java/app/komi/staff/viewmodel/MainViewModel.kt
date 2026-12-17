package app.komi.staff.viewmodel

import android.app.Application
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.komi.staff.MainActivity
import app.komi.staff.background.AlertPollScheduler
import app.komi.staff.background.OfflineSyncWorker
import app.komi.staff.data.AdminCategoryItem
import app.komi.staff.data.CashMovement
import app.komi.staff.data.CashShiftInfo
import app.komi.staff.data.CashShiftSnapshot
import app.komi.staff.data.CashShiftSummary
import app.komi.staff.data.CustomerRecord
import app.komi.staff.data.IssuedInvoiceInfo
import app.komi.staff.data.KomiRepository
import app.komi.staff.data.ModelJson
import app.komi.staff.data.OfflineCacheStore
import app.komi.staff.data.OfflineException
import app.komi.staff.data.OfflineOutboxStore
import app.komi.staff.data.OfflineSnapshot
import app.komi.staff.data.OfflineSyncManager
import app.komi.staff.data.OrderLineItem
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.PendingOp
import app.komi.staff.data.PendingOpType
import app.komi.staff.data.ProductItem
import app.komi.staff.data.RepositoryException
import app.komi.staff.data.RestaurantTable
import app.komi.staff.data.RestaurantTicketSettings
import app.komi.staff.data.RolePermissions
import app.komi.staff.data.SessionData
import app.komi.staff.data.SessionExpiredException
import app.komi.staff.data.SessionStore
import app.komi.staff.data.SuperAdminAccountItem
import app.komi.staff.data.SuperAdminOverviewData
import app.komi.staff.data.SuperAdminPendingPaymentItem
import app.komi.staff.data.SuperAdminSubscriptionItem
import app.komi.staff.data.TenantSubscriptionStatus
import app.komi.staff.hardware.EscPosPrinterManager
import app.komi.staff.hardware.PrinterDevice
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

enum class AppSection(val label: String) {
    TABLES("Mesas"),
    POS("POS"),
    KDS("Cocina"),
    ORDERS("Pedidos"),
    CASH("Caja"),
    OWNER_DASHBOARD("Resumen"),
    OWNER_PRODUCTS("Carta"),
    OWNER_STOCK("Stock"),
    SA_OVERVIEW("SaaS"),
    SA_ACCOUNTS("Cuentas"),
    SA_SUBSCRIPTIONS("Planes"),
    PROFILE("Ajustes")
}

data class CartItem(
    val product: ProductItem,
    val quantity: Int = 1,
    val notes: String = "",
    val takeaway: Boolean = false
)

data class InAppBanner(
    val title: String,
    val message: String,
    val targetSection: AppSection = AppSection.ORDERS
)

data class UiState(
    val isInitialized: Boolean = false,
    val session: SessionData? = null,
    val activeSection: AppSection = AppSection.TABLES,
    val isLoading: Boolean = false,
    val isRefreshing: Boolean = false,
    val isOffline: Boolean = false,
    val isSyncing: Boolean = false,
    val pendingSyncCount: Int = 0,
    val pendingOps: List<PendingOp> = emptyList(),
    val tables: List<RestaurantTable> = emptyList(),
    val products: List<ProductItem> = emptyList(),
    val categories: List<AdminCategoryItem> = emptyList(),
    val orders: List<OrderRecord> = emptyList(),
    val cashShift: CashShiftSnapshot = CashShiftSnapshot(),
    val hasBillingPermission: Boolean = false,
    val superAdminOverview: SuperAdminOverviewData? = null,
    val superAdminAccounts: List<SuperAdminAccountItem> = emptyList(),
    val superAdminSubscriptions: List<SuperAdminSubscriptionItem> = emptyList(),
    val superAdminPendingPayments: List<SuperAdminPendingPaymentItem> = emptyList(),
    val subscriptionStatus: TenantSubscriptionStatus? = null,
    val isSubscriptionBlocked: Boolean = false,
    val requiresNewDeadlineSubId: String? = null,
    val renewalSubmitting: Boolean = false,
    val renewalSubmittedMessage: String? = null,
    val renewalErrorMessage: String? = null,
    val isImpersonating: Boolean = false,
    val selectedTableNumber: String? = null,
    val editingOrderId: String? = null,
    val orderType: String = "mesa",
    val cart: List<CartItem> = emptyList(),
    val customerName: String = "",
    val customerPhone: String = "",
    val orderNotes: String = "",
    val selectedCategory: String = "Todos",
    val productSearchQuery: String = "",
    val snackbarMessage: String? = null,
    val errorMessage: String? = null,
    val inAppBanner: InAppBanner? = null,
    val pairedPrinters: List<PrinterDevice> = emptyList(),
    val selectedPrinterAddress: String? = null,
    val selectedPrinterName: String? = null,
    val isPrinting: Boolean = false,
    val lastSyncAtMs: Long = 0L,
    val maxProducts: Int? = null,
    val productsLimitType: String = "unlimited",
    val ticketSettings: RestaurantTicketSettings = RestaurantTicketSettings(),
    val customers: List<CustomerRecord> = emptyList()
)

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application
    private val sessionStore = SessionStore(app)
    private val repository = KomiRepository(app, sessionStore)
    private val cacheStore = OfflineCacheStore(app)
    private val outboxStore = OfflineOutboxStore(app)
    private val syncManager = OfflineSyncManager.getInstance(app)
    private val printerManager = EscPosPrinterManager(app)
    private val connectivityManager =
        app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager

    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()

    private var pollingJob: Job? = null
    private var refreshJob: Job? = null
    private var syncJob: Job? = null
    private var resyncRequested = false
    private var bannerJob: Job? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    init {
        hydrateInitialState()
        registerConnectivityCallback()
        observeActivityEvents()
        startForegroundPolling()
    }

    private fun hydrateInitialState() {
        val session = sessionStore.getSession()
        val cachedSnapshot = cacheStore.loadSnapshot()
        val pendingOps = outboxStore.getAll()
        val effectiveSnapshot = outboxStore.applyPendingOpsToSnapshot(cachedSnapshot, pendingOps)
        val savedPrinter = sessionStore.getSelectedPrinter()
        val online = AlertPollScheduler.isNetworkAvailable(app)
        val user = session?.user

        _uiState.update {
            applyEffectiveSnapshot(it, effectiveSnapshot, pendingOps).copy(
                isInitialized = true,
                session = session,
                isImpersonating = user?.isImpersonating == true,
                activeSection = RolePermissions.defaultSectionFor(
                    user = user,
                    isImpersonating = user?.isImpersonating == true
                ),
                isOffline = !online,
                selectedPrinterAddress = savedPrinter?.first,
                selectedPrinterName = savedPrinter?.second,
                lastSyncAtMs = cachedSnapshot.savedAtMs
            )
        }

        refreshPairedPrinters()

        if (session != null) {
            AlertPollScheduler.start(app)
            if (pendingOps.isNotEmpty()) {
                OfflineSyncWorker.enqueue(app)
            }
            if (online) {
                verifySessionAndSyncPermissions(silent = true)
                if (pendingOps.isNotEmpty()) {
                    triggerManualSync()
                } else {
                    refreshAll(silent = cachedSnapshot.savedAtMs > 0L)
                }
            }
        }
    }

    private fun registerConnectivityCallback() {
        val cm = connectivityManager ?: return
        val request = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                val wasOffline = _uiState.value.isOffline
                _uiState.update { it.copy(isOffline = false) }
                if (sessionStore.getSession() != null) {
                    if (outboxStore.count() > 0) {
                        triggerManualSync()
                    } else if (wasOffline) {
                        refreshAll(silent = true)
                    }
                }
            }

            override fun onLost(network: Network) {
                val online = AlertPollScheduler.isNetworkAvailable(app)
                _uiState.update { it.copy(isOffline = !online) }
            }

            override fun onUnavailable() {
                val online = AlertPollScheduler.isNetworkAvailable(app)
                _uiState.update { it.copy(isOffline = !online) }
            }
        }
        try {
            cm.registerNetworkCallback(request, callback)
            networkCallback = callback
        } catch (_: Exception) {
        }
    }

    private fun observeActivityEvents() {
        viewModelScope.launch {
            MainActivity.navEvents.collect { section ->
                if (_uiState.value.session != null) {
                    selectSection(section)
                }
            }
        }
        viewModelScope.launch {
            MainActivity.inAppBannerEvents.collect { banner ->
                _uiState.update { it.copy(inAppBanner = banner) }
                bannerJob?.cancel()
                bannerJob = viewModelScope.launch {
                    delay(6_000L)
                    dismissBanner()
                }
            }
        }
    }

    private fun startForegroundPolling() {
        pollingJob?.cancel()
        pollingJob = viewModelScope.launch {
            var tickCount = 0
            while (isActive) {
                delay(FOREGROUND_POLL_INTERVAL_MS)
                tickCount++
                val state = _uiState.value
                val user = state.session?.user ?: continue
                if (state.isOffline || state.isSyncing) continue

                val isPureSuperAdmin = user.isSuperAdmin && !state.isImpersonating
                if (!isPureSuperAdmin) {
                    if (tickCount % 3 == 0) {
                        verifySessionAndSyncPermissions(silent = true)
                        checkTenantSubscription(force = true, silent = true)
                    }
                    if (!state.isSubscriptionBlocked && state.activeSection in LIVE_POLL_SECTIONS) {
                        refreshAll(silent = true)
                    }
                }
            }
        }
    }

    private fun verifySessionAndSyncPermissions(silent: Boolean = true) {
        val currentSession = _uiState.value.session ?: sessionStore.getSession() ?: return
        if (!AlertPollScheduler.isNetworkAvailable(app)) return
        viewModelScope.launch {
            try {
                val verifiedUser = repository.verifySession() ?: return@launch
                val mergedUser = if (currentSession.user.isImpersonating) {
                    verifiedUser.copy(
                        isImpersonating = true,
                        restaurantId = currentSession.user.restaurantId,
                        restaurantName = currentSession.user.restaurantName,
                        storeSlug = currentSession.user.storeSlug,
                        branch = currentSession.user.branch
                    )
                } else {
                    verifiedUser
                }
                val updatedSession = currentSession.copy(user = mergedUser)
                sessionStore.saveSession(updatedSession)
                _uiState.update { st ->
                    val nextSection = if (RolePermissions.canAccessSection(mergedUser, st.activeSection, st.isImpersonating)) {
                        st.activeSection
                    } else {
                        RolePermissions.defaultSectionFor(mergedUser, st.isImpersonating)
                    }
                    st.copy(
                        session = updatedSession,
                        activeSection = nextSection
                    )
                }
            } catch (_: SessionExpiredException) {
                handleSessionExpiredOnRefresh()
            } catch (_: Exception) {
                if (!silent) {
                    // Ignora errores transitorios de red durante verificación en segundo plano
                }
            }
        }
    }

    fun login(identifier: String, password: String) {
        val cleanId = identifier.trim()
        if (cleanId.isBlank() || password.isBlank()) {
            _uiState.update { it.copy(errorMessage = "Ingresa tu DNI o correo y contraseña.") }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val prevUser = sessionStore.getSession()?.user
                val lastOwner = sessionStore.getLastOwner()
                val session = repository.login(cleanId, password)
                sessionStore.saveSession(session)

                val changedUser = when {
                    prevUser != null -> prevUser.uid != session.user.uid ||
                        prevUser.restaurantId != session.user.restaurantId ||
                        prevUser.isSuperAdmin != session.user.isSuperAdmin
                    lastOwner != null -> lastOwner.first != session.user.uid ||
                        lastOwner.second != session.user.restaurantId
                    else -> false
                }
                if (changedUser) {
                    cacheStore.clear()
                    outboxStore.clear()
                }
                val remainingOps = outboxStore.getAll()
                val preservedSnapshot = if (changedUser) {
                    OfflineSnapshot()
                } else {
                    outboxStore.applyPendingOpsToSnapshot(cacheStore.loadSnapshot(), remainingOps)
                }

                _uiState.update {
                    it.copy(
                        session = session,
                        isImpersonating = session.user.isImpersonating,
                        activeSection = RolePermissions.defaultSectionFor(
                            user = session.user,
                            isImpersonating = session.user.isImpersonating
                        ),
                        pendingOps = remainingOps,
                        pendingSyncCount = remainingOps.size,
                        tables = preservedSnapshot.tables,
                        products = preservedSnapshot.products,
                        categories = preservedSnapshot.categories,
                        orders = preservedSnapshot.orders,
                        cashShift = preservedSnapshot.cashShift,
                        hasBillingPermission = preservedSnapshot.hasBillingPermission,
                        superAdminOverview = preservedSnapshot.superAdminOverview,
                        superAdminAccounts = preservedSnapshot.superAdminAccounts,
                        superAdminSubscriptions = preservedSnapshot.superAdminSubscriptions,
                        isLoading = false,
                        isOffline = false,
                        errorMessage = null
                    )
                }

                AlertPollScheduler.start(app)
                if (remainingOps.isNotEmpty()) {
                    triggerManualSync()
                } else {
                    refreshAll(silent = false)
                }
            } catch (e: OfflineException) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        isOffline = true,
                        errorMessage = e.message ?: "Sin conexión a internet."
                    )
                }
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = e.message ?: "No se pudo iniciar sesión."
                    )
                }
            }
        }
    }

    fun logout() {
        refreshJob?.cancel()
        syncJob?.cancel()
        AlertPollScheduler.cancel(app)
        sessionStore.clearSession()
        sessionStore.clearLastOwner()
        sessionStore.clearDeviceToken()
        cacheStore.clear()
        outboxStore.clear()
        app.getSharedPreferences("komi_alert_poller_state", Context.MODE_PRIVATE).edit().clear().apply()
        app.getSharedPreferences("komi_offline_reminders", Context.MODE_PRIVATE).edit().clear().apply()

        _uiState.update { prev ->
            UiState(
                isInitialized = true,
                isOffline = !AlertPollScheduler.isNetworkAvailable(app),
                pairedPrinters = prev.pairedPrinters,
                selectedPrinterAddress = prev.selectedPrinterAddress,
                selectedPrinterName = prev.selectedPrinterName
            )
        }
    }

    fun selectSection(section: AppSection) {
        val currentState = _uiState.value
        val currentUser = currentState.session?.user
        if (currentUser != null && !RolePermissions.canAccessSection(currentUser, section, currentState.isImpersonating)) {
            _uiState.update {
                it.copy(snackbarMessage = "No tienes permiso para acceder a esta sección.")
            }
            return
        }
        _uiState.update { it.copy(activeSection = section) }
        val state = _uiState.value
        val user = state.session?.user ?: return
        val isPureSuperAdmin = user.isSuperAdmin && !state.isImpersonating
        val shouldRefresh = if (isPureSuperAdmin) {
            section in setOf(AppSection.SA_OVERVIEW, AppSection.SA_ACCOUNTS, AppSection.SA_SUBSCRIPTIONS)
        } else {
            section in setOf(
                AppSection.TABLES,
                AppSection.KDS,
                AppSection.ORDERS,
                AppSection.CASH,
                AppSection.OWNER_DASHBOARD,
                AppSection.OWNER_PRODUCTS,
                AppSection.OWNER_STOCK
            )
        }
        if (!state.isOffline && shouldRefresh) {
            refreshAll(silent = true)
        }
    }

    fun openTableForOrder(tableNumber: String, existingOrder: OrderRecord? = null) {
        val st = _uiState.value
        val canOpen = RolePermissions.canCreateOrders(st.session?.user, st.isImpersonating) ||
            RolePermissions.canCheckout(st.session?.user, st.isImpersonating) ||
            RolePermissions.canCancelOrder(st.session?.user, st.isImpersonating)
        if (!canOpen) {
            _uiState.update { it.copy(snackbarMessage = "Tu rol no tiene permiso para operar pedidos.") }
            return
        }
        val resolvedType = existingOrder?.orderType?.ifBlank { "mesa" } ?: "mesa"
        _uiState.update {
            it.copy(
                activeSection = AppSection.POS,
                selectedTableNumber = if (resolvedType == "mesa") tableNumber else null,
                editingOrderId = existingOrder?.id,
                orderType = resolvedType,
                cart = emptyList(),
                customerName = existingOrder?.customerName.orEmpty(),
                customerPhone = existingOrder?.customerPhone.orEmpty(),
                orderNotes = existingOrder?.notes.orEmpty(),
                errorMessage = null
            )
        }
    }

    fun startTakeawayOrder() {
        val st = _uiState.value
        if (!RolePermissions.canCreateTakeaway(st.session?.user, st.isImpersonating)) {
            _uiState.update { it.copy(snackbarMessage = "Tu rol no tiene permiso para pedidos Para Llevar.") }
            return
        }
        _uiState.update {
            it.copy(
                activeSection = AppSection.POS,
                selectedTableNumber = null,
                editingOrderId = null,
                orderType = "llevar",
                cart = emptyList(),
                customerName = "",
                customerPhone = "",
                orderNotes = "",
                errorMessage = null
            )
        }
    }

    fun refreshAll(silent: Boolean = false) {
        val session = _uiState.value.session ?: return
        if (refreshJob?.isActive == true) return

        refreshJob = viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = !silent &&
                        it.products.isEmpty() &&
                        it.orders.isEmpty() &&
                        it.superAdminAccounts.isEmpty() &&
                        it.superAdminOverview == null,
                    isRefreshing = true,
                    errorMessage = if (silent) it.errorMessage else null
                )
            }

            try {
                val activeSession = sessionStore.getSession() ?: session
                val isPureSuperAdmin = activeSession.user.isSuperAdmin && !activeSession.user.isImpersonating
                if (!isPureSuperAdmin && outboxStore.count() > 0 && AlertPollScheduler.isNetworkAvailable(app)) {
                    val syncRes = syncManager.syncNow()
                    if (syncRes.sessionExpired) {
                        handleSessionExpiredOnRefresh()
                        return@launch
                    }
                    if (syncRes.subscriptionBlocked) {
                        checkTenantSubscription(force = true, silent = true)
                    } else if (syncRes.cashClosed && !silent) {
                        _uiState.update {
                            it.copy(errorMessage = syncRes.lastError ?: "Caja cerrada: abre un turno antes de sincronizar cobros pendientes.")
                        }
                    }
                }
                if (!silent) {
                    verifySessionAndSyncPermissions(silent = true)
                }

                val fresh = try {
                    repository.fetchSnapshot(activeSession.user)
                } catch (e: SessionExpiredException) {
                    if (sessionStore.getSession() == null) throw e
                    val refreshed = preserveImpersonationIfNeeded(
                        activeSession = activeSession,
                        refreshed = repository.refreshSession()
                    )
                    sessionStore.saveSession(refreshed)
                    _uiState.update {
                        it.copy(
                            session = refreshed,
                            isImpersonating = refreshed.user.isImpersonating
                        )
                    }
                    repository.fetchSnapshot(refreshed.user)
                }

                cacheStore.saveSnapshot(fresh)
                val pending = outboxStore.getAll()
                val effective = outboxStore.applyPendingOpsToSnapshot(fresh, pending)
                val currentSession = sessionStore.getSession() ?: activeSession

                _uiState.update {
                    applyEffectiveSnapshot(it, effective, pending).copy(
                        isLoading = false,
                        isRefreshing = false,
                        isOffline = false,
                        isImpersonating = currentSession.user.isImpersonating,
                        lastSyncAtMs = fresh.savedAtMs
                    )
                }
                if (!isPureSuperAdmin) {
                    refreshTicketSettingsAndCustomers()
                }
            } catch (e: OfflineException) {
                val pending = outboxStore.getAll()
                val effective = outboxStore.applyPendingOpsToSnapshot(cacheStore.loadSnapshot(), pending)
                _uiState.update {
                    applyEffectiveSnapshot(it, effective, pending).copy(
                        isLoading = false,
                        isRefreshing = false,
                        isOffline = true,
                        snackbarMessage = if (!silent) "Sin conexión. Mostrando datos guardados." else it.snackbarMessage
                    )
                }
            } catch (_: SessionExpiredException) {
                handleSessionExpiredOnRefresh()
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        isRefreshing = false,
                        errorMessage = if (!silent) (e.message ?: "Error actualizando datos.") else it.errorMessage
                    )
                }
            }
        }
    }

    private fun handleSessionExpiredOnRefresh() {
        refreshJob?.cancel()
        syncJob?.cancel()
        AlertPollScheduler.cancel(app)
        sessionStore.clearSession()
        sessionStore.clearDeviceToken()
        // Preserva cacheStore, outboxStore y lastOwner para sincronizar pendientes al reingresar.
        val pendingCount = outboxStore.count()
        val msg = if (pendingCount > 0) {
            "Tu sesión expiró. Inicia sesión nuevamente para sincronizar $pendingCount operación(es) pendiente(s)."
        } else {
            "Tu sesión expiró. Inicia sesión nuevamente."
        }
        _uiState.update { prev ->
            UiState(
                isInitialized = true,
                isOffline = !AlertPollScheduler.isNetworkAvailable(app),
                pendingSyncCount = pendingCount,
                pendingOps = outboxStore.getAll(),
                pairedPrinters = prev.pairedPrinters,
                selectedPrinterAddress = prev.selectedPrinterAddress,
                selectedPrinterName = prev.selectedPrinterName,
                errorMessage = msg
            )
        }
    }

    fun triggerManualSync() {
        if (_uiState.value.session == null) return
        if (!AlertPollScheduler.isNetworkAvailable(app)) {
            _uiState.update {
                it.copy(
                    isOffline = true,
                    snackbarMessage = "Sin conexión. Los pendientes se enviarán al volver la red."
                )
            }
            return
        }
        if (syncJob?.isActive == true) return

        syncJob = viewModelScope.launch {
            _uiState.update { it.copy(isSyncing = true) }
            val result = syncManager.syncNow()
            val remaining = outboxStore.getAll()
            val overlaid = outboxStore.applyPendingOpsToSnapshot(cacheStore.loadSnapshot(), remaining)

            if (result.sessionExpired) {
                _uiState.update { it.copy(isSyncing = false) }
                handleSessionExpiredOnRefresh()
                return@launch
            }

            _uiState.update {
                applyEffectiveSnapshot(it, overlaid, remaining).copy(
                    isSyncing = false,
                    isOffline = result.stoppedOffline,
                    snackbarMessage = when {
                        result.syncedCount > 0 -> "${result.syncedCount} operación(es) sincronizada(s)."
                        remaining.isEmpty() -> "Todo está al día."
                        else -> it.snackbarMessage
                    },
                    errorMessage = if (!result.stoppedOffline && result.failedCount > 0 && result.lastError != null) {
                        result.lastError
                    } else {
                        it.errorMessage
                    }
                )
            }

            if (result.subscriptionBlocked) {
                checkTenantSubscription(force = true)
            } else if (result.cashClosed) {
                _uiState.update {
                    it.copy(errorMessage = result.lastError ?: "Caja cerrada: abre un turno antes de sincronizar cobros pendientes.")
                }
            } else if (!result.stoppedOffline) {
                refreshAll(silent = true)
            }
        }
    }

    fun setProductSearch(query: String) {
        _uiState.update { it.copy(productSearchQuery = query) }
    }

    fun selectCategory(category: String) {
        _uiState.update { it.copy(selectedCategory = category) }
    }

    fun setOrderType(type: String) {
        val cleanType = type.lowercase(Locale.US).trim()
        _uiState.update { state ->
            val isMesa = cleanType == "mesa"
            val isLlevar = cleanType == "llevar"
            state.copy(
                orderType = cleanType,
                selectedTableNumber = if (isMesa) state.selectedTableNumber else null,
                cart = state.cart.map { item -> item.copy(takeaway = isLlevar && item.product.chargesTaper) }
            )
        }
    }

    fun setCustomerName(name: String) {
        _uiState.update { it.copy(customerName = name) }
    }

    fun setCustomerPhone(phone: String) {
        _uiState.update { it.copy(customerPhone = phone) }
    }

    fun setOrderNotes(notes: String) {
        _uiState.update { it.copy(orderNotes = notes) }
    }

    fun addToCart(product: ProductItem) {
        val state = _uiState.value
        val existingIdx = state.cart.indexOfFirst { it.product.id == product.id }
        val stockLimit = product.stock

        if (product.trackStock && stockLimit != null) {
            val nextQty = if (existingIdx >= 0) state.cart[existingIdx].quantity + 1 else 1
            if (stockLimit <= 0.0) {
                _uiState.update { it.copy(snackbarMessage = "\"${product.title}\" no tiene stock disponible.") }
                return
            }
            if (nextQty.toDouble() > stockLimit) {
                _uiState.update { it.copy(snackbarMessage = "Stock máximo: ${stockLimit.toInt()} unidad(es).") }
                return
            }
        }

        val updatedCart = if (existingIdx >= 0) {
            state.cart.mapIndexed { idx, item ->
                if (idx == existingIdx) item.copy(quantity = item.quantity + 1) else item
            }
        } else {
            state.cart + CartItem(
                product = product,
                quantity = 1,
                takeaway = state.orderType == "llevar" && product.chargesTaper
            )
        }
        _uiState.update { it.copy(cart = updatedCart) }
    }

    fun updateCartQuantity(productId: String, delta: Int) {
        val state = _uiState.value
        val item = state.cart.firstOrNull { it.product.id == productId } ?: return
        val newQty = item.quantity + delta

        if (delta > 0 && item.product.trackStock && item.product.stock != null) {
            if (newQty.toDouble() > item.product.stock) {
                _uiState.update {
                    it.copy(snackbarMessage = "Stock máximo: ${item.product.stock.toInt()} unidad(es).")
                }
                return
            }
        }

        val updated = if (newQty <= 0) {
            state.cart.filterNot { it.product.id == productId }
        } else {
            state.cart.map { if (it.product.id == productId) it.copy(quantity = newQty) else it }
        }
        _uiState.update { it.copy(cart = updated) }
    }

    fun removeFromCart(productId: String) {
        _uiState.update { state ->
            state.copy(cart = state.cart.filterNot { it.product.id == productId })
        }
    }

    fun clearCart() {
        _uiState.update {
            it.copy(
                cart = emptyList(),
                editingOrderId = null,
                customerName = "",
                customerPhone = "",
                orderNotes = ""
            )
        }
    }

    fun submitOrderToKitchen() {
        val state = _uiState.value
        val user = state.session?.user ?: return
        if (!RolePermissions.canCreateOrders(user, state.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para enviar pedidos.") }
            return
        }
        if (state.cart.isEmpty()) {
            _uiState.update { it.copy(snackbarMessage = "Agrega al menos un producto al pedido.") }
            return
        }

        val newLineItems = cartToLineItems(state.cart)
        val cartSubtotal = state.cart.sumOf { it.product.price * it.quantity }
        val editingId = state.editingOrderId
        val existing = editingId?.takeIf { it.isNotBlank() }?.let { id ->
            state.orders.firstOrNull { it.id == id }
        }
        val cartTaper = if (existing != null && state.orderType == "mesa") {
            0.0
        } else {
            computeCartTaperCharge(state.cart, state.orderType)
        }
        val onlineNow = AlertPollScheduler.isNetworkAvailable(app)

        if (!editingId.isNullOrBlank()) {
            val mergedItems = (existing?.items.orEmpty()) + newLineItems
            val mergedSubtotal = (existing?.subtotal ?: 0.0) + cartSubtotal
            val mergedTaper = (existing?.takeawayCharge ?: 0.0) + cartTaper
            val mergedTotal = mergedSubtotal + mergedTaper
            val hasNewKitchenItems = newLineItems.any { !it.skipKitchen }
            val nextStatus = if (hasNewKitchenItems) "pending" else (existing?.status ?: "served")

            val payload = JSONObject().apply {
                put("items", lineItemsToJsonArray(mergedItems))
                put("subtotal", mergedSubtotal)
                put("takeaway_charge", mergedTaper)
                put("total", mergedTotal)
                put("status", nextStatus)
                if (state.customerName.isNotBlank()) put("customer_name", state.customerName.trim())
                if (state.customerPhone.isNotBlank()) put("customer_phone", state.customerPhone.trim())
                if (state.orderNotes.isNotBlank()) put("notes", state.orderNotes.trim())
            }

            queueOfflineOp(
                type = PendingOpType.UPDATE_ORDER_ITEMS,
                targetOrderId = editingId,
                tempId = existing?.tempId,
                payloadJson = payload.toString(),
                snackbarMsg = if (onlineNow) {
                    "Comanda actualizada y enviada a cocina."
                } else {
                    "Comanda actualizada en cola offline."
                }
            )
        } else {
            val tempId = outboxStore.nextTempId()
            val total = cartSubtotal + cartTaper
            val needsKitchen = newLineItems.any { !it.skipKitchen }
            val initialStatus = if (needsKitchen) "confirmed" else "served"

            val payload = buildCreateOrderJson(
                tempId = tempId,
                state = state,
                user = user,
                items = newLineItems,
                subtotal = cartSubtotal,
                takeawayCharge = cartTaper,
                total = total,
                status = initialStatus,
                paymentStatus = "pending",
                paymentMethod = "efectivo",
                docType = "NTV",
                customerName = state.customerName.trim(),
                customerDoc = "",
                customerDocType = ""
            )

            queueOfflineOp(
                type = PendingOpType.CREATE_ORDER,
                targetOrderId = tempId.toString(),
                tempId = tempId,
                payloadJson = payload.toString(),
                snackbarMsg = if (onlineNow) {
                    "Comanda enviada a cocina."
                } else {
                    "Comanda guardada offline (se sincronizará al volver la red)."
                }
            )
        }

        val desiredNext = if (state.orderType == "mesa") AppSection.TABLES else AppSection.ORDERS
        val nextSection = if (RolePermissions.canAccessSection(user, desiredNext, state.isImpersonating)) {
            desiredNext
        } else {
            RolePermissions.defaultSectionFor(user, state.isImpersonating)
        }
        _uiState.update {
            it.copy(
                cart = emptyList(),
                editingOrderId = null,
                selectedTableNumber = null,
                customerName = "",
                customerPhone = "",
                orderNotes = "",
                activeSection = nextSection
            )
        }
    }

    fun lookupDniRuc(
        type: String,
        number: String,
        onResult: (name: String?, address: String?, error: String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val res = repository.lookupDniRuc(type, number)
                onResult(res.name.takeIf { it.isNotBlank() }, res.address.takeIf { it.isNotBlank() }, null)
            } catch (e: Exception) {
                onResult(null, null, e.message ?: "No se pudo consultar el documento.")
            }
        }
    }

    fun checkoutOrder(
        orderId: String? = null,
        paymentMethod: String,
        cashReceived: Double = 0.0,
        docType: String = "NTV",
        customerDocType: String = "ninguno",
        customerDocNumber: String = "",
        customerDenominacion: String = "",
        customerAddress: String = "",
        referenceCode: String = "",
        mixedBreakdownSummary: String = "",
        onSuccess: (OrderRecord) -> Unit = {}
    ) {
        val state = _uiState.value
        val user = state.session?.user ?: return
        if (!RolePermissions.canCheckout(user, state.isImpersonating)) {
            _uiState.update {
                it.copy(isLoading = false, errorMessage = "Tu rol no tiene permiso para cobrar pedidos.")
            }
            return
        }
        if (!state.cashShift.isOpen) {
            _uiState.update {
                it.copy(
                    isLoading = false,
                    errorMessage = "Caja cerrada: abre un turno en el módulo de Caja antes de procesar cobros."
                )
            }
            return
        }

        val normalizedDoc = docType.trim().uppercase(Locale.US).let {
            if (it.isBlank() || it == "NOTA DE VENTA") "NTV" else it
        }
        val cleanPayment = paymentMethod.trim().lowercase(Locale.US).ifBlank { "efectivo" }
        val cleanDocNum = customerDocNumber.trim()
        val cleanAddress = customerAddress.trim()

        val existingOrder = if (!orderId.isNullOrBlank()) {
            state.orders.firstOrNull { it.id == orderId }
        } else {
            null
        }
        if (!orderId.isNullOrBlank() && existingOrder == null) {
            _uiState.update { it.copy(isLoading = false, errorMessage = "No se encontró el pedido a cobrar.") }
            return
        }

        val includeCartWithExisting = existingOrder != null &&
            existingOrder.id == state.editingOrderId &&
            state.cart.isNotEmpty()
        val cartLineItems = cartToLineItems(state.cart)
        val cartSubtotal = state.cart.sumOf { it.product.price * it.quantity }
        val cartTaper = computeCartTaperCharge(state.cart, state.orderType)

        val finalItems: List<OrderLineItem>
        val finalSubtotal: Double
        val finalTaper: Double
        val finalTotal: Double
        val finalOrderType: String
        val finalTableNumber: String?

        if (existingOrder != null) {
            finalItems = if (includeCartWithExisting) {
                existingOrder.items + cartLineItems
            } else {
                existingOrder.items
            }
            finalSubtotal = if (includeCartWithExisting) {
                existingOrder.subtotal + cartSubtotal
            } else {
                existingOrder.subtotal
            }
            finalTaper = if (includeCartWithExisting) {
                existingOrder.takeawayCharge + cartTaper
            } else {
                existingOrder.takeawayCharge
            }
            finalTotal = if (includeCartWithExisting) {
                existingOrder.total + cartSubtotal + cartTaper
            } else {
                existingOrder.total
            }
            finalOrderType = existingOrder.orderType
            finalTableNumber = existingOrder.tableNumber
        } else {
            if (state.cart.isEmpty()) {
                _uiState.update { it.copy(isLoading = false, errorMessage = "El carrito está vacío.") }
                return
            }
            finalItems = cartLineItems
            finalSubtotal = cartSubtotal
            finalTaper = cartTaper
            finalTotal = cartSubtotal + cartTaper
            finalOrderType = state.orderType
            finalTableNumber = if (finalOrderType == "mesa") state.selectedTableNumber else null
        }

        if (cleanPayment == "efectivo" && cashReceived > 0.0 && cashReceived + 0.001 < finalTotal) {
            _uiState.update {
                it.copy(isLoading = false, errorMessage = "El efectivo recibido es menor al total.")
            }
            return
        }

        val finalCustomerName = customerDenominacion.trim().ifBlank {
            existingOrder?.customerName?.ifBlank { null }
                ?: state.customerName.trim().ifBlank { "Cliente General" }
        }

        val isFiscalDoc = normalizedDoc == "BOLETA" || normalizedDoc == "FACTURA"
        if (isFiscalDoc && !state.hasBillingPermission) {
            _uiState.update {
                it.copy(isLoading = false, errorMessage = "La facturación electrónica SUNAT no está habilitada para este negocio.")
            }
            return
        }
        if (normalizedDoc == "FACTURA") {
            val digits = cleanDocNum.filter { it.isDigit() }
            if (digits.length != 11) {
                _uiState.update {
                    it.copy(isLoading = false, errorMessage = "Para Factura es obligatorio un RUC válido de 11 dígitos.")
                }
                return
            }
            if (finalCustomerName.length < 3 || finalCustomerName.equals("Cliente General", ignoreCase = true)) {
                _uiState.update {
                    it.copy(isLoading = false, errorMessage = "La Razón Social es obligatoria para emitir Factura.")
                }
                return
            }
        } else if (normalizedDoc == "BOLETA") {
            val digits = cleanDocNum.filter { it.isDigit() }
            if (cleanDocNum.isNotBlank() && digits.length != 8) {
                _uiState.update {
                    it.copy(isLoading = false, errorMessage = "El DNI para Boleta debe tener 8 dígitos.")
                }
                return
            }
            if (finalTotal > 700.0 && digits.length != 8) {
                _uiState.update {
                    it.copy(isLoading = false, errorMessage = "Boletas mayores a S/ 700 requieren DNI de 8 dígitos.")
                }
                return
            }
        }

        val paymentNoteParts = buildList {
            val baseNote = if (existingOrder != null) existingOrder.notes.trim() else state.orderNotes.trim()
            if (baseNote.isNotBlank()) add(baseNote)
            if (mixedBreakdownSummary.isNotBlank()) add(mixedBreakdownSummary.trim())
            if (referenceCode.isNotBlank()) add("Op: ${referenceCode.trim()}")
        }
        val combinedNotes = paymentNoteParts.joinToString(" | ")

        val onlineNow = AlertPollScheduler.isNetworkAvailable(app)
        if (isFiscalDoc && (!onlineNow || state.isOffline)) {
            _uiState.update {
                it.copy(
                    isLoading = false,
                    errorMessage = "Se requiere conexión a internet para emitir $normalizedDoc electrónica en SUNAT."
                )
            }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }

            var issuedInvoiceInfo: IssuedInvoiceInfo? = null
            if (isFiscalDoc) {
                try {
                    val invoicePayload = buildInvoiceJson(
                        docType = normalizedDoc,
                        items = finalItems,
                        taperCharge = finalTaper,
                        customerDocType = customerDocType,
                        customerDocNumber = cleanDocNum,
                        customerName = finalCustomerName,
                        customerAddress = cleanAddress,
                        paymentMethod = cleanPayment,
                        orderTitle = if (!finalTableNumber.isNullOrBlank()) "Mesa $finalTableNumber" else "Pedido"
                    )
                    val invJson = repository.issueInvoice(user.storeSlug, user.restaurantId, invoicePayload.toString())
                    issuedInvoiceInfo = ModelJson.issuedInvoiceFromJson(invJson)
                } catch (e: OfflineException) {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            isOffline = true,
                            errorMessage = e.message ?: "Sin conexión para emitir comprobante SUNAT."
                        )
                    }
                    return@launch
                } catch (_: SessionExpiredException) {
                    _uiState.update { it.copy(isLoading = false) }
                    handleSessionExpiredOnRefresh()
                    return@launch
                } catch (e: Exception) {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            errorMessage = e.message ?: "Error al emitir $normalizedDoc en SUNAT."
                        )
                    }
                    return@launch
                }
            }

            val nowIso = formatUtcIsoNow()
            val shouldArchive = finalOrderType == "mesa"
            val resultingOrder: OrderRecord

            if (existingOrder != null) {
                if (includeCartWithExisting) {
                    val itemsPayload = JSONObject().apply {
                        put("items", lineItemsToJsonArray(finalItems))
                        put("subtotal", finalSubtotal)
                        put("takeaway_charge", finalTaper)
                        put("total", finalTotal)
                        put("status", "served")
                    }
                    queueOfflineOp(
                        type = PendingOpType.UPDATE_ORDER_ITEMS,
                        targetOrderId = existingOrder.id,
                        tempId = existingOrder.tempId,
                        payloadJson = itemsPayload.toString(),
                        snackbarMsg = "Productos agregados al cobro."
                    )
                }

                val payPayload = JSONObject().apply {
                    put("payment_method", cleanPayment)
                    put("payment_status", "paid")
                    put("status", "served")
                    put("archived", shouldArchive)
                    put("doc_type", normalizedDoc)
                    put("customer_name", finalCustomerName)
                    put("customer_doc", cleanDocNum)
                    put("customer_doc_type", customerDocType)
                    put("cash_received", cashReceived)
                    if (combinedNotes.isNotBlank()) put("notes", combinedNotes)
                }

                queueOfflineOp(
                    type = PendingOpType.PAY_ORDER,
                    targetOrderId = existingOrder.id,
                    tempId = existingOrder.tempId,
                    payloadJson = payPayload.toString(),
                    snackbarMsg = if (onlineNow) {
                        "Cobro registrado ($normalizedDoc)."
                    } else {
                        "Cobro guardado en cola offline."
                    }
                )

                resultingOrder = existingOrder.copy(
                    items = finalItems,
                    subtotal = finalSubtotal,
                    takeawayCharge = finalTaper,
                    total = finalTotal,
                    status = "served",
                    paymentStatus = "paid",
                    paymentMethod = cleanPayment,
                    archived = shouldArchive,
                    customerName = finalCustomerName,
                    customerDoc = cleanDocNum,
                    customerDocType = customerDocType,
                    docType = normalizedDoc,
                    notes = combinedNotes.ifBlank { existingOrder.notes },
                    updatedAt = nowIso,
                    isPendingSync = !onlineNow,
                    issuedInvoice = issuedInvoiceInfo
                )

                if (includeCartWithExisting) {
                    _uiState.update {
                        it.copy(
                            cart = emptyList(),
                            editingOrderId = null,
                            selectedTableNumber = null,
                            customerName = "",
                            customerPhone = "",
                            orderNotes = ""
                        )
                    }
                }
            } else {
                val tempId = outboxStore.nextTempId()
                val createPayload = buildCreateOrderJson(
                    tempId = tempId,
                    state = state,
                    user = user,
                    items = finalItems,
                    subtotal = finalSubtotal,
                    takeawayCharge = finalTaper,
                    total = finalTotal,
                    status = "served",
                    paymentStatus = "paid",
                    paymentMethod = cleanPayment,
                    docType = normalizedDoc,
                    customerName = finalCustomerName,
                    customerDoc = cleanDocNum,
                    customerDocType = customerDocType,
                    archived = shouldArchive
                )

                if (combinedNotes.isNotBlank()) {
                    createPayload.put("notes", combinedNotes)
                }

                queueOfflineOp(
                    type = PendingOpType.CREATE_ORDER,
                    targetOrderId = tempId.toString(),
                    tempId = tempId,
                    payloadJson = createPayload.toString(),
                    snackbarMsg = if (onlineNow) {
                        "Venta cobrada ($normalizedDoc)."
                    } else {
                        "Venta guardada en cola offline."
                    }
                )

                resultingOrder = OrderRecord(
                    id = tempId.toString(),
                    tempId = tempId,
                    waiterId = user.uid,
                    waiterName = user.name.ifBlank { "Personal" },
                    tableNumber = finalTableNumber,
                    orderType = finalOrderType,
                    items = finalItems,
                    subtotal = finalSubtotal,
                    takeawayCharge = finalTaper,
                    total = finalTotal,
                    status = "served",
                    paymentStatus = "paid",
                    paymentMethod = cleanPayment,
                    archived = shouldArchive,
                    customerName = finalCustomerName,
                    customerPhone = state.customerPhone.trim(),
                    customerDoc = cleanDocNum,
                    customerDocType = customerDocType,
                    docType = normalizedDoc,
                    notes = combinedNotes,
                    createdAt = nowIso,
                    updatedAt = nowIso,
                    isPendingSync = !onlineNow,
                    issuedInvoice = issuedInvoiceInfo
                )

                _uiState.update {
                    it.copy(
                        cart = emptyList(),
                        editingOrderId = null,
                        selectedTableNumber = null,
                        customerName = "",
                        customerPhone = "",
                        orderNotes = ""
                    )
                }
            }

            _uiState.update { it.copy(isLoading = false) }
            onSuccess(resultingOrder)
        }
    }

    fun updateOrderStatus(orderId: String, newStatus: String) {
        val state = _uiState.value
        val cleanStatus = newStatus.trim().lowercase(Locale.US)
        if (cleanStatus == "cancelled") {
            if (!RolePermissions.canCancelOrder(state.session?.user, state.isImpersonating)) {
                _uiState.update { it.copy(snackbarMessage = "Tu rol no tiene permiso para anular pedidos.") }
                return
            }
        } else if (!RolePermissions.canUpdateKds(state.session?.user, state.isImpersonating)) {
            _uiState.update { it.copy(snackbarMessage = "Tu rol no tiene permiso para actualizar cocina.") }
            return
        }
        val existing = state.orders.firstOrNull { it.id == orderId }
        val shouldArchive = cleanStatus == "cancelled" || cleanStatus == "completed"

        val payload = JSONObject().apply {
            put("status", cleanStatus)
            put("archived", shouldArchive)
        }
        val msg = when (cleanStatus) {
            "preparing" -> "Pedido en preparación."
            "served" -> "Pedido marcado como listo."
            "completed" -> "Pedido entregado."
            "cancelled" -> "Pedido anulado."
            else -> "Estado actualizado."
        }
        queueOfflineOp(
            type = PendingOpType.UPDATE_ORDER_STATUS,
            targetOrderId = orderId,
            tempId = existing?.tempId,
            payloadJson = payload.toString(),
            snackbarMsg = msg
        )
    }

    fun archiveDeliveredOrder(orderId: String) {
        val state = _uiState.value
        val user = state.session?.user ?: return
        val allowed = RolePermissions.canUpdateKds(user, state.isImpersonating) ||
            RolePermissions.canCheckout(user, state.isImpersonating) ||
            RolePermissions.canCreateOrders(user, state.isImpersonating)
        if (!allowed) return
        val existing = state.orders.firstOrNull { it.id == orderId }
        val payload = JSONObject().apply {
            put("status", "completed")
            put("archived", true)
        }
        queueOfflineOp(
            type = PendingOpType.UPDATE_ORDER_STATUS,
            targetOrderId = orderId,
            tempId = existing?.tempId,
            payloadJson = payload.toString(),
            snackbarMsg = "Pedido entregado y archivado."
        )
    }

    fun toggleOrderItemReady(orderId: String, itemIndex: Int) {
        val state = _uiState.value
        if (!RolePermissions.canUpdateKds(state.session?.user, state.isImpersonating)) return
        val existing = state.orders.firstOrNull { it.id == orderId } ?: return
        if (!existing.status.equals("preparing", ignoreCase = true)) {
            _uiState.update { it.copy(snackbarMessage = "Inicia cocina en la comanda antes de marcar platos.") }
            return
        }
        if (itemIndex !in existing.items.indices) return
        if (existing.items[itemIndex].skipKitchen) return

        val updatedItems = existing.items.mapIndexed { idx, item ->
            if (idx == itemIndex) item.copy(ready = !item.ready) else item
        }
        val payload = JSONObject().apply {
            put("items", lineItemsToJsonArray(updatedItems))
            put("subtotal", existing.subtotal)
            put("takeaway_charge", existing.takeawayCharge)
            put("total", existing.total)
            put("status", existing.status)
        }

        val nowReady = updatedItems[itemIndex].ready
        queueOfflineOp(
            type = PendingOpType.UPDATE_ORDER_ITEMS,
            targetOrderId = orderId,
            tempId = existing.tempId,
            payloadJson = payload.toString(),
            snackbarMsg = if (nowReady) "Plato marcado listo." else "Plato vuelto a pendiente."
        )
    }

    fun cancelOrder(orderId: String) {
        val state = _uiState.value
        if (!RolePermissions.canCancelOrder(state.session?.user, state.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para cancelar pedidos.") }
            return
        }
        val existing = state.orders.firstOrNull { it.id == orderId }
        val payload = JSONObject().apply {
            put("status", "cancelled")
            put("archived", true)
        }
        queueOfflineOp(
            type = PendingOpType.CANCEL_ORDER,
            targetOrderId = orderId,
            tempId = existing?.tempId,
            payloadJson = payload.toString(),
            snackbarMsg = "Comanda anulada y stock restaurado."
        )
    }

    fun openCashShift(initialCash: Double, initialYape: Double) {
        val state = _uiState.value
        val user = state.session?.user ?: return
        if (!RolePermissions.canManageCash(user, state.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para abrir turno de caja.") }
            return
        }
        val payload = JSONObject().apply {
            put("action", "open_shift")
            put("initial_amount", initialCash.coerceAtLeast(0.0))
            put("initial_yape_amount", initialYape.coerceAtLeast(0.0))
            put("cashier_name", user.name.ifBlank { "Cajero" })
            put("cashier_id", user.uid)
        }
        queueOfflineOp(
            type = PendingOpType.OPEN_CASH_SHIFT,
            payloadJson = payload.toString(),
            snackbarMsg = "Turno de caja abierto."
        )
    }

    fun closeCashShift(countedCash: Double, countedYape: Double, notes: String) {
        val state = _uiState.value
        if (!RolePermissions.canManageCash(state.session?.user, state.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para cerrar turno de caja.") }
            return
        }
        val payload = JSONObject().apply {
            put("action", "close_shift")
            put("counted_cash", countedCash.coerceAtLeast(0.0))
            put("counted_yape", countedYape.coerceAtLeast(0.0))
            put("notes", notes.trim())
        }
        queueOfflineOp(
            type = PendingOpType.CLOSE_CASH_SHIFT,
            payloadJson = payload.toString(),
            snackbarMsg = "Turno de caja cerrado."
        )
    }

    fun addCashMovement(type: String, amount: Double, reason: String) {
        val state = _uiState.value
        val user = state.session?.user ?: return
        if (!RolePermissions.canRegisterCashExpense(user, state.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para registrar movimientos de caja.") }
            return
        }
        if (amount <= 0.0 || reason.trim().isEmpty()) {
            _uiState.update {
                it.copy(errorMessage = "Ingresa un monto mayor a 0 y una descripción.")
            }
            return
        }
        val payload = JSONObject().apply {
            put("action", "add_movement")
            put("type", type.trim().lowercase(Locale.US))
            put("amount", amount)
            put("reason", reason.trim())
            put("responsible", user.name.ifBlank { "Cajero" })
        }
        queueOfflineOp(
            type = PendingOpType.ADD_CASH_MOVEMENT,
            payloadJson = payload.toString(),
            snackbarMsg = "Movimiento registrado."
        )
    }

    fun toggleProductAvailability(product: ProductItem) {
        val st = _uiState.value
        if (!RolePermissions.canToggleStock(st.session?.user, st.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para modificar disponibilidad.") }
            return
        }
        val nextActive = !product.isActive
        val payload = JSONObject().apply {
            put("id", product.id)
            put("is_active", nextActive)
        }
        queueOfflineOp(
            type = PendingOpType.UPDATE_PRODUCT,
            targetOrderId = product.id,
            payloadJson = payload.toString(),
            snackbarMsg = if (nextActive) {
                "\"${product.title}\" activado."
            } else {
                "\"${product.title}\" pausado."
            }
        )
    }

    fun updateProductDetails(
        product: ProductItem,
        newPrice: Double,
        newStock: Double?,
        trackStock: Boolean
    ) {
        val st = _uiState.value
        if (!RolePermissions.canManageCatalog(st.session?.user, st.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para editar precios o inventario.") }
            return
        }
        if (newPrice < 0.0) {
            _uiState.update { it.copy(errorMessage = "El precio no puede ser negativo.") }
            return
        }
        val payload = JSONObject().apply {
            put("id", product.id)
            put("price", newPrice)
            put("track_stock", trackStock)
            if (trackStock) {
                put("stock", (newStock ?: 0.0).coerceAtLeast(0.0))
            } else {
                put("stock", JSONObject.NULL)
            }
        }
        val onlineNow = AlertPollScheduler.isNetworkAvailable(app)
        queueOfflineOp(
            type = PendingOpType.UPDATE_PRODUCT,
            targetOrderId = product.id,
            payloadJson = payload.toString(),
            snackbarMsg = if (onlineNow) {
                "\"${product.title}\" actualizado."
            } else {
                "Cambio en \"${product.title}\" guardado offline."
            }
        )
    }

    fun createProduct(
        title: String,
        price: Double,
        categoryId: String?,
        trackStock: Boolean,
        initialStock: Double?,
        description: String = ""
    ) {
        val st = _uiState.value
        if (!RolePermissions.canManageCatalog(st.session?.user, st.isImpersonating)) {
            _uiState.update { it.copy(errorMessage = "Tu rol no tiene permiso para crear productos.") }
            return
        }
        val maxLimit = st.maxProducts
        if (st.productsLimitType.equals("hard", ignoreCase = true) && maxLimit != null && st.products.size >= maxLimit) {
            _uiState.update {
                it.copy(errorMessage = "Alcanzaste el límite de tu plan ($maxLimit productos). Actualiza tu plan para crear más.")
            }
            return
        }
        val cleanTitle = title.trim()
        if (cleanTitle.isBlank()) {
            _uiState.update { it.copy(errorMessage = "El nombre del producto es obligatorio.") }
            return
        }
        if (price < 0.0) {
            _uiState.update { it.copy(errorMessage = "El precio no puede ser negativo.") }
            return
        }
        val restId = _uiState.value.session?.user?.restaurantId.orEmpty()
        val opId = UUID.randomUUID().toString()
        val cleanCategoryId = categoryId?.trim()?.takeIf { it.isNotEmpty() }
        val payload = JSONObject().apply {
            put("title", cleanTitle)
            put("price", price)
            if (cleanCategoryId != null) {
                put("category_id", cleanCategoryId)
            } else {
                put("category_id", JSONObject.NULL)
            }
            put("track_stock", trackStock)
            if (trackStock) {
                put("stock", (initialStock ?: 0.0).coerceAtLeast(0.0))
            } else {
                put("stock", JSONObject.NULL)
            }
            put("description", description.trim())
            put("restaurant_id", restId)
            put("is_active", true)
        }
        val onlineNow = AlertPollScheduler.isNetworkAvailable(app)
        queueOfflineOp(
            opId = opId,
            type = PendingOpType.CREATE_PRODUCT,
            targetOrderId = opId,
            payloadJson = payload.toString(),
            snackbarMsg = if (onlineNow) {
                "Producto \"$cleanTitle\" creado."
            } else {
                "Producto guardado en cola offline."
            }
        )
    }

    fun enterRestaurantAsOwner(account: SuperAdminAccountItem) {
        if (_uiState.value.session?.user?.isSuperAdmin != true) return
        switchTenantScope(
            restaurantId = account.id,
            storeSlug = account.slug,
            restaurantName = account.name,
            isImpersonating = true,
            targetSection = AppSection.OWNER_DASHBOARD
        )
    }

    fun exitImpersonationToSuperAdmin() {
        if (_uiState.value.session?.user?.isSuperAdmin != true) return
        switchTenantScope(
            restaurantId = "",
            storeSlug = "",
            restaurantName = "",
            isImpersonating = false,
            targetSection = AppSection.SA_OVERVIEW
        )
    }

    private fun switchTenantScope(
        restaurantId: String,
        storeSlug: String,
        restaurantName: String,
        isImpersonating: Boolean,
        targetSection: AppSection
    ) {
        val currentSession = _uiState.value.session ?: sessionStore.getSession() ?: return
        refreshJob?.cancel()
        val updatedUser = currentSession.user.copy(
            restaurantId = restaurantId,
            storeSlug = storeSlug,
            restaurantName = restaurantName,
            isImpersonating = isImpersonating
        )
        val updatedSession = currentSession.copy(user = updatedUser)
        sessionStore.saveSession(updatedSession)

        _uiState.update {
            it.copy(
                session = updatedSession,
                isImpersonating = isImpersonating,
                activeSection = targetSection,
                tables = emptyList(),
                products = emptyList(),
                categories = emptyList(),
                orders = emptyList(),
                cashShift = CashShiftSnapshot(),
                hasBillingPermission = false,
                cart = emptyList(),
                editingOrderId = null,
                selectedTableNumber = null,
                customerName = "",
                customerPhone = "",
                orderNotes = "",
                selectedCategory = "Todos",
                productSearchQuery = "",
                errorMessage = null
            )
        }
        refreshAll(silent = false)
    }

    fun clearRequiresNewDeadline() {
        _uiState.update { it.copy(requiresNewDeadlineSubId = null) }
    }

    fun checkTenantSubscription(force: Boolean = true, silent: Boolean = false) {
        val activeSession = _uiState.value.session ?: sessionStore.getSession() ?: return
        if (activeSession.user.isSuperAdmin) {
            _uiState.update { it.copy(isSubscriptionBlocked = false) }
            return
        }
        if (!AlertPollScheduler.isNetworkAvailable(app)) {
            if (!silent) {
                _uiState.update {
                    it.copy(
                        isOffline = true,
                        snackbarMessage = "Sin conexión para verificar el estado de la suscripción."
                    )
                }
            }
            return
        }

        viewModelScope.launch {
            if (!silent) _uiState.update { it.copy(isRefreshing = true) }
            try {
                val status = try {
                    repository.fetchTenantSubscriptionStatus(
                        slug = activeSession.user.storeSlug,
                        restaurantId = activeSession.user.restaurantId,
                        bypassCache = force
                    )
                } catch (e: SessionExpiredException) {
                    if (sessionStore.getSession() == null) throw e
                    val refreshed = preserveImpersonationIfNeeded(activeSession, repository.refreshSession())
                    sessionStore.saveSession(refreshed)
                    _uiState.update { it.copy(session = refreshed) }
                    repository.fetchTenantSubscriptionStatus(
                        slug = refreshed.user.storeSlug,
                        restaurantId = refreshed.user.restaurantId,
                        bypassCache = force
                    )
                }

                val wasBlocked = _uiState.value.isSubscriptionBlocked
                val existingSnapshot = cacheStore.loadSnapshot()
                cacheStore.saveSnapshot(existingSnapshot.copy(subscriptionStatus = status))

                _uiState.update {
                    it.copy(
                        isRefreshing = false,
                        isOffline = false,
                        subscriptionStatus = status,
                        isSubscriptionBlocked = status.isBlocked,
                        snackbarMessage = if (wasBlocked && !status.isBlocked) {
                            "Suscripción activa. Acceso restablecido."
                        } else {
                            it.snackbarMessage
                        }
                    )
                }
                if (wasBlocked && !status.isBlocked) {
                    refreshAll(silent = true)
                }
            } catch (_: OfflineException) {
                if (!silent) _uiState.update { it.copy(isRefreshing = false, isOffline = true) }
            } catch (_: SessionExpiredException) {
                if (!silent) _uiState.update { it.copy(isRefreshing = false) }
                handleSessionExpiredOnRefresh()
            } catch (e: Exception) {
                if (!silent) {
                    _uiState.update {
                        it.copy(
                            isRefreshing = false,
                            snackbarMessage = e.message ?: "No se pudo verificar la suscripción."
                        )
                    }
                }
            }
        }
    }

    fun submitRenewalRequest(
        method: String,
        reference: String,
        billingCycle: String,
        notes: String = ""
    ) {
        val cleanRef = reference.trim()
        if (cleanRef.length < 3) {
            _uiState.update {
                it.copy(
                    renewalErrorMessage = "Ingresa el número de operación (mínimo 3 caracteres).",
                    renewalSubmittedMessage = null
                )
            }
            return
        }
        val activeSession = _uiState.value.session ?: sessionStore.getSession() ?: return
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    renewalSubmitting = true,
                    renewalErrorMessage = null,
                    renewalSubmittedMessage = null
                )
            }
            try {
                try {
                    repository.submitTenantRenewalRequest(method, cleanRef, billingCycle, notes)
                } catch (e: SessionExpiredException) {
                    if (sessionStore.getSession() == null) throw e
                    val refreshed = preserveImpersonationIfNeeded(activeSession, repository.refreshSession())
                    sessionStore.saveSession(refreshed)
                    repository.submitTenantRenewalRequest(method, cleanRef, billingCycle, notes)
                }
                _uiState.update {
                    it.copy(
                        renewalSubmitting = false,
                        renewalSubmittedMessage = "Solicitud enviada a Pagos Pendientes. Validaremos tu pago en breve.",
                        renewalErrorMessage = null
                    )
                }
            } catch (e: OfflineException) {
                _uiState.update {
                    it.copy(
                        renewalSubmitting = false,
                        isOffline = true,
                        renewalErrorMessage = e.message ?: "Sin conexión a internet."
                    )
                }
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        renewalSubmitting = false,
                        renewalErrorMessage = e.message ?: "No se pudo enviar la solicitud."
                    )
                }
            }
        }
    }

    fun toggleAccountStatus(account: SuperAdminAccountItem) {
        val activeSession = _uiState.value.session ?: return
        if (!activeSession.user.isSuperAdmin) return
        if (!AlertPollScheduler.isNetworkAvailable(app) || _uiState.value.isOffline) {
            _uiState.update {
                it.copy(
                    isOffline = true,
                    snackbarMessage = "Requiere conexión para actualizar cuentas."
                )
            }
            return
        }
        val isInactive = account.status.lowercase(Locale.US) in setOf("suspended", "paused", "canceled", "cancelled", "expired")
        val targetStatus = if (isInactive) "active" else "suspended"

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val updated = try {
                    repository.updateAccountStatus(account.id, targetStatus)
                } catch (e: SessionExpiredException) {
                    if (sessionStore.getSession() == null) throw e
                    val refreshed = preserveImpersonationIfNeeded(activeSession, repository.refreshSession())
                    sessionStore.saveSession(refreshed)
                    _uiState.update { it.copy(session = refreshed) }
                    repository.updateAccountStatus(account.id, targetStatus)
                }
                _uiState.update { st ->
                    st.copy(
                        isLoading = false,
                        superAdminAccounts = st.superAdminAccounts.map { if (it.id == updated.id) updated else it },
                        snackbarMessage = if (targetStatus == "active") "Cuenta reactivada" else "Cuenta suspendida"
                    )
                }
                refreshJob?.cancel()
                refreshAll(silent = true)
            } catch (_: OfflineException) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        isOffline = true,
                        snackbarMessage = "Requiere conexión para actualizar cuentas."
                    )
                }
            } catch (_: SessionExpiredException) {
                _uiState.update { it.copy(isLoading = false) }
                handleSessionExpiredOnRefresh()
            } catch (e: RepositoryException) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = e.message ?: "No se pudo actualizar la cuenta."
                    )
                }
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = e.message ?: "Error al actualizar cuenta."
                    )
                }
            }
        }
    }

    fun reviewPendingPayment(paymentId: String, action: String, reason: String = "") {
        val activeSession = _uiState.value.session ?: return
        if (!activeSession.user.isSuperAdmin) return
        if (!AlertPollScheduler.isNetworkAvailable(app) || _uiState.value.isOffline) {
            _uiState.update {
                it.copy(
                    isOffline = true,
                    snackbarMessage = "Requiere conexión para validar pagos."
                )
            }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                try {
                    repository.reviewPendingPayment(paymentId, action, reason)
                } catch (e: SessionExpiredException) {
                    if (sessionStore.getSession() == null) throw e
                    val refreshed = preserveImpersonationIfNeeded(activeSession, repository.refreshSession())
                    sessionStore.saveSession(refreshed)
                    _uiState.update { it.copy(session = refreshed) }
                    repository.reviewPendingPayment(paymentId, action, reason)
                }
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        snackbarMessage = if (action == "approve") "Pago aprobado y suscripción renovada" else "Pago rechazado"
                    )
                }
                refreshJob?.cancel()
                refreshAll(silent = true)
            } catch (_: OfflineException) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        isOffline = true,
                        snackbarMessage = "Requiere conexión para validar pagos."
                    )
                }
            } catch (_: SessionExpiredException) {
                _uiState.update { it.copy(isLoading = false) }
                handleSessionExpiredOnRefresh()
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = e.message ?: "Error al procesar el pago."
                    )
                }
            }
        }
    }

    fun updateSubscription(
        subscriptionId: String,
        newStatus: String? = null,
        extendDays: Int? = null,
        nextBillingDate: String? = null,
        startDate: String? = null,
        planId: String? = null,
        billingCycle: String? = null,
        price: Double? = null
    ) {
        val activeSession = _uiState.value.session ?: return
        if (!activeSession.user.isSuperAdmin) return
        if (!AlertPollScheduler.isNetworkAvailable(app) || _uiState.value.isOffline) {
            _uiState.update {
                it.copy(
                    isOffline = true,
                    snackbarMessage = "Requiere conexión para actualizar suscripciones."
                )
            }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, requiresNewDeadlineSubId = null) }
            try {
                val updatedSub = try {
                    repository.updateSubscription(
                        subscriptionId = subscriptionId,
                        status = newStatus,
                        extendDays = extendDays,
                        nextBillingDate = nextBillingDate,
                        startDate = startDate,
                        planId = planId,
                        billingCycle = billingCycle,
                        price = price
                    )
                } catch (e: SessionExpiredException) {
                    if (sessionStore.getSession() == null) throw e
                    val refreshed = preserveImpersonationIfNeeded(
                        activeSession = activeSession,
                        refreshed = repository.refreshSession()
                    )
                    sessionStore.saveSession(refreshed)
                    _uiState.update {
                        it.copy(
                            session = refreshed,
                            isImpersonating = refreshed.user.isImpersonating
                        )
                    }
                    repository.updateSubscription(
                        subscriptionId = subscriptionId,
                        status = newStatus,
                        extendDays = extendDays,
                        nextBillingDate = nextBillingDate,
                        startDate = startDate,
                        planId = planId,
                        billingCycle = billingCycle,
                        price = price
                    )
                }
                _uiState.update { st ->
                    st.copy(
                        isLoading = false,
                        superAdminSubscriptions = st.superAdminSubscriptions.map {
                            if (it.id == updatedSub.id) updatedSub else it
                        },
                        snackbarMessage = "Suscripción actualizada"
                    )
                }
                refreshJob?.cancel()
                refreshAll(silent = true)
            } catch (_: OfflineException) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        isOffline = true,
                        snackbarMessage = "Requiere conexión para actualizar suscripciones."
                    )
                }
            } catch (_: SessionExpiredException) {
                _uiState.update { it.copy(isLoading = false) }
                handleSessionExpiredOnRefresh()
            } catch (e: RepositoryException) {
                if (e.errorCode == "REQUIRES_NEW_DEADLINE") {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            requiresNewDeadlineSubId = subscriptionId,
                            snackbarMessage = e.message ?: "Define una nueva fecha límite para reactivar."
                        )
                    }
                } else {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            errorMessage = e.message ?: "No se pudo actualizar la suscripción."
                        )
                    }
                }
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = e.message ?: "Error al actualizar la suscripción."
                    )
                }
            }
        }
    }

    fun updateSubscriptionStatus(
        subscriptionId: String,
        newStatus: String,
        extendDays: Int? = null
    ) {
        updateSubscription(
            subscriptionId = subscriptionId,
            newStatus = newStatus.ifBlank { null },
            extendDays = extendDays
        )
    }

    fun refreshPairedPrinters() {
        val printers = printerManager.getPairedPrinters()
        _uiState.update { it.copy(pairedPrinters = printers) }
    }

    fun selectPrinter(device: PrinterDevice) {
        sessionStore.saveSelectedPrinter(device.address, device.name)
        _uiState.update {
            it.copy(
                selectedPrinterAddress = device.address,
                selectedPrinterName = device.name,
                snackbarMessage = "Impresora seleccionada: ${device.name}"
            )
        }
    }

    fun refreshTicketSettingsAndCustomers() {
        val user = _uiState.value.session?.user ?: return
        val slug = user.storeSlug.ifBlank { user.restaurantId }
        viewModelScope.launch {
            val settings = runCatching { repository.fetchRestaurantTicketSettings(slug) }.getOrNull()
            val customers = runCatching { repository.fetchCustomers(slug) }.getOrNull()
            _uiState.update { state ->
                state.copy(
                    ticketSettings = settings ?: state.ticketSettings,
                    customers = customers ?: state.customers
                )
            }
        }
    }

    suspend fun createCustomerQuick(
        name: String,
        phone: String = "",
        docType: String = "DNI",
        docNumber: String = ""
    ): Result<CustomerRecord> {
        return runCatching {
            val created = repository.createCustomer(name, phone, docType, docNumber)
            _uiState.update { state ->
                state.copy(
                    customers = listOf(created) + state.customers.filterNot { it.id == created.id },
                    customerName = created.name,
                    customerPhone = created.phone
                )
            }
            created
        }
    }

    fun printOrderTicket(order: OrderRecord, kitchenCopy: Boolean = false) {
        val state = _uiState.value
        val address = state.selectedPrinterAddress
        if (address.isNullOrBlank()) {
            _uiState.update {
                it.copy(
                    errorMessage = "No hay impresora Bluetooth configurada. Selecciona una en Ajustes."
                )
            }
            return
        }
        val restaurantName = state.session?.user?.restaurantName?.ifBlank { "Komi Restobar" }
            ?: "Komi Restobar"

        viewModelScope.launch {
            _uiState.update { it.copy(isPrinting = true, errorMessage = null) }
            val result = printerManager.printOrderTicket(address, restaurantName, order, kitchenCopy)
            _uiState.update { current ->
                if (result.isSuccess) {
                    current.copy(
                        isPrinting = false,
                        snackbarMessage = "Impreso en ${current.selectedPrinterName ?: "impresora"}."
                    )
                } else {
                    current.copy(
                        isPrinting = false,
                        errorMessage = result.exceptionOrNull()?.message
                            ?: "No se pudo imprimir el ticket."
                    )
                }
            }
        }
    }

    fun printTestTicket() {
        val state = _uiState.value
        val address = state.selectedPrinterAddress
        if (address.isNullOrBlank()) {
            _uiState.update {
                it.copy(errorMessage = "Selecciona una impresora Bluetooth vinculada primero.")
            }
            return
        }
        val restaurantName = state.session?.user?.restaurantName?.ifBlank { "Komi Restobar" }
            ?: "Komi Restobar"

        viewModelScope.launch {
            _uiState.update { it.copy(isPrinting = true, errorMessage = null) }
            val result = printerManager.printTestTicket(address, restaurantName)
            _uiState.update { current ->
                if (result.isSuccess) {
                    current.copy(
                        isPrinting = false,
                        snackbarMessage = "Ticket de prueba enviado."
                    )
                } else {
                    current.copy(
                        isPrinting = false,
                        errorMessage = result.exceptionOrNull()?.message
                            ?: "Error al imprimir ticket de prueba."
                    )
                }
            }
        }
    }

    fun dismissSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    fun dismissError() {
        _uiState.update { it.copy(errorMessage = null) }
    }

    fun dismissBanner() {
        _uiState.update { it.copy(inAppBanner = null) }
    }

    private fun queueOfflineOp(
        type: PendingOpType,
        targetOrderId: String? = null,
        tempId: Long? = null,
        payloadJson: String,
        snackbarMsg: String,
        opId: String = UUID.randomUUID().toString()
    ) {
        val op = PendingOp(
            opId = opId,
            type = type,
            targetOrderId = targetOrderId,
            tempId = tempId,
            payloadJson = payloadJson,
            createdAtMs = System.currentTimeMillis()
        )
        val updatedOps = if (type == PendingOpType.CANCEL_ORDER) {
            outboxStore.enqueueWithSmartCancel(op)
        } else {
            outboxStore.enqueue(op)
        }

        val optimistic = outboxStore.applyPendingOpsToSnapshot(cacheStore.loadSnapshot(), updatedOps)
        _uiState.update {
            applyEffectiveSnapshot(it, optimistic, updatedOps).copy(
                snackbarMessage = snackbarMsg
            )
        }

        OfflineSyncWorker.enqueue(app)
        if (AlertPollScheduler.isNetworkAvailable(app)) {
            scheduleImmediateSync()
        }
    }

    private fun scheduleImmediateSync() {
        if (syncJob?.isActive == true) {
            resyncRequested = true
            return
        }
        syncJob = viewModelScope.launch {
            do {
                resyncRequested = false
                _uiState.update { it.copy(isSyncing = true) }
                val res = syncManager.syncNow()
                val remaining = outboxStore.getAll()
                val afterSync = outboxStore.applyPendingOpsToSnapshot(cacheStore.loadSnapshot(), remaining)

                if (res.sessionExpired) {
                    _uiState.update { it.copy(isSyncing = false) }
                    handleSessionExpiredOnRefresh()
                    return@launch
                }

                _uiState.update {
                    applyEffectiveSnapshot(it, afterSync, remaining).copy(
                        isSyncing = false,
                        isOffline = res.stoppedOffline,
                        errorMessage = if (!res.stoppedOffline && res.failedCount > 0 && res.lastError != null) {
                            res.lastError
                        } else {
                            it.errorMessage
                        }
                    )
                }

                if (res.subscriptionBlocked) {
                    checkTenantSubscription(force = true)
                } else if (res.cashClosed) {
                    _uiState.update {
                        it.copy(errorMessage = res.lastError ?: "Caja cerrada: abre un turno antes de cobrar.")
                    }
                } else if (!res.stoppedOffline) {
                    refreshAll(silent = true)
                } else {
                    resyncRequested = false
                }
            } while (resyncRequested && outboxStore.count() > 0 && AlertPollScheduler.isNetworkAvailable(app))
        }
    }

    private fun applyEffectiveSnapshot(
        state: UiState,
        snapshot: OfflineSnapshot,
        pendingOps: List<PendingOp>
    ): UiState = state.copy(
        pendingOps = pendingOps,
        pendingSyncCount = pendingOps.size,
        tables = snapshot.tables,
        products = snapshot.products,
        categories = snapshot.categories,
        orders = snapshot.orders,
        cashShift = snapshot.cashShift,
        hasBillingPermission = snapshot.hasBillingPermission,
        superAdminOverview = snapshot.superAdminOverview,
        superAdminAccounts = snapshot.superAdminAccounts,
        superAdminSubscriptions = snapshot.superAdminSubscriptions,
        superAdminPendingPayments = snapshot.superAdminPendingPayments,
        subscriptionStatus = snapshot.subscriptionStatus ?: state.subscriptionStatus,
        isSubscriptionBlocked = if (state.session?.user?.isSuperAdmin == true) {
            false
        } else {
            snapshot.subscriptionStatus?.isBlocked ?: state.isSubscriptionBlocked
        },
        maxProducts = snapshot.maxProducts ?: state.maxProducts,
        productsLimitType = snapshot.productsLimitType.ifBlank { state.productsLimitType }
    )

    private fun preserveImpersonationIfNeeded(
        activeSession: SessionData,
        refreshed: SessionData
    ): SessionData {
        if (!activeSession.user.isImpersonating || refreshed.user.isImpersonating) {
            return refreshed
        }
        return refreshed.copy(
            user = refreshed.user.copy(
                restaurantId = activeSession.user.restaurantId,
                storeSlug = activeSession.user.storeSlug,
                restaurantName = activeSession.user.restaurantName,
                isImpersonating = true
            )
        )
    }

    private fun cartToLineItems(cart: List<CartItem>): List<OrderLineItem> =
        cart.map { item ->
            OrderLineItem(
                id = item.product.id,
                productId = item.product.id,
                title = item.product.title,
                price = item.product.price,
                quantity = item.quantity,
                notes = item.notes,
                skipKitchen = !item.product.sendToKitchen,
                ready = false,
                takeaway = item.takeaway
            )
        }

    private fun computeCartTaperCharge(cart: List<CartItem>, orderType: String): Double =
        computeTaperCharge(cart, orderType)

    private fun lineItemsToJsonArray(items: List<OrderLineItem>): JSONArray {
        val arr = JSONArray()
        items.forEach { arr.put(ModelJson.orderLineToJson(it)) }
        return arr
    }

    private fun buildCreateOrderJson(
        tempId: Long,
        state: UiState,
        user: app.komi.staff.data.StaffUser,
        items: List<OrderLineItem>,
        subtotal: Double,
        takeawayCharge: Double,
        total: Double,
        status: String,
        paymentStatus: String,
        paymentMethod: String,
        docType: String,
        customerName: String,
        customerDoc: String,
        customerDocType: String,
        archived: Boolean = false
    ): JSONObject {
        return JSONObject().apply {
            put("tempId", tempId)
            put("restaurant_id", user.restaurantId)
            put("waiter_id", user.uid)
            put("waiter_name", user.name.ifBlank { "Personal" })
            if (state.orderType == "mesa" && !state.selectedTableNumber.isNullOrBlank()) {
                put("table_number", state.selectedTableNumber)
            } else {
                put("table_number", JSONObject.NULL)
            }
            put("order_type", state.orderType)
            put("items", lineItemsToJsonArray(items))
            put("subtotal", subtotal)
            put("takeaway_charge", takeawayCharge)
            put("total", total)
            put("customer_name", customerName)
            put("customer_phone", state.customerPhone.trim())
            put("customer_doc", customerDoc)
            put("customer_doc_type", customerDocType)
            put("doc_type", docType)
            put("status", status)
            put("payment_status", paymentStatus)
            put("payment_method", paymentMethod)
            put("archived", archived)
            put("notes", state.orderNotes.trim())
        }
    }

    private fun buildInvoiceJson(
        docType: String,
        items: List<OrderLineItem>,
        taperCharge: Double,
        customerDocType: String,
        customerDocNumber: String,
        customerName: String,
        customerAddress: String,
        paymentMethod: String,
        orderTitle: String
    ): JSONObject {
        val invoiceItems = JSONArray()
        for (item in items) {
            invoiceItems.put(
                JSONObject().apply {
                    put("id", item.productId.ifBlank { item.id })
                    put("name", item.title)
                    put("title", item.title)
                    put("price", item.price)
                    put("quantity", item.quantity)
                }
            )
        }
        if (taperCharge > 0.0) {
            invoiceItems.put(
                JSONObject().apply {
                    put("name", "Envase / Taper")
                    put("title", "Envase / Taper")
                    put("price", taperCharge)
                    put("quantity", 1)
                }
            )
        }

        val customerObj = JSONObject().apply {
            put("tipoDoc", customerDocType.ifBlank { "ninguno" })
            put("numDoc", customerDocNumber)
            put("denominacion", customerName.ifBlank { "Cliente General" })
            if (customerAddress.isNotBlank()) {
                put("direccion", customerAddress)
            }
        }

        return JSONObject().apply {
            put("docType", docType)
            put("items", invoiceItems)
            put("customer", customerObj)
            put("paymentMethod", paymentMethod)
            put("orderTitle", orderTitle)
        }
    }

    private fun formatUtcIsoNow(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    override fun onCleared() {
        super.onCleared()
        pollingJob?.cancel()
        refreshJob?.cancel()
        syncJob?.cancel()
        bannerJob?.cancel()
        try {
            networkCallback?.let { connectivityManager?.unregisterNetworkCallback(it) }
        } catch (_: Exception) {
        }
        networkCallback = null
    }

    companion object {
        private const val FOREGROUND_POLL_INTERVAL_MS = 15_000L
        private val LIVE_POLL_SECTIONS = setOf(
            AppSection.TABLES,
            AppSection.KDS,
            AppSection.ORDERS,
            AppSection.CASH
        )

        fun computeTaperCharge(cart: List<CartItem>, orderType: String): Double {
            if (!orderType.equals("llevar", ignoreCase = true)) return 0.0
            return cart.sumOf { item ->
                if (item.product.chargesTaper) {
                    item.product.taperPrice * item.quantity
                } else {
                    0.0
                }
            }
        }
    }
}
