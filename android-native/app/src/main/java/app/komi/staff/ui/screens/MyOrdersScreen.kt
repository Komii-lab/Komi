package app.komi.staff.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.RolePermissions
import app.komi.staff.ui.components.CheckoutDialog
import app.komi.staff.ui.components.PaymentMethodBrandIcon
import app.komi.staff.ui.components.ReceiptPreviewDialog
import app.komi.staff.ui.components.paymentMethodBrandColor
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.SyncPendingBadge
import app.komi.staff.ui.theme.formatOrderStatusLabel
import app.komi.staff.ui.theme.formatOrderTypeLabel
import app.komi.staff.ui.theme.formatShortTime
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.ui.theme.orderStatusColor
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.util.Locale

private enum class OrdersFilterTab(val label: String) {
    ACTIVE("Activos"),
    UNPAID("Por Cobrar"),
    PAID("Pagados")
}

@Composable
fun MyOrdersScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    val user = state.session?.user
    val isImpersonating = state.isImpersonating
    val canCheckout = RolePermissions.canCheckout(user, isImpersonating)
    val canCancel = RolePermissions.canCancelOrder(user, isImpersonating)
    val canAddDishes = RolePermissions.canCreateOrders(user, isImpersonating)
    val hideFinancials = RolePermissions.shouldHideOrderFinancials(user, isImpersonating)
    val scopeAll = RolePermissions.shouldScopeAllOrdersToCurrentUser(user, isImpersonating)
    val scopePaid = RolePermissions.shouldScopePaidOrdersToCurrentUser(user, isImpersonating)

    var selectedTab by remember { mutableStateOf(OrdersFilterTab.ACTIVE) }
    var searchQuery by remember { mutableStateOf("") }
    var orderToCheckout by remember { mutableStateOf<OrderRecord?>(null) }
    var orderToCancel by remember { mutableStateOf<OrderRecord?>(null) }
    var orderForReceipt by remember { mutableStateOf<OrderRecord?>(null) }

    val nonCancelledOrders = remember(state.orders, scopeAll, user?.uid, user?.name) {
        state.orders.filter { ord ->
            if (ord.status.equals("cancelled", ignoreCase = true)) return@filter false
            if (!scopeAll || user == null) return@filter true
            val matchId = ord.waiterId.isNotBlank() && ord.waiterId == user.uid
            val matchName = user.name.isNotBlank() && ord.waiterName.equals(user.name.trim(), ignoreCase = true)
            matchId || matchName
        }
    }

    val activeList = remember(nonCancelledOrders) {
        nonCancelledOrders.filter { !it.archived }
    }
    val unpaidList = remember(activeList) {
        activeList.filter { !it.paymentStatus.equals("paid", ignoreCase = true) }
    }
    val paidList = remember(nonCancelledOrders, scopePaid, user?.uid, user?.name) {
        nonCancelledOrders.filter { ord ->
            if (!ord.paymentStatus.equals("paid", ignoreCase = true)) return@filter false
            if (!scopePaid || user == null) return@filter true
            val matchId = ord.waiterId.isNotBlank() && ord.waiterId == user.uid
            val matchName = user.name.isNotBlank() && ord.waiterName.equals(user.name.trim(), ignoreCase = true)
            matchId || matchName
        }
    }

    val visibleTabs = remember(hideFinancials) {
        if (hideFinancials) listOf(OrdersFilterTab.ACTIVE) else OrdersFilterTab.entries
    }
    if (selectedTab !in visibleTabs) {
        selectedTab = OrdersFilterTab.ACTIVE
    }

    val baseOrders = when (selectedTab) {
        OrdersFilterTab.ACTIVE -> activeList
        OrdersFilterTab.UNPAID -> unpaidList
        OrdersFilterTab.PAID -> paidList
    }
    val filteredOrders = remember(baseOrders, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) baseOrders
        else baseOrders.filter { ord ->
            ord.id.lowercase().contains(q) ||
                ord.customerName.lowercase().contains(q) ||
                (ord.tableNumber?.lowercase()?.contains(q) == true) ||
                ord.waiterName.lowercase().contains(q) ||
                ord.items.any { it.title.lowercase().contains(q) }
        }
    }
    val filteredTotal = remember(filteredOrders) { filteredOrders.sumOf { it.total } }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Column {
            Text(
                text = if (hideFinancials) "Despachos de Cocina" else "Pedidos y Cuentas",
                style = MaterialTheme.typography.titleLarge,
                color = KomiColors.OnSurface
            )
            Text(
                text = if (hideFinancials) {
                    "${activeList.size} despachos en curso"
                } else {
                    "${unpaidList.size} por cobrar • ${paidList.size} cobrados • Total vista: ${formatSoles(filteredTotal)}"
                },
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant
            )
        }

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Buscar #, cliente, mesa o plato...", maxLines = 1, overflow = TextOverflow.Ellipsis) },
            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = KomiColors.OnSurfaceVariant) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Filled.Close, contentDescription = "Limpiar", tint = KomiColors.OnSurfaceVariant)
                    }
                }
            },
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = KomiColors.Primary,
                unfocusedBorderColor = KomiColors.Outline,
                focusedTextColor = KomiColors.OnSurface,
                unfocusedTextColor = KomiColors.OnSurface,
                focusedContainerColor = KomiColors.Surface,
                unfocusedContainerColor = KomiColors.Surface
            ),
            modifier = Modifier.fillMaxWidth()
        )

        if (visibleTabs.size > 1) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val counts = mapOf(
                    OrdersFilterTab.ACTIVE to activeList.size,
                    OrdersFilterTab.UNPAID to unpaidList.size,
                    OrdersFilterTab.PAID to paidList.size
                )
                visibleTabs.forEach { tab ->
                    val selected = selectedTab == tab
                    val count = counts[tab] ?: 0
                    FilterChip(
                        selected = selected,
                        onClick = { selectedTab = tab },
                        label = {
                            Text(
                                text = "${tab.label} ($count)",
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = KomiColors.Primary.copy(alpha = 0.2f),
                            selectedLabelColor = KomiColors.Primary,
                            containerColor = KomiColors.Surface,
                            labelColor = KomiColors.OnSurfaceVariant
                        ),
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        if (filteredOrders.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.ReceiptLong,
                title = "Sin pedidos en esta vista",
                subtitle = "Los pedidos creados en salón o POS aparecerán aquí.",
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 14.dp)
            ) {
                items(filteredOrders, key = { it.id }) { order ->
                    OrderListCard(
                        order = order,
                        hideFinancials = hideFinancials,
                        canCheckout = canCheckout,
                        canCancel = canCancel,
                        canAddDishes = canAddDishes,
                        onCheckout = { orderToCheckout = order },
                        onAddDishes = {
                            viewModel.openTableForOrder(
                                tableNumber = order.tableNumber.orEmpty(),
                                existingOrder = order
                            )
                        },
                        onArchiveDelivered = { viewModel.archiveDeliveredOrder(order.id) },
                        onPrintCustomerTicket = { orderForReceipt = order },
                        onPrintKitchenTicket = { viewModel.printOrderTicket(order, kitchenCopy = true) },
                        onRequestCancel = { orderToCancel = order }
                    )
                }
            }
        }
    }

    orderToCheckout?.let { targetOrder ->
        CheckoutDialog(
            title = "Cobrar Pedido #${targetOrder.id.takeLast(6).uppercase()}",
            subtitle = formatOrderTypeLabel(targetOrder.orderType, targetOrder.tableNumber),
            total = targetOrder.total,
            initialCustomerName = targetOrder.customerName,
            isCashShiftOpen = state.cashShift.isOpen,
            hasBillingPermission = state.hasBillingPermission,
            isOffline = state.isOffline,
            isLoading = state.isLoading,
            errorMessage = state.errorMessage,
            ticketSettings = state.ticketSettings,
            fallbackRestaurantName = state.session?.user?.restaurantName.orEmpty().ifBlank { "Komi Restobar" },
            selectedPrinterName = state.selectedPrinterName,
            pairedPrinters = state.pairedPrinters,
            onRefreshPrinters = { viewModel.refreshPairedPrinters() },
            onSelectPrinter = { viewModel.selectPrinter(it) },
            onDismiss = { orderToCheckout = null },
            onLookupDniRuc = { docTypeLookup, numberLookup, cb ->
                viewModel.lookupDniRuc(docTypeLookup, numberLookup, cb)
            },
            onConfirmCheckout = { paymentMethod, cashReceived, docType, custDocType, custDocNum, custDenom, custAddress, refCode, mixedSummary, onSuccess ->
                viewModel.checkoutOrder(
                    orderId = targetOrder.id,
                    paymentMethod = paymentMethod,
                    cashReceived = cashReceived,
                    docType = docType,
                    customerDocType = custDocType,
                    customerDocNumber = custDocNum,
                    customerDenominacion = custDenom,
                    customerAddress = custAddress,
                    referenceCode = refCode,
                    mixedBreakdownSummary = mixedSummary,
                    onSuccess = onSuccess
                )
            },
            onPrintTicket = { completed ->
                viewModel.printOrderTicket(completed, kitchenCopy = false)
            }
        )
    }

    orderForReceipt?.let { targetOrder ->
        ReceiptPreviewDialog(
            order = targetOrder,
            ticketSettings = state.ticketSettings,
            fallbackRestaurantName = state.session?.user?.restaurantName.orEmpty().ifBlank { "Komi Restobar" },
            selectedPrinterName = state.selectedPrinterName,
            pairedPrinters = state.pairedPrinters,
            onRefreshPrinters = { viewModel.refreshPairedPrinters() },
            onSelectPrinter = { viewModel.selectPrinter(it) },
            onPrintTicket = { viewModel.printOrderTicket(targetOrder, kitchenCopy = false) },
            onDismiss = { orderForReceipt = null }
        )
    }

    orderToCancel?.let { targetOrder ->
        AlertDialog(
            onDismissRequest = { orderToCancel = null },
            containerColor = KomiColors.Surface,
            title = {
                Text(
                    text = "Cancelar Pedido",
                    color = KomiColors.OnSurface
                )
            },
            text = {
                Text(
                    text = "¿Seguro que deseas anular el pedido de ${formatOrderTypeLabel(targetOrder.orderType, targetOrder.tableNumber)} por ${formatSoles(targetOrder.total)}?",
                    color = KomiColors.OnSurfaceVariant
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.cancelOrder(targetOrder.id)
                        orderToCancel = null
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Error,
                        contentColor = KomiColors.OnError
                    )
                ) {
                    Text("Sí, Cancelar")
                }
            },
            dismissButton = {
                TextButton(onClick = { orderToCancel = null }) {
                    Text("Volver", color = KomiColors.OnSurfaceVariant)
                }
            }
        )
    }
}

@Composable
private fun OrderListCard(
    order: OrderRecord,
    hideFinancials: Boolean,
    canCheckout: Boolean,
    canCancel: Boolean,
    canAddDishes: Boolean,
    onCheckout: () -> Unit,
    onAddDishes: () -> Unit,
    onArchiveDelivered: () -> Unit,
    onPrintCustomerTicket: () -> Unit,
    onPrintKitchenTicket: () -> Unit,
    onRequestCancel: () -> Unit
) {
    val isPaid = order.paymentStatus.equals("paid", ignoreCase = true)
    val totalUnits = order.items.sumOf { it.quantity }
    val previewItems = order.items.take(3).joinToString(", ") { "${it.quantity}x ${it.title}" } +
        if (order.items.size > 3) " (+${order.items.size - 3} más)" else ""

    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
        border = BorderStroke(1.dp, KomiColors.Outline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = formatOrderTypeLabel(order.orderType, order.tableNumber),
                            style = MaterialTheme.typography.titleMedium,
                            color = KomiColors.OnSurface
                        )
                        Text(
                            text = "#${order.id.takeLast(6).uppercase()}",
                            style = MaterialTheme.typography.labelSmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                        if (order.createdAt.isNotBlank()) {
                            Text(
                                text = formatShortTime(order.createdAt),
                                style = MaterialTheme.typography.labelSmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                    }

                    val customerLabel = order.customerName.ifBlank { "Cliente General" }
                    val waiterPart = if (order.waiterName.isNotBlank()) " • Mozo: ${order.waiterName}" else ""
                    Text(
                        text = "$customerLabel$waiterPart",
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.OnSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (!hideFinancials) {
                    Text(
                        text = formatSoles(order.total),
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (isPaid) KomiColors.Secondary else KomiColors.Primary
                    )
                }
            }

            if (previewItems.isNotBlank()) {
                Text(
                    text = "$totalUnits ${if (totalUnits == 1) "ítem" else "ítems"}: $previewItems",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                StatusPill(
                    text = formatOrderStatusLabel(order.status),
                    color = orderStatusColor(order.status)
                )

                if (!hideFinancials) {
                    if (isPaid) {
                        val method = order.paymentMethod.uppercase(Locale.US).ifBlank { "PAGADO" }
                        val brandColor = paymentMethodBrandColor(order.paymentMethod)
                        androidx.compose.material3.Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = brandColor.copy(alpha = 0.16f),
                            border = BorderStroke(1.dp, brandColor.copy(alpha = 0.4f))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                PaymentMethodBrandIcon(methodKey = order.paymentMethod, size = 14.dp)
                                Text(
                                    text = "Pagado • $method",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = brandColor
                                )
                            }
                        }
                    } else {
                        StatusPill(
                            text = "Por Cobrar",
                            color = KomiColors.Primary
                        )
                    }
                }

                if (order.isPendingSync) {
                    SyncPendingBadge()
                }
            }

            HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.55f))

            var menuExpanded by remember { mutableStateOf(false) }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (!hideFinancials && !isPaid && canCheckout) {
                    Button(
                        onClick = onCheckout,
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Secondary,
                            contentColor = KomiColors.OnSecondary
                        ),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Payments,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Cobrar",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    if (canCancel) {
                        Button(
                            onClick = onRequestCancel,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KomiColors.Error,
                                contentColor = KomiColors.OnError
                            ),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Cancel,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "Anular",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                } else {
                    if (!hideFinancials) {
                        OutlinedButton(
                            onClick = onPrintCustomerTicket,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, KomiColors.Outline),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Print,
                                contentDescription = null,
                                tint = KomiColors.OnSurface,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "Recibo",
                                style = MaterialTheme.typography.labelMedium,
                                color = KomiColors.OnSurface,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                    if (isPaid && !order.archived && !hideFinancials) {
                        Button(
                            onClick = onArchiveDelivered,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KomiColors.Cyan,
                                contentColor = KomiColors.OnPrimary
                            ),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.DoneAll,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "Entregar",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }

                Box {
                    OutlinedButton(
                        onClick = { menuExpanded = true },
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, KomiColors.Outline),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.MoreVert,
                            contentDescription = "Más acciones",
                            tint = KomiColors.OnSurfaceVariant,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                    DropdownMenu(
                        expanded = menuExpanded,
                        onDismissRequest = { menuExpanded = false }
                    ) {
                        if (!hideFinancials && !isPaid) {
                            DropdownMenuItem(
                                text = { Text("Ver Recibo / Ticket") },
                                leadingIcon = { Icon(Icons.Filled.Print, contentDescription = null) },
                                onClick = {
                                    menuExpanded = false
                                    onPrintCustomerTicket()
                                }
                            )
                            if (canAddDishes) {
                                DropdownMenuItem(
                                    text = { Text("Agregar Platos") },
                                    leadingIcon = { Icon(Icons.Filled.Add, contentDescription = null, tint = KomiColors.Primary) },
                                    onClick = {
                                        menuExpanded = false
                                        onAddDishes()
                                    }
                                )
                            }
                            if (canCancel && !canCheckout) {
                                DropdownMenuItem(
                                    text = { Text("Anular Pedido", color = KomiColors.Error) },
                                    leadingIcon = { Icon(Icons.Filled.Cancel, contentDescription = null, tint = KomiColors.Error) },
                                    onClick = {
                                        menuExpanded = false
                                        onRequestCancel()
                                    }
                                )
                            }
                        }
                        DropdownMenuItem(
                            text = { Text("Comanda Cocina") },
                            leadingIcon = { Icon(Icons.Filled.Kitchen, contentDescription = null, tint = KomiColors.Primary) },
                            onClick = {
                                menuExpanded = false
                                onPrintKitchenTicket()
                            }
                        )
                    }
                }
            }
        }
    }
}
