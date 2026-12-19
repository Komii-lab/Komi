package app.komi.staff.data

import app.komi.staff.viewmodel.AppSection
import java.util.Locale

object RolePermissions {

    val DEFAULT_STAFF_PERMS = setOf(
        "pos.orders.create",
        "pos.orders.takeaway",
        "menu.view",
        "tab.mesas",
        "tab.pending_orders",
        "tab.orders",
        "tab.menu_dia"
    )

    val DEFAULT_CHEF_PERMS = setOf(
        "kds.view",
        "kds.update_status",
        "kds.dispatch.view",
        "chef.menu_dia.manage",
        "chef.stock.toggle",
        "menu.view",
        "tab.kds",
        "tab.despachos",
        "tab.menu_dia"
    )

    val DEFAULT_CASHIER_PERMS = setOf(
        "pos.orders.create",
        "pos.orders.takeaway",
        "pos.orders.checkout",
        "pos.orders.cancel",
        "cash.shift.manage",
        "cash.expenses.register",
        "cash.reports.view",
        "menu.view",
        "tab.mesas",
        "tab.pos",
        "tab.pending_orders",
        "tab.orders",
        "tab.caja"
    )

    val ALL_OPERATIONAL_PERMS: Set<String> = DEFAULT_STAFF_PERMS +
        DEFAULT_CHEF_PERMS +
        DEFAULT_CASHIER_PERMS +
        setOf("tab.dashboard", "tab.store", "tab.staff", "tab.settings")

    fun normalizeRole(role: String?, isSuperAdmin: Boolean = false): String {
        val raw = role.orEmpty().lowercase(Locale.US).trim()
        if (isSuperAdmin || raw == "superadmin" || raw == "super_admin" || raw == "super admin") return "superadmin"
        return when {
            raw == "owner" || raw == "propietario" || raw.contains("dueñ") || raw.contains("duen") -> "owner"
            raw == "admin" || raw.contains("admin") -> "admin"
            raw == "cashier" || raw.contains("caj") -> "cashier"
            raw == "chef" || raw.contains("cocin") -> "chef"
            raw == "staff" || raw == "waiter" || raw.contains("moz") || raw.contains("meser") -> "staff"
            else -> "staff"
        }
    }

    fun defaultPermissionsForRole(role: String?, isSuperAdmin: Boolean = false): Set<String> {
        return when (normalizeRole(role, isSuperAdmin)) {
            "superadmin", "owner", "admin" -> ALL_OPERATIONAL_PERMS
            "cashier" -> DEFAULT_CASHIER_PERMS
            "chef" -> DEFAULT_CHEF_PERMS
            else -> DEFAULT_STAFF_PERMS
        }
    }

    private val FUNCTIONAL_TAB_MAP: Map<String, Set<String>> = mapOf(
        "tab.pos" to setOf("pos.orders.checkout", "pos.orders.create", "pos.orders.takeaway", "pos.orders.cancel", "pos.price.modify"),
        "tab.mesas" to setOf("pos.orders.create", "pos.orders.takeaway"),
        "tab.pending_orders" to setOf("pos.orders.checkout", "pos.orders.create", "pos.orders.takeaway", "pos.orders.cancel"),
        "tab.orders" to setOf("pos.orders.create", "pos.orders.checkout", "pos.orders.cancel"),
        "tab.kds" to setOf("kds.view", "kds.update_status"),
        "tab.despachos" to setOf("kds.dispatch.view"),
        "tab.menu_dia" to setOf("chef.menu_dia.manage"),
        "tab.products" to setOf("menu.manage", "menu.view", "menu.delete"),
        "tab.categories" to setOf("menu.categories.manage"),
        "tab.caja" to setOf("cash.shift.manage", "cash.expenses.register", "cash.reports.view"),
        "tab.store" to setOf("admin.settings.manage"),
        "tab.staff" to setOf("admin.staff.manage"),
        "tab.settings" to setOf("admin.settings.manage", "admin.tables.manage"),
        "tab.dashboard" to setOf("admin.dashboard.view")
    )

    fun effectivePermissions(user: StaffUser?, isImpersonating: Boolean = false): Set<String> {
        if (user == null) return emptySet()
        if (isImpersonating) return ALL_OPERATIONAL_PERMS
        val norm = normalizeRole(user.role, user.isSuperAdmin)
        if (norm == "superadmin") return emptySet()
        if (norm == "owner" || norm == "admin") return ALL_OPERATIONAL_PERMS

        val explicit = user.permissions.map { it.trim() }.filter { it.isNotEmpty() }.toSet()
        val base = if (explicit.isNotEmpty()) {
            explicit
        } else {
            defaultPermissionsForRole(norm, user.isSuperAdmin)
        }
        val expanded = base.toMutableSet()
        base.forEach { perm ->
            FUNCTIONAL_TAB_MAP[perm]?.let { expanded.addAll(it) }
        }
        return expanded
    }

    fun isFullBusinessAdmin(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        if (user == null) return false
        if (isImpersonating) return true
        val norm = normalizeRole(user.role, user.isSuperAdmin)
        return norm == "owner" || norm == "admin"
    }

    fun hasPermission(user: StaffUser?, permission: String, isImpersonating: Boolean = false): Boolean {
        if (user == null) return false
        if (isFullBusinessAdmin(user, isImpersonating)) return true
        return effectivePermissions(user, isImpersonating).contains(permission)
    }

    fun canAccessSection(
        user: StaffUser?,
        section: AppSection,
        isImpersonating: Boolean = false
    ): Boolean {
        if (user == null) return false
        if (section == AppSection.PROFILE) return true

        val isPureSuperAdmin = user.isSuperAdmin && !isImpersonating
        if (section in setOf(AppSection.SA_OVERVIEW, AppSection.SA_ACCOUNTS, AppSection.SA_SUBSCRIPTIONS)) {
            return isPureSuperAdmin
        }
        if (isPureSuperAdmin) return false

        if (isFullBusinessAdmin(user, isImpersonating)) return true

        val norm = normalizeRole(user.role, user.isSuperAdmin)
        val perms = effectivePermissions(user, isImpersonating)

        return when (section) {
            AppSection.OWNER_DASHBOARD ->
                norm == "admin" && (user.permissions.isEmpty() || perms.contains("tab.dashboard"))
            AppSection.OWNER_PRODUCTS ->
                perms.contains("tab.products") || perms.contains("menu.manage")
            AppSection.OWNER_STOCK ->
                perms.contains("tab.products") || perms.contains("menu.manage") || perms.contains("chef.stock.toggle")
            AppSection.TABLES ->
                perms.contains("tab.mesas")
            AppSection.POS ->
                perms.contains("tab.pos") || perms.contains("pos.orders.create") || perms.contains("pos.orders.takeaway")
            AppSection.KDS ->
                perms.contains("tab.kds") || perms.contains("kds.view")
            AppSection.ORDERS ->
                perms.contains("tab.orders") || perms.contains("tab.pending_orders") || perms.contains("tab.despachos")
            AppSection.CASH ->
                perms.contains("tab.caja") || perms.contains("cash.shift.manage") || perms.contains("cash.reports.view")
            AppSection.PROFILE -> true
            else -> false
        }
    }

    fun visibleBottomTabsFor(
        user: StaffUser?,
        isImpersonating: Boolean = false
    ): List<AppSection> {
        if (user == null) return emptyList()
        if (user.isSuperAdmin && !isImpersonating) {
            return listOf(
                AppSection.SA_OVERVIEW,
                AppSection.SA_ACCOUNTS,
                AppSection.SA_SUBSCRIPTIONS,
                AppSection.PROFILE
            )
        }
        if (isFullBusinessAdmin(user, isImpersonating)) {
            return listOf(
                AppSection.OWNER_DASHBOARD,
                AppSection.OWNER_PRODUCTS,
                AppSection.OWNER_STOCK,
                AppSection.TABLES,
                AppSection.CASH
            )
        }

        val norm = normalizeRole(user.role, user.isSuperAdmin)
        val perms = effectivePermissions(user, isImpersonating)
        val tabs = mutableListOf<AppSection>()

        when (norm) {
            "admin" -> {
                val orderedCandidates = listOf(
                    AppSection.OWNER_DASHBOARD,
                    AppSection.OWNER_PRODUCTS,
                    AppSection.OWNER_STOCK,
                    AppSection.TABLES,
                    AppSection.CASH,
                    AppSection.POS,
                    AppSection.KDS,
                    AppSection.ORDERS
                )
                orderedCandidates.forEach { sec ->
                    if (canAccessSection(user, sec, isImpersonating) && tabs.size < 5) {
                        tabs.add(sec)
                    }
                }
            }
            "chef" -> {
                if (canAccessSection(user, AppSection.KDS, isImpersonating)) tabs.add(AppSection.KDS)
                if (canAccessSection(user, AppSection.ORDERS, isImpersonating)) tabs.add(AppSection.ORDERS)
                if (canAccessSection(user, AppSection.OWNER_PRODUCTS, isImpersonating)) tabs.add(AppSection.OWNER_PRODUCTS)
                if (canAccessSection(user, AppSection.OWNER_STOCK, isImpersonating)) tabs.add(AppSection.OWNER_STOCK)
                if (perms.contains("tab.mesas")) tabs.add(AppSection.TABLES)
                if (perms.contains("tab.pos")) tabs.add(AppSection.POS)
                if (perms.contains("tab.caja")) tabs.add(AppSection.CASH)
            }
            "cashier" -> {
                if (canAccessSection(user, AppSection.TABLES, isImpersonating)) tabs.add(AppSection.TABLES)
                if (canAccessSection(user, AppSection.POS, isImpersonating)) tabs.add(AppSection.POS)
                if (canAccessSection(user, AppSection.ORDERS, isImpersonating)) tabs.add(AppSection.ORDERS)
                if (canAccessSection(user, AppSection.CASH, isImpersonating)) tabs.add(AppSection.CASH)
                if (canAccessSection(user, AppSection.KDS, isImpersonating)) tabs.add(AppSection.KDS)
                if (canAccessSection(user, AppSection.OWNER_PRODUCTS, isImpersonating)) tabs.add(AppSection.OWNER_PRODUCTS)
            }
            else -> {
                // Mesero / Mozo ("staff")
                if (canAccessSection(user, AppSection.TABLES, isImpersonating)) tabs.add(AppSection.TABLES)
                if (perms.contains("tab.pos")) tabs.add(AppSection.POS)
                if (perms.contains("tab.kds")) tabs.add(AppSection.KDS)
                if (canAccessSection(user, AppSection.ORDERS, isImpersonating)) tabs.add(AppSection.ORDERS)
                if (perms.contains("tab.caja") || perms.contains("cash.shift.manage")) tabs.add(AppSection.CASH)
                if (perms.contains("tab.products") || perms.contains("menu.manage")) tabs.add(AppSection.OWNER_PRODUCTS)
            }
        }

        val capped = tabs.distinct().take(5).toMutableList()
        if (capped.size < 4 && !capped.contains(AppSection.PROFILE)) {
            capped.add(AppSection.PROFILE)
        }
        return if (capped.isEmpty()) listOf(AppSection.PROFILE) else capped
    }

    fun defaultSectionFor(
        user: StaffUser?,
        isImpersonating: Boolean = false
    ): AppSection {
        if (user == null) return AppSection.TABLES
        val tabs = visibleBottomTabsFor(user, isImpersonating)
        return tabs.firstOrNull { it != AppSection.PROFILE } ?: AppSection.PROFILE
    }

    fun sectionLabelForUser(section: AppSection, user: StaffUser?): String {
        val norm = normalizeRole(user?.role, user?.isSuperAdmin == true)
        return if (section == AppSection.ORDERS && norm == "chef") "Despachos" else section.label
    }

    fun canCreateOrders(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        val perms = effectivePermissions(user, isImpersonating)
        return isFullBusinessAdmin(user, isImpersonating) ||
            perms.contains("pos.orders.create") ||
            perms.contains("pos.orders.takeaway") ||
            perms.contains("tab.mesas") ||
            perms.contains("tab.pos")
    }

    fun canCreateTakeaway(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        val perms = effectivePermissions(user, isImpersonating)
        return isFullBusinessAdmin(user, isImpersonating) ||
            perms.contains("pos.orders.takeaway") ||
            perms.contains("tab.pos")
    }

    fun canCheckout(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        return hasPermission(user, "pos.orders.checkout", isImpersonating)
    }

    fun canCancelOrder(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        return hasPermission(user, "pos.orders.cancel", isImpersonating)
    }

    fun canManageCash(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        val perms = effectivePermissions(user, isImpersonating)
        return isFullBusinessAdmin(user, isImpersonating) ||
            perms.contains("cash.shift.manage") ||
            perms.contains("tab.caja")
    }

    fun canRegisterCashExpense(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        val perms = effectivePermissions(user, isImpersonating)
        return isFullBusinessAdmin(user, isImpersonating) ||
            perms.contains("cash.expenses.register") ||
            perms.contains("cash.shift.manage") ||
            perms.contains("tab.caja")
    }

    fun canUpdateKds(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        val perms = effectivePermissions(user, isImpersonating)
        return isFullBusinessAdmin(user, isImpersonating) ||
            perms.contains("kds.update_status") ||
            perms.contains("tab.kds")
    }

    fun canManageCatalog(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        val perms = effectivePermissions(user, isImpersonating)
        return isFullBusinessAdmin(user, isImpersonating) ||
            perms.contains("menu.manage") ||
            perms.contains("tab.products")
    }

    fun canToggleStock(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        val perms = effectivePermissions(user, isImpersonating)
        return canManageCatalog(user, isImpersonating) || perms.contains("chef.stock.toggle")
    }

    fun shouldScopePaidOrdersToCurrentUser(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        if (user == null || isImpersonating) return false
        val norm = normalizeRole(user.role, user.isSuperAdmin)
        return norm == "staff" || norm == "cashier"
    }

    fun shouldScopeAllOrdersToCurrentUser(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        if (user == null || isImpersonating) return false
        val norm = normalizeRole(user.role, user.isSuperAdmin)
        // Mesero sin permiso de cobro ve únicamente sus propios pedidos; cajero ve pendientes de todo el local pero sus propias ventas pagadas
        return norm == "staff" && !canCheckout(user, isImpersonating)
    }

    fun shouldHideOrderFinancials(user: StaffUser?, isImpersonating: Boolean = false): Boolean {
        if (user == null || isImpersonating) return false
        return normalizeRole(user.role, user.isSuperAdmin) == "chef" && !canCheckout(user, isImpersonating)
    }
}
