package app.komi.staff.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import app.komi.staff.ui.components.CheckoutDialog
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
    var selectedTab by remember { mutableStateOf(OrdersFilterTab.ACTIVE) }
    var orderToCheckout by remember { mutableStateOf<OrderRecord?>(null) }
    var orderToCancel by remember { mutableStateOf<OrderRecord?>(null) }

    val nonCancelledOrders = remember(state.orders) {
        state.orders.filter { !it.status.equals("cancelled", ignoreCase = true) }
    }

    val activeList = remember(nonCancelledOrders) {
        nonCancelledOrders.filter { !it.archived }
    }
    val unpaidList = remember(activeList) {
        activeList.filter { !it.paymentStatus.equals("paid", ignoreCase = true) }
    }
    val paidList = remember(nonCancelledOrders) {
        nonCancelledOrders.filter { it.paymentStatus.equals("paid", ignoreCase = true) }
    }

    val filteredOrders = when (selectedTab) {
        OrdersFilterTab.ACTIVE -> activeList
        OrdersFilterTab.UNPAID -> unpaidList
        OrdersFilterTab.PAID -> paidList
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Column {
            Text(
                text = "Pedidos y Cuentas",
                style = MaterialTheme.typography.titleLarge,
                color = KomiColors.OnSurface
            )
            Text(
                text = "${unpaidList.size} por cobrar • ${paidList.size} cobrados",
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val counts = mapOf(
                OrdersFilterTab.ACTIVE to activeList.size,
                OrdersFilterTab.UNPAID to unpaidList.size,
                OrdersFilterTab.PAID to paidList.size
            )
            OrdersFilterTab.entries.forEach { tab ->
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
                        onCheckout = { orderToCheckout = order },
                        onPrintCustomerTicket = { viewModel.printOrderTicket(order, kitchenCopy = false) },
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
            onDismiss = { orderToCheckout = null },
            onConfirmCheckout = { paymentMethod, cashReceived, docType, custDocType, custDocNum, custDenom, custAddress, onSuccess ->
                viewModel.checkoutOrder(
                    orderId = targetOrder.id,
                    paymentMethod = paymentMethod,
                    cashReceived = cashReceived,
                    docType = docType,
                    customerDocType = custDocType,
                    customerDocNumber = custDocNum,
                    customerDenominacion = custDenom,
                    customerAddress = custAddress,
                    onSuccess = onSuccess
                )
            },
            onPrintTicket = { completed ->
                viewModel.printOrderTicket(completed, kitchenCopy = false)
            }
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
    onCheckout: () -> Unit,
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

                Text(
                    text = formatSoles(order.total),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (isPaid) KomiColors.Secondary else KomiColors.Primary
                )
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

                if (isPaid) {
                    val method = order.paymentMethod.uppercase(Locale.US).ifBlank { "PAGADO" }
                    StatusPill(
                        text = "Pagado • $method",
                        color = KomiColors.Secondary
                    )
                } else {
                    StatusPill(
                        text = "Por Cobrar",
                        color = KomiColors.Primary
                    )
                }

                if (order.isPendingSync) {
                    SyncPendingBadge()
                }
            }

            HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.55f))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                if (!isPaid) {
                    Button(
                        onClick = onCheckout,
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Secondary,
                            contentColor = KomiColors.OnSecondary
                        ),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1.1f)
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
                }

                OutlinedButton(
                    onClick = onPrintCustomerTicket,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, KomiColors.Outline),
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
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
                        text = "Ticket",
                        style = MaterialTheme.typography.labelSmall,
                        color = KomiColors.OnSurface
                    )
                }

                OutlinedButton(
                    onClick = onPrintKitchenTicket,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, KomiColors.Outline),
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Kitchen,
                        contentDescription = null,
                        tint = KomiColors.Primary,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "Cocina",
                        style = MaterialTheme.typography.labelSmall,
                        color = KomiColors.Primary
                    )
                }

                if (!isPaid) {
                    OutlinedButton(
                        onClick = onRequestCancel,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, KomiColors.Error.copy(alpha = 0.55f)),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Cancel,
                            contentDescription = "Cancelar pedido",
                            tint = KomiColors.Error,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
        }
    }
}
