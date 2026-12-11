package app.komi.staff.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.TableRestaurant
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.RestaurantTable
import app.komi.staff.data.RolePermissions
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.SyncPendingBadge
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState

private enum class TableFilter(val label: String) {
    ALL("Todas"),
    FREE("Libres"),
    BUSY("Ocupadas"),
    KITCHEN("En Cocina")
}

private enum class TableVisualStatus(val label: String, val color: Color) {
    FREE("Libre", KomiColors.Secondary),
    OCCUPIED("Ocupada", KomiColors.Primary),
    READY("Listo", KomiColors.Cyan)
}

private data class TableCardModel(
    val table: RestaurantTable,
    val activeOrder: OrderRecord?,
    val status: TableVisualStatus
)

@Composable
fun TablesScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    val user = state.session?.user
    val canCreateTakeaway = RolePermissions.canCreateTakeaway(user, state.isImpersonating)
    val canCreateOrders = RolePermissions.canCreateOrders(user, state.isImpersonating)

    var selectedFilter by remember { mutableStateOf(TableFilter.ALL) }

    val activeTables = remember(state.tables) {
        val enabled = state.tables.filter { it.isActive }
        enabled.ifEmpty { state.tables }
    }

    val activeTableOrders = remember(state.orders) {
        state.orders
            .filter { !it.archived && it.status != "cancelled" && it.paymentStatus != "paid" && it.orderType == "mesa" }
            .associateBy { it.tableNumber?.trim().orEmpty() }
    }

    val tableModels = remember(activeTables, activeTableOrders) {
        activeTables.map { table ->
            val order = activeTableOrders[table.number.trim()]
            val visualStatus = when {
                order == null -> TableVisualStatus.FREE
                order.status.equals("served", ignoreCase = true) -> TableVisualStatus.READY
                else -> TableVisualStatus.OCCUPIED
            }
            TableCardModel(table = table, activeOrder = order, status = visualStatus)
        }
    }

    val freeCount = tableModels.count { it.status == TableVisualStatus.FREE }
    val occupiedCount = tableModels.count { it.activeOrder != null }
    val kitchenCount = tableModels.count {
        it.activeOrder?.status in listOf("pending", "confirmed", "preparing")
    }

    val filteredModels = remember(tableModels, selectedFilter) {
        when (selectedFilter) {
            TableFilter.ALL -> tableModels
            TableFilter.FREE -> tableModels.filter { it.status == TableVisualStatus.FREE }
            TableFilter.BUSY -> tableModels.filter { it.activeOrder != null }
            TableFilter.KITCHEN -> tableModels.filter {
                it.activeOrder?.status in listOf("pending", "confirmed", "preparing")
            }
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
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Salón y Mesas",
                    style = MaterialTheme.typography.titleLarge,
                    color = KomiColors.OnSurface
                )
                Text(
                    text = "${activeTables.size} mesas configuradas",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
            }

            if (canCreateTakeaway) {
                Button(
                    onClick = { viewModel.startTakeawayOrder() },
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Primary,
                        contentColor = KomiColors.OnPrimary
                    ),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.ShoppingBag,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Nuevo Para Llevar",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        // Summary filter chips
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val counts = mapOf(
                TableFilter.ALL to tableModels.size,
                TableFilter.FREE to freeCount,
                TableFilter.BUSY to occupiedCount,
                TableFilter.KITCHEN to kitchenCount
            )
            TableFilter.entries.forEach { filter ->
                val count = counts[filter] ?: 0
                val selected = selectedFilter == filter
                val chipColor = when (filter) {
                    TableFilter.FREE -> KomiColors.Secondary
                    TableFilter.BUSY -> KomiColors.Primary
                    TableFilter.KITCHEN -> KomiColors.Cyan
                    TableFilter.ALL -> KomiColors.Primary
                }
                FilterChip(
                    selected = selected,
                    onClick = { selectedFilter = filter },
                    label = { Text("${filter.label} ($count)") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = chipColor.copy(alpha = 0.2f),
                        selectedLabelColor = chipColor,
                        containerColor = KomiColors.Surface,
                        labelColor = KomiColors.OnSurfaceVariant
                    )
                )
            }
        }

        if (filteredModels.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.TableRestaurant,
                title = "Sin mesas para mostrar",
                subtitle = if (activeTables.isEmpty()) {
                    "No se encontraron mesas registradas en este local."
                } else {
                    "No hay mesas que coincidan con el filtro seleccionado."
                },
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyVerticalGrid(
                columns = GridCells.Adaptive(minSize = 156.dp),
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 12.dp)
            ) {
                items(filteredModels, key = { it.table.id }) { model ->
                    TableGridCard(
                        model = model,
                        onClick = {
                            if (canCreateOrders) {
                                viewModel.openTableForOrder(
                                    tableNumber = model.table.number,
                                    existingOrder = model.activeOrder
                                )
                            }
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun TableGridCard(
    model: TableCardModel,
    onClick: () -> Unit
) {
    val statusColor = model.status.color
    val order = model.activeOrder

    Card(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (order != null) {
                KomiColors.Surface
            } else {
                KomiColors.Surface.copy(alpha = 0.85f)
            }
        ),
        border = BorderStroke(
            width = if (order != null) 1.5.dp else 1.dp,
            color = if (order != null) statusColor.copy(alpha = 0.65f) else KomiColors.Outline
        ),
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
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = model.table.label.ifBlank { "Mesa ${model.table.number}" },
                    style = MaterialTheme.typography.titleMedium,
                    color = KomiColors.OnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Spacer(modifier = Modifier.width(6.dp))
                StatusPill(text = model.status.label, color = statusColor)
            }

            Text(
                text = "${model.table.zone} • ${model.table.capacity} pers.",
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            if (order != null) {
                val itemsCount = order.items.sumOf { it.quantity }
                Text(
                    text = formatSoles(order.total),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = statusColor
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "$itemsCount ${if (itemsCount == 1) "ítem" else "ítems"}",
                        style = MaterialTheme.typography.labelSmall,
                        color = KomiColors.OnSurfaceVariant
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Person,
                            contentDescription = null,
                            tint = KomiColors.OnSurfaceVariant,
                            modifier = Modifier.size(13.dp)
                        )
                        Text(
                            text = order.waiterName.ifBlank { "Staff" },
                            style = MaterialTheme.typography.labelSmall,
                            color = KomiColors.OnSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                if (order.isPendingSync) {
                    SyncPendingBadge()
                }
            } else {
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Add,
                        contentDescription = null,
                        tint = KomiColors.Secondary,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Tocar para abrir comanda",
                        style = MaterialTheme.typography.labelSmall,
                        color = KomiColors.Secondary
                    )
                }
            }
        }
    }
}
