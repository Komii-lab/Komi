package app.komi.staff

import app.komi.staff.data.RolePermissions
import app.komi.staff.data.StaffUser
import app.komi.staff.viewmodel.AppSection
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RolePermissionsTest {

    private fun userWith(
        role: String,
        permissions: List<String> = emptyList(),
        isSuperAdmin: Boolean = false
    ) = StaffUser(
        uid = "u-$role",
        email = "$role@test.pe",
        name = role,
        role = role,
        isSuperAdmin = isSuperAdmin,
        restaurantId = "rest-1",
        storeSlug = "demo",
        permissions = permissions
    )

    @Test
    fun waiterDefaults_restrictCashKdsAndCheckoutAndScopeOrders() {
        val waiter = userWith("staff")
        val tabs = RolePermissions.visibleBottomTabsFor(waiter)

        assertTrue(tabs.contains(AppSection.TABLES))
        assertTrue(tabs.contains(AppSection.ORDERS))
        assertFalse(tabs.contains(AppSection.CASH))
        assertFalse(tabs.contains(AppSection.KDS))
        assertFalse(tabs.contains(AppSection.POS))

        assertTrue(RolePermissions.canCreateOrders(waiter))
        assertTrue(RolePermissions.canCreateTakeaway(waiter))
        assertFalse(RolePermissions.canCheckout(waiter))
        assertFalse(RolePermissions.canCancelOrder(waiter))
        assertFalse(RolePermissions.canManageCash(waiter))
        assertFalse(RolePermissions.canAccessSection(waiter, AppSection.CASH))
        assertFalse(RolePermissions.canAccessSection(waiter, AppSection.KDS))
        assertTrue(RolePermissions.shouldScopeAllOrdersToCurrentUser(waiter))
        assertEquals(AppSection.TABLES, RolePermissions.defaultSectionFor(waiter))
    }

    @Test
    fun chefDefaults_allowKdsAndStockAndHideCashTablesAndFinancials() {
        val chef = userWith("chef")
        val tabs = RolePermissions.visibleBottomTabsFor(chef)

        assertEquals(
            listOf(AppSection.KDS, AppSection.ORDERS, AppSection.OWNER_PRODUCTS, AppSection.OWNER_STOCK),
            tabs
        )
        assertEquals("Despachos", RolePermissions.sectionLabelForUser(AppSection.ORDERS, chef))

        assertTrue(RolePermissions.canUpdateKds(chef))
        assertTrue(RolePermissions.canToggleStock(chef))
        assertTrue(RolePermissions.shouldHideOrderFinancials(chef))
        assertFalse(RolePermissions.canCheckout(chef))
        assertFalse(RolePermissions.canCancelOrder(chef))
        assertFalse(RolePermissions.canManageCash(chef))
        assertFalse(RolePermissions.canAccessSection(chef, AppSection.TABLES))
        assertFalse(RolePermissions.canAccessSection(chef, AppSection.CASH))
        assertEquals(AppSection.KDS, RolePermissions.defaultSectionFor(chef))
    }

    @Test
    fun cashierDefaults_allowPosOrdersCashAndHideTablesAndKds() {
        val cashier = userWith("cashier")
        val tabs = RolePermissions.visibleBottomTabsFor(cashier)

        assertEquals(
            listOf(AppSection.POS, AppSection.ORDERS, AppSection.CASH, AppSection.PROFILE),
            tabs
        )
        assertTrue(RolePermissions.canCheckout(cashier))
        assertTrue(RolePermissions.canCancelOrder(cashier))
        assertTrue(RolePermissions.canManageCash(cashier))
        assertTrue(RolePermissions.shouldScopePaidOrdersToCurrentUser(cashier))
        assertFalse(RolePermissions.shouldScopeAllOrdersToCurrentUser(cashier))
        assertFalse(RolePermissions.canAccessSection(cashier, AppSection.TABLES))
        assertFalse(RolePermissions.canAccessSection(cashier, AppSection.KDS))
        assertEquals(AppSection.POS, RolePermissions.defaultSectionFor(cashier))
    }

    @Test
    fun adminRespectsExplicitCustomPermissionsWhenPresent() {
        val restrictedAdmin = userWith(
            role = "admin",
            permissions = listOf("tab.dashboard", "tab.orders", "pos.orders.checkout")
        )
        assertTrue(RolePermissions.canAccessSection(restrictedAdmin, AppSection.OWNER_DASHBOARD))
        assertTrue(RolePermissions.canAccessSection(restrictedAdmin, AppSection.ORDERS))
        assertTrue(RolePermissions.canCheckout(restrictedAdmin))
        assertFalse(RolePermissions.canAccessSection(restrictedAdmin, AppSection.CASH))
        assertFalse(RolePermissions.canManageCash(restrictedAdmin))
        assertFalse(RolePermissions.canManageCatalog(restrictedAdmin))
    }

    @Test
    fun ownerAndImpersonatingSuperAdmin_haveFullBusinessAccessWithoutSaTabs() {
        val owner = userWith("owner")
        assertTrue(RolePermissions.canCheckout(owner))
        assertTrue(RolePermissions.canManageCash(owner))
        assertTrue(RolePermissions.canAccessSection(owner, AppSection.OWNER_DASHBOARD))
        assertFalse(RolePermissions.canAccessSection(owner, AppSection.SA_OVERVIEW))

        val sa = userWith("superadmin", isSuperAdmin = true)
        assertTrue(RolePermissions.canAccessSection(sa, AppSection.SA_OVERVIEW, isImpersonating = false))
        assertFalse(RolePermissions.canAccessSection(sa, AppSection.CASH, isImpersonating = false))
        assertTrue(RolePermissions.canAccessSection(sa, AppSection.CASH, isImpersonating = true))
        assertEquals(AppSection.OWNER_DASHBOARD, RolePermissions.defaultSectionFor(sa, isImpersonating = true))
    }
}
