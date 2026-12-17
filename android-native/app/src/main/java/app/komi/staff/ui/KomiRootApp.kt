package app.komi.staff.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PointOfSale
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.TableRestaurant
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.CreditCard
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.Kitchen
import androidx.compose.material.icons.outlined.PointOfSale
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material.icons.outlined.RestaurantMenu
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Storefront
import androidx.compose.material.icons.outlined.TableRestaurant
import androidx.compose.material3.Badge
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.RolePermissions
import app.komi.staff.ui.components.KomiBrandLogo
import app.komi.staff.ui.screens.CashShiftScreen
import app.komi.staff.ui.screens.KdsScreen
import app.komi.staff.ui.screens.LoginScreen
import app.komi.staff.ui.screens.MyOrdersScreen
import app.komi.staff.ui.screens.OwnerDashboardScreen
import app.komi.staff.ui.screens.OwnerProductsScreen
import app.komi.staff.ui.screens.OwnerStockAlertsScreen
import app.komi.staff.ui.screens.PosOrderScreen
import app.komi.staff.ui.screens.ProfileSettingsScreen
import app.komi.staff.ui.screens.SubscriptionBlockedScreen
import app.komi.staff.ui.screens.SuperAdminAccountsScreen
import app.komi.staff.ui.screens.SuperAdminOverviewScreen
import app.komi.staff.ui.screens.SuperAdminSubscriptionsScreen
import app.komi.staff.ui.screens.TablesScreen
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiTheme
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatRoleLabel
import app.komi.staff.viewmodel.AppSection
import app.komi.staff.viewmodel.InAppBanner
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.util.Locale

private data class NavTabItem(
    val section: AppSection,
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector
)

private val operationalTabs = listOf(
    NavTabItem(
        section = AppSection.TABLES,
        label = "Mesas",
        selectedIcon = Icons.Filled.TableRestaurant,
        unselectedIcon = Icons.Outlined.TableRestaurant
    ),
    NavTabItem(
        section = AppSection.POS,
        label = "POS",
        selectedIcon = Icons.Filled.PointOfSale,
        unselectedIcon = Icons.Outlined.PointOfSale
    ),
    NavTabItem(
        section = AppSection.KDS,
        label = "Cocina",
        selectedIcon = Icons.Filled.Kitchen,
        unselectedIcon = Icons.Outlined.Kitchen
    ),
    NavTabItem(
        section = AppSection.ORDERS,
        label = "Pedidos",
        selectedIcon = Icons.Filled.ReceiptLong,
        unselectedIcon = Icons.Outlined.ReceiptLong
    ),
    NavTabItem(
        section = AppSection.CASH,
        label = "Caja",
        selectedIcon = Icons.Filled.AccountBalanceWallet,
        unselectedIcon = Icons.Outlined.AccountBalanceWallet
    )
)

private val ownerTabs = listOf(
    NavTabItem(
        section = AppSection.OWNER_DASHBOARD,
        label = "Resumen",
        selectedIcon = Icons.Filled.Dashboard,
        unselectedIcon = Icons.Outlined.Dashboard
    ),
    NavTabItem(
        section = AppSection.OWNER_PRODUCTS,
        label = "Carta",
        selectedIcon = Icons.Filled.RestaurantMenu,
        unselectedIcon = Icons.Outlined.RestaurantMenu
    ),
    NavTabItem(
        section = AppSection.OWNER_STOCK,
        label = "Stock",
        selectedIcon = Icons.Filled.Inventory2,
        unselectedIcon = Icons.Outlined.Inventory2
    ),
    NavTabItem(
        section = AppSection.TABLES,
        label = "Mesas",
        selectedIcon = Icons.Filled.TableRestaurant,
        unselectedIcon = Icons.Outlined.TableRestaurant
    ),
    NavTabItem(
        section = AppSection.CASH,
        label = "Caja",
        selectedIcon = Icons.Filled.AccountBalanceWallet,
        unselectedIcon = Icons.Outlined.AccountBalanceWallet
    )
)

private val superAdminTabs = listOf(
    NavTabItem(
        section = AppSection.SA_OVERVIEW,
        label = "SaaS",
        selectedIcon = Icons.Filled.Dashboard,
        unselectedIcon = Icons.Outlined.Dashboard
    ),
    NavTabItem(
        section = AppSection.SA_ACCOUNTS,
        label = "Cuentas",
        selectedIcon = Icons.Filled.Storefront,
        unselectedIcon = Icons.Outlined.Storefront
    ),
    NavTabItem(
        section = AppSection.SA_SUBSCRIPTIONS,
        label = "Planes",
        selectedIcon = Icons.Filled.CreditCard,
        unselectedIcon = Icons.Outlined.CreditCard
    ),
    NavTabItem(
        section = AppSection.PROFILE,
        label = "Ajustes",
        selectedIcon = Icons.Filled.Settings,
        unselectedIcon = Icons.Outlined.Settings
    )
)

private val allNavTabItems: Map<AppSection, NavTabItem> = (
    operationalTabs + ownerTabs + superAdminTabs
    ).associateBy { it.section }

@Composable
fun KomiRootApp(viewModel: MainViewModel) {
    val state by viewModel.uiState.collectAsState()

    KomiTheme {
        when {
            !state.isInitialized -> InitializationSplash()
            state.session == null -> LoginScreen(
                state = state,
                onLogin = { identifier, password -> viewModel.login(identifier, password) },
                onDismissError = { viewModel.dismissError() }
            )
            state.isSubscriptionBlocked &&
                state.subscriptionStatus != null &&
                state.session?.user?.isSuperAdmin != true -> SubscriptionBlockedScreen(
                state = state,
                subStatus = state.subscriptionStatus!!,
                viewModel = viewModel
            )
            else -> MainOperationalShell(state = state, viewModel = viewModel)
        }
    }
}

@Composable
private fun InitializationSplash() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(KomiColors.Background),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            KomiBrandLogo(size = 80.dp)
            Text(
                text = "Komi Staff",
                style = MaterialTheme.typography.headlineSmall,
                color = KomiColors.OnSurface
            )
            CircularProgressIndicator(
                color = KomiColors.Primary,
                strokeWidth = 3.dp,
                modifier = Modifier.size(28.dp)
            )
            Text(
                text = "Cargando estación de trabajo...",
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant
            )
        }
    }
}

@Composable
private fun MainOperationalShell(
    state: UiState,
    viewModel: MainViewModel
) {
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.snackbarMessage) {
        val message = state.snackbarMessage
        if (!message.isNullOrBlank()) {
            snackbarHostState.showSnackbar(
                message = message,
                duration = SnackbarDuration.Short
            )
            viewModel.dismissSnackbar()
        }
    }

    val kdsPendingCount = remember(state.orders) {
        state.orders.count { order ->
            !order.archived &&
                order.status != "cancelled" &&
                order.status != "served" &&
                (order.items.isEmpty() || order.items.any { !it.skipKitchen && !it.ready })
        }
    }
    val cartItemCount = remember(state.cart) {
        state.cart.sumOf { it.quantity }
    }
    val lowStockCount = remember(state.products) {
        state.products.count { it.trackStock && (it.stock ?: 0.0) <= 5.0 }
    }
    val user = state.session?.user
    val visibleSections = remember(user, state.isImpersonating) {
        RolePermissions.visibleBottomTabsFor(user, state.isImpersonating)
    }
    val visibleTabs = remember(visibleSections, user) {
        visibleSections.mapNotNull { section ->
            allNavTabItems[section]?.copy(
                label = RolePermissions.sectionLabelForUser(section, user)
            )
        }
    }
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val drawerScope = rememberCoroutineScope()

    val sectionHeaderTitle = when (state.activeSection) {
        AppSection.TABLES -> "Ventas / Tomar Pedido (Mesas)"
        AppSection.POS -> "Ventas / POS & Para Llevar"
        AppSection.KDS -> "Cocina / KDS en Vivo"
        AppSection.ORDERS -> "Historial de Pedidos"
        AppSection.CASH -> "Caja / Turnos"
        AppSection.OWNER_DASHBOARD -> "Resumen del Negocio"
        AppSection.OWNER_PRODUCTS -> "Carta & Menú / Productos"
        AppSection.OWNER_STOCK -> "Alertas de Stock"
        AppSection.SA_OVERVIEW -> "SuperAdmin / Resumen"
        AppSection.SA_ACCOUNTS -> "SuperAdmin / Cuentas"
        AppSection.SA_SUBSCRIPTIONS -> "SuperAdmin / Suscripciones"
        AppSection.PROFILE -> "Perfil y Ajustes"
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor = KomiColors.Surface,
                drawerContentColor = KomiColors.OnSurface,
                modifier = Modifier.width(290.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxHeight()
                        .padding(horizontal = 12.dp, vertical = 16.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        KomiBrandLogo(size = 38.dp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = user?.restaurantName?.ifBlank { "Komi Restobar" } ?: "Komi Restobar",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Black,
                                color = KomiColors.OnSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = formatRoleLabel(user?.role.orEmpty(), user?.isSuperAdmin == true),
                                style = MaterialTheme.typography.labelSmall,
                                color = KomiColors.Primary,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    HorizontalDivider(
                        color = KomiColors.Outline,
                        modifier = Modifier.padding(vertical = 6.dp)
                    )

                    visibleTabs.forEach { tab ->
                        val selected = state.activeSection == tab.section
                        val badgeCount = when (tab.section) {
                            AppSection.KDS -> kdsPendingCount
                            AppSection.POS -> cartItemCount
                            AppSection.OWNER_STOCK -> lowStockCount
                            else -> 0
                        }
                        val isErrorBadge = tab.section == AppSection.KDS || tab.section == AppSection.OWNER_STOCK
                        NavigationDrawerItem(
                            selected = selected,
                            onClick = {
                                viewModel.selectSection(tab.section)
                                drawerScope.launch { drawerState.close() }
                            },
                            icon = {
                                Icon(
                                    imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                    contentDescription = tab.label
                                )
                            },
                            label = {
                                Text(
                                    text = tab.label,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            badge = if (badgeCount > 0) {
                                {
                                    Badge(
                                        containerColor = if (isErrorBadge) KomiColors.Error else KomiColors.Primary,
                                        contentColor = if (isErrorBadge) KomiColors.OnError else KomiColors.OnPrimary
                                    ) {
                                        Text(if (badgeCount > 99) "99+" else badgeCount.toString())
                                    }
                                }
                            } else null,
                            shape = RoundedCornerShape(12.dp),
                            colors = NavigationDrawerItemDefaults.colors(
                                selectedContainerColor = KomiColors.Primary.copy(alpha = 0.14f),
                                selectedIconColor = KomiColors.Primary,
                                selectedTextColor = KomiColors.Primary,
                                unselectedContainerColor = KomiColors.Surface,
                                unselectedIconColor = KomiColors.OnSurfaceVariant,
                                unselectedTextColor = KomiColors.OnSurfaceVariant
                            )
                        )
                    }

                    Spacer(modifier = Modifier.weight(1f))
                    HorizontalDivider(
                        color = KomiColors.Outline,
                        modifier = Modifier.padding(vertical = 6.dp)
                    )

                    NavigationDrawerItem(
                        selected = false,
                        onClick = {
                            drawerScope.launch { drawerState.close() }
                            viewModel.logout()
                        },
                        icon = {
                            Icon(
                                imageVector = Icons.Filled.Logout,
                                contentDescription = "Cerrar sesión",
                                tint = KomiColors.Error
                            )
                        },
                        label = {
                            Text(
                                text = "Cerrar sesión",
                                color = KomiColors.Error,
                                fontWeight = FontWeight.SemiBold
                            )
                        },
                        shape = RoundedCornerShape(12.dp),
                        colors = NavigationDrawerItemDefaults.colors(
                            unselectedContainerColor = KomiColors.Surface
                        )
                    )
                }
            }
        }
    ) {
    Scaffold(
        containerColor = KomiColors.Background,
        topBar = {
            Column(modifier = Modifier.fillMaxWidth()) {
                KomiStatusTopBar(
                    state = state,
                    sectionTitle = sectionHeaderTitle,
                    onMenuClick = { drawerScope.launch { drawerState.open() } },
                    onSyncClick = { viewModel.triggerManualSync() },
                    onRefreshClick = { viewModel.refreshAll(silent = false) },
                    onProfileClick = { viewModel.selectSection(AppSection.PROFILE) }
                )
                AnimatedVisibility(
                    visible = state.isImpersonating,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically()
                ) {
                    ImpersonationTopBanner(
                        restaurantName = user?.restaurantName.orEmpty(),
                        onExit = { viewModel.exitImpersonationToSuperAdmin() }
                    )
                }
                HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.7f))
            }
        },
        snackbarHost = {
            SnackbarHost(hostState = snackbarHostState) { data ->
                Snackbar(
                    snackbarData = data,
                    containerColor = KomiColors.SurfaceVariant,
                    contentColor = KomiColors.OnSurface,
                    actionColor = KomiColors.Primary
                )
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            AnimatedVisibility(
                visible = state.inAppBanner != null,
                enter = fadeIn() + expandVertically(),
                exit = fadeOut() + shrinkVertically()
            ) {
                state.inAppBanner?.let { banner ->
                    InAppBannerCard(
                        banner = banner,
                        onClick = {
                            viewModel.selectSection(banner.targetSection)
                            viewModel.dismissBanner()
                        },
                        onDismiss = { viewModel.dismissBanner() }
                    )
                }
            }

            AnimatedVisibility(
                visible = !state.errorMessage.isNullOrBlank(),
                enter = fadeIn() + expandVertically(),
                exit = fadeOut() + shrinkVertically()
            ) {
                ErrorBannerCard(
                    message = state.errorMessage.orEmpty(),
                    onDismiss = { viewModel.dismissError() }
                )
            }

            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                val allowedSection = if (RolePermissions.canAccessSection(user, state.activeSection, state.isImpersonating)) {
                    state.activeSection
                } else {
                    RolePermissions.defaultSectionFor(user, state.isImpersonating)
                }
                when (allowedSection) {
                    AppSection.TABLES -> TablesScreen(state = state, viewModel = viewModel)
                    AppSection.POS -> PosOrderScreen(state = state, viewModel = viewModel)
                    AppSection.KDS -> KdsScreen(state = state, viewModel = viewModel)
                    AppSection.ORDERS -> MyOrdersScreen(state = state, viewModel = viewModel)
                    AppSection.CASH -> CashShiftScreen(state = state, viewModel = viewModel)
                    AppSection.OWNER_DASHBOARD -> OwnerDashboardScreen(state = state, viewModel = viewModel)
                    AppSection.OWNER_PRODUCTS -> OwnerProductsScreen(state = state, viewModel = viewModel)
                    AppSection.OWNER_STOCK -> OwnerStockAlertsScreen(state = state, viewModel = viewModel)
                    AppSection.SA_OVERVIEW -> SuperAdminOverviewScreen(state = state, viewModel = viewModel)
                    AppSection.SA_ACCOUNTS -> SuperAdminAccountsScreen(state = state, viewModel = viewModel)
                    AppSection.SA_SUBSCRIPTIONS -> SuperAdminSubscriptionsScreen(state = state, viewModel = viewModel)
                    AppSection.PROFILE -> ProfileSettingsScreen(state = state, viewModel = viewModel)
                }
            }
        }
    }
    }
}

@Composable
private fun ImpersonationTopBanner(
    restaurantName: String,
    onExit: () -> Unit
) {
    Surface(
        color = KomiColors.Primary.copy(alpha = 0.16f),
        border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.5f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.AdminPanelSettings,
                contentDescription = null,
                tint = KomiColors.Primary,
                modifier = Modifier.size(16.dp)
            )
            Text(
                text = "Modo Dueño: ${restaurantName.ifBlank { "Restaurante" }}",
                style = MaterialTheme.typography.labelMedium,
                color = KomiColors.Primary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Surface(
                onClick = onExit,
                color = KomiColors.Primary,
                shape = RoundedCornerShape(999.dp)
            ) {
                Text(
                    text = "Volver a SuperAdmin",
                    style = MaterialTheme.typography.labelSmall,
                    color = KomiColors.OnPrimary,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                )
            }
        }
    }
}

@Composable
private fun KomiStatusTopBar(
    state: UiState,
    sectionTitle: String,
    onMenuClick: () -> Unit,
    onSyncClick: () -> Unit,
    onRefreshClick: () -> Unit,
    onProfileClick: () -> Unit
) {
    val user = state.session?.user
    val isPureSuperAdmin = user?.isSuperAdmin == true && !state.isImpersonating
    val restaurantTitle = user?.restaurantName?.ifBlank {
        if (isPureSuperAdmin) "Komi SaaS" else "Komi Restobar"
    } ?: if (isPureSuperAdmin) "Komi SaaS" else "Komi Restobar"
    val isProfileSelected = state.activeSection == AppSection.PROFILE

    Surface(
        color = KomiColors.Background,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            IconButton(
                onClick = onMenuClick,
                modifier = Modifier.size(36.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Menu,
                    contentDescription = "Abrir menú",
                    tint = KomiColors.OnSurface
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = sectionTitle,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = KomiColors.OnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = restaurantTitle,
                    style = MaterialTheme.typography.labelSmall,
                    color = KomiColors.OnSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            if (state.isOffline) {
                StatusPill(
                    text = "Offline",
                    color = KomiColors.Error,
                    icon = Icons.Filled.CloudOff
                )
            }

            if (state.pendingSyncCount > 0) {
                Surface(
                    onClick = onSyncClick,
                    color = KomiColors.Primary.copy(alpha = 0.16f),
                    border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.5f)),
                    shape = RoundedCornerShape(999.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        if (state.isSyncing) {
                            CircularProgressIndicator(
                                color = KomiColors.Primary,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(13.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Filled.Sync,
                                contentDescription = "Sincronizar pendientes",
                                tint = KomiColors.Primary,
                                modifier = Modifier.size(14.dp)
                            )
                        }
                        Text(
                            text = "${state.pendingSyncCount}",
                            style = MaterialTheme.typography.labelSmall,
                            color = KomiColors.Primary
                        )
                    }
                }
            }

            IconButton(
                onClick = onRefreshClick,
                enabled = !state.isRefreshing,
                modifier = Modifier.size(36.dp)
            ) {
                if (state.isRefreshing) {
                    CircularProgressIndicator(
                        color = KomiColors.Primary,
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(18.dp)
                    )
                } else {
                    Icon(
                        imageVector = Icons.Filled.Refresh,
                        contentDescription = "Actualizar",
                        tint = KomiColors.OnSurfaceVariant,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            IconButton(
                onClick = onProfileClick,
                modifier = Modifier.size(36.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = if (isProfileSelected) {
                        KomiColors.Primary.copy(alpha = 0.22f)
                    } else {
                        KomiColors.SurfaceVariant
                    },
                    modifier = Modifier.size(32.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Filled.Settings,
                            contentDescription = "Ajustes y Perfil",
                            tint = if (isProfileSelected) KomiColors.Primary else KomiColors.OnSurface,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun InAppBannerCard(
    banner: InAppBanner,
    onClick: () -> Unit,
    onDismiss: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .clickable(onClick = onClick),
        color = KomiColors.Secondary.copy(alpha = 0.16f),
        border = BorderStroke(1.dp, KomiColors.Secondary.copy(alpha = 0.5f)),
        shape = RoundedCornerShape(14.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.NotificationsActive,
                contentDescription = null,
                tint = KomiColors.Secondary,
                modifier = Modifier.size(22.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = banner.title,
                    style = MaterialTheme.typography.labelMedium,
                    color = KomiColors.Secondary
                )
                Text(
                    text = banner.message,
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Text(
                text = "Ir",
                style = MaterialTheme.typography.labelMedium,
                color = KomiColors.Secondary
            )
            IconButton(
                onClick = onDismiss,
                modifier = Modifier.size(28.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Close,
                    contentDescription = "Cerrar aviso",
                    tint = KomiColors.OnSurfaceVariant,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}

@Composable
private fun ErrorBannerCard(
    message: String,
    onDismiss: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp),
        color = KomiColors.Error.copy(alpha = 0.15f),
        border = BorderStroke(1.dp, KomiColors.Error.copy(alpha = 0.5f)),
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.Error,
                contentDescription = null,
                tint = KomiColors.Error,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurface,
                modifier = Modifier.weight(1f)
            )
            IconButton(
                onClick = onDismiss,
                modifier = Modifier.size(28.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Close,
                    contentDescription = "Descartar error",
                    tint = KomiColors.OnSurfaceVariant,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}
