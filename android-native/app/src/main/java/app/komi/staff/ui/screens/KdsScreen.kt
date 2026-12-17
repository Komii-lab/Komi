package app.komi.staff.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Archive
import androidx.compose.material.icons.filled.CheckBox
import androidx.compose.material.icons.filled.CheckBoxOutlineBlank
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Schedule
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
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.OrderLineItem
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.RolePermissions
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.SyncPendingBadge
import app.komi.staff.ui.theme.elapsedMinutesFromIso
import app.komi.staff.ui.theme.formatOrderStatusLabel
import app.komi.staff.ui.theme.formatOrderTypeLabel
import app.komi.staff.ui.theme.orderStatusColor
import app.komi.staff.ui.theme.parseIsoDateMs
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import kotlinx.coroutines.delay
import java.util.Locale

private enum class KdsFilter(val label: String) {
    ALL("Todos"),
    NEW("Nuevos"),
    COOKING("Cocina"),
    READY("Listos")
}

@Composable
fun KdsScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    var filter by remember { mutableStateOf(KdsFilter.ALL) }
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    val canUpdateKds = RolePermissions.canUpdateKds(state.session?.user, state.isImpersonating)

    LaunchedEffect(Unit) {
        while (true) {
            delay(30_000L)
            nowMs = System.currentTimeMillis()
        }
    }

    // Ordenar FIFO: primero los más antiguos (matching Web KDSSection.tsx)
    val kitchenActiveOrders = remember(state.orders) {
        state.orders.filter { order ->
            !order.archived &&
                !order.status.equals("cancelled", ignoreCase = true) &&
                order.items.isNotEmpty() &&
                order.items.any { !it.skipKitchen }
        }.sortedBy { parseIsoDateMs(it.createdAt) ?: Long.MAX_VALUE }
    }

    val newOrders = remember(kitchenActiveOrders) {
        kitchenActiveOrders.filter { it.status.lowercase(Locale.US) in setOf("pending", "confirmed") }
    }
    val cookingOrders = remember(kitchenActiveOrders) {
        kitchenActiveOrders.filter { it.status.equals("preparing", ignoreCase = true) }
    }
    val readyOrders = remember(kitchenActiveOrders) {
        kitchenActiveOrders.filter {
            it.status.equals("served", ignoreCase = true) || it.status.equals("completed", ignoreCase = true)
        }
    }

    val displayedOrders = remember(filter, kitchenActiveOrders, newOrders, cookingOrders, readyOrders) {
        when (filter) {
            KdsFilter.ALL -> kitchenActiveOrders
            KdsFilter.NEW -> newOrders
            KdsFilter.COOKING -> cookingOrders
            KdsFilter.READY -> readyOrders
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Pantalla de Cocina (KDS)",
                    style = MaterialTheme.typography.titleLarge,
                    color = KomiColors.OnSurface
                )
                Text(
                    text = "${newOrders.size + cookingOrders.size} pendientes • ${readyOrders.size} listos",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val counts = mapOf(
                KdsFilter.ALL to kitchenActiveOrders.size,
                KdsFilter.NEW to newOrders.size,
                KdsFilter.COOKING to cookingOrders.size,
                KdsFilter.READY to readyOrders.size
            )
            KdsFilter.entries.forEach { option ->
                val selected = filter == option
                val count = counts[option] ?: 0
                FilterChip(
                    selected = selected,
                    onClick = { filter = option },
                    label = {
                        Text(
                            text = "${option.label} ($count)",
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = KomiColors.Primary.copy(alpha = 0.2f),
                        selectedLabelColor = KomiColors.Primary,
                        containerColor = KomiColors.Surface,
                        labelColor = KomiColors.OnSurfaceVariant
                    )
                )
            }
        }

        if (displayedOrders.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.Kitchen,
                title = "Cocina al día",
                subtitle = when (filter) {
                    KdsFilter.NEW -> "No hay comandas nuevas."
                    KdsFilter.COOKING -> "No hay platos preparándose ahora."
                    KdsFilter.READY -> "No hay órdenes listas por entregar."
                    KdsFilter.ALL -> "No hay comandas pendientes de preparación."
                },
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(bottom = 14.dp)
            ) {
                items(displayedOrders, key = { it.id }) { order ->
                    KdsOrderCard(
                        order = order,
                        nowMs = nowMs,
                        canUpdateKds = canUpdateKds,
                        onToggleItemReady = { idx ->
                            viewModel.toggleOrderItemReady(order.id, idx)
                        },
                        onMarkPreparing = {
                            viewModel.updateOrderStatus(order.id, "preparing")
                        },
                        onMarkServed = {
                            viewModel.updateOrderStatus(order.id, "served")
                        },
                        onArchiveOrder = {
                            viewModel.archiveDeliveredOrder(order.id)
                        },
                        onReturnToKitchen = {
                            viewModel.updateOrderStatus(order.id, "preparing")
                        },
                        onPrintKitchenTicket = {
                            viewModel.printOrderTicket(order, kitchenCopy = true)
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun KdsOrderCard(
    order: OrderRecord,
    nowMs: Long,
    canUpdateKds: Boolean,
    onToggleItemReady: (Int) -> Unit,
    onMarkPreparing: () -> Unit,
    onMarkServed: () -> Unit,
    onArchiveOrder: () -> Unit,
    onReturnToKitchen: () -> Unit,
    onPrintKitchenTicket: () -> Unit
) {
    val statusColor = orderStatusColor(order.status)
    val elapsedMins = elapsedMinutesFromIso(order.createdAt, nowMs)
    val elapsedColor = when {
        elapsedMins == null -> KomiColors.OnSurfaceVariant
        elapsedMins >= 20 -> KomiColors.Error
        elapsedMins >= 10 -> KomiColors.Primary
        else -> KomiColors.Secondary
    }
    val shortCode = order.id.takeLast(6).uppercase()
    val isPreparing = order.status.equals("preparing", ignoreCase = true)
    val isServed = order.status.equals("served", ignoreCase = true)

    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
        border = BorderStroke(1.5.dp, statusColor.copy(alpha = 0.55f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Header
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
                            style = MaterialTheme.typography.titleLarge,
                            color = KomiColors.OnSurface
                        )
                        Text(
                            text = "#$shortCode",
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.OnSurfaceVariant
                        )
                    }
                    val metaParts = buildList {
                        add(order.orderType.uppercase())
                        if (order.waiterName.isNotBlank()) add("Mozo: ${order.waiterName}")
                        if (order.customerName.isNotBlank()) add(order.customerName)
                    }
                    Text(
                        text = metaParts.joinToString(" • "),
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.OnSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Column(
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    StatusPill(
                        text = formatOrderStatusLabel(order.status),
                        color = statusColor
                    )
                    if (elapsedMins != null) {
                        StatusPill(
                            text = if (elapsedMins == 0) "Ahora" else "${elapsedMins}m",
                            color = elapsedColor,
                            icon = Icons.Filled.Schedule
                        )
                    }
                }
            }

            if (order.isPendingSync) {
                SyncPendingBadge()
            }

            if (order.notes.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = KomiColors.Primary.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.4f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "Nota: ${order.notes}",
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.Primary,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }

            HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.6f))

            // Interactive Line Items (only editable when preparing & not skipKitchen, matching Web)
            if (order.items.isEmpty()) {
                Text(
                    text = "Sin ítems detallados en esta orden.",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
            } else {
                val kitchenItems = order.items.mapIndexedNotNull { idx, it -> if (!it.skipKitchen) idx to it else null }
                val readyCount = kitchenItems.count { it.second.ready }
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (kitchenItems.isNotEmpty()) {
                        Text(
                            text = "$readyCount/${kitchenItems.size} listos",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = if (readyCount == kitchenItems.size) KomiColors.Secondary else KomiColors.OnSurfaceVariant
                        )
                    }
                    order.items.forEachIndexed { idx, item ->
                        KdsLineItemRow(
                            item = item,
                            canToggle = canUpdateKds && !isServed && !item.skipKitchen,
                            onToggle = { onToggleItemReady(idx) }
                        )
                    }
                }
            }

            HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.6f))

            // Action Buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (!isPreparing && !isServed) {
                    Button(
                        onClick = onMarkPreparing,
                        enabled = canUpdateKds,
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Cyan,
                            contentColor = KomiColors.OnPrimary,
                            disabledContainerColor = KomiColors.SurfaceVariant,
                            disabledContentColor = KomiColors.OnSurfaceVariant
                        ),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1.1f)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.PlayArrow,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Iniciar Cocina",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                } else if (isPreparing) {
                    Button(
                        onClick = onMarkServed,
                        enabled = canUpdateKds,
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Secondary,
                            contentColor = KomiColors.OnSecondary,
                            disabledContainerColor = KomiColors.SurfaceVariant,
                            disabledContentColor = KomiColors.OnSurfaceVariant
                        ),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1.1f)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.DoneAll,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Marcar Listo",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                } else {
                    OutlinedButton(
                        onClick = onReturnToKitchen,
                        enabled = canUpdateKds,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.5f)),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(
                            text = "Devolver",
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.Primary,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }
                    Button(
                        onClick = onArchiveOrder,
                        enabled = canUpdateKds,
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.SurfaceVariant,
                            contentColor = KomiColors.OnSurface
                        ),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1.1f)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Archive,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Archivar",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                OutlinedButton(
                    onClick = onPrintKitchenTicket,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, KomiColors.Outline),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Print,
                        contentDescription = "Imprimir comanda",
                        tint = KomiColors.OnSurface,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "Comanda",
                        style = MaterialTheme.typography.labelMedium,
                        color = KomiColors.OnSurface
                    )
                }
            }
        }
    }
}

@Composable
private fun KdsLineItemRow(
    item: OrderLineItem,
    canToggle: Boolean,
    onToggle: () -> Unit
) {
    val bgColor = when {
        item.ready -> KomiColors.Secondary.copy(alpha = 0.14f)
        item.skipKitchen -> KomiColors.SurfaceVariant.copy(alpha = 0.55f)
        else -> KomiColors.SurfaceVariant
    }
    val borderColor = when {
        item.ready -> KomiColors.Secondary.copy(alpha = 0.5f)
        item.skipKitchen -> KomiColors.Outline.copy(alpha = 0.5f)
        else -> KomiColors.Outline
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (canToggle) Modifier.clickable(onClick = onToggle) else Modifier),
        shape = RoundedCornerShape(10.dp),
        color = bgColor,
        border = BorderStroke(1.dp, borderColor)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = if (item.ready) Icons.Filled.CheckBox else Icons.Filled.CheckBoxOutlineBlank,
                contentDescription = if (item.ready) "Listo" else "Marcar listo",
                tint = if (item.ready) KomiColors.Secondary else KomiColors.OnSurfaceVariant,
                modifier = Modifier.size(20.dp)
            )

            Surface(
                shape = RoundedCornerShape(6.dp),
                color = if (item.ready) KomiColors.Secondary.copy(alpha = 0.25f) else KomiColors.Primary.copy(alpha = 0.2f)
            ) {
                Text(
                    text = "${item.quantity}x",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = if (item.ready) KomiColors.Secondary else KomiColors.Primary,
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                )
            }

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = item.title,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = if (item.ready) KomiColors.OnSurfaceVariant else KomiColors.OnSurface,
                    textDecoration = if (item.ready) TextDecoration.LineThrough else TextDecoration.None
                )
                if (item.notes.isNotBlank()) {
                    Text(
                        text = item.notes,
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.Primary
                    )
                }
            }

            if (item.skipKitchen) {
                StatusPill(text = "Barra / Directo", color = KomiColors.OnSurfaceVariant)
            } else if (item.takeaway) {
                StatusPill(text = "Llevar", color = KomiColors.Cyan)
            }
        }
    }
}
