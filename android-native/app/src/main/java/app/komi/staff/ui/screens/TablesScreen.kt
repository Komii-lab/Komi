package app.komi.staff.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.TableRestaurant
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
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
    var searchQuery by remember { mutableStateOf("") }
    var filterMenuExpanded by remember { mutableStateOf(false) }
    var activeTab by remember { mutableStateOf(0) } // 0 = Salón Principal, 1 = Para Llevar

    val takeawayOrders = remember(state.orders, searchQuery) {
        val q = searchQuery.trim().lowercase()
        state.orders.filter { ord ->
            !ord.archived &&
                ord.status != "cancelled" &&
                ord.paymentStatus != "paid" &&
                ord.orderType != "mesa" &&
                (q.isEmpty() ||
                    ord.customerName.lowercase().contains(q) ||
                    ord.customerPhone.lowercase().contains(q) ||
                    ord.items.any { it.title.lowercase().contains(q) })
        }
    }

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

    val filteredModels = remember(tableModels, selectedFilter, searchQuery) {
        val byStatus = when (selectedFilter) {
            TableFilter.ALL -> tableModels
            TableFilter.FREE -> tableModels.filter { it.status == TableVisualStatus.FREE }
            TableFilter.BUSY -> tableModels.filter { it.activeOrder != null }
            TableFilter.KITCHEN -> tableModels.filter {
                it.activeOrder?.status in listOf("pending", "confirmed", "preparing")
            }
        }
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) {
            byStatus
        } else {
            byStatus.filter { model ->
                val ord = model.activeOrder
                model.table.number.lowercase().contains(q) ||
                    "mesa ${model.table.number.lowercase()}".contains(q) ||
                    (ord?.customerName?.lowercase()?.contains(q) == true) ||
                    (ord?.customerPhone?.lowercase()?.contains(q) == true) ||
                    (ord?.items?.any { it.title.lowercase().contains(q) } == true)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {

        // Buscador global (mesa, cliente o plato) + selector compacto de disponibilidad
        val counts = mapOf(
            TableFilter.ALL to tableModels.size,
            TableFilter.FREE to freeCount,
            TableFilter.BUSY to occupiedCount,
            TableFilter.KITCHEN to kitchenCount
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = {
                    Text(
                        "Buscar mesa, cliente o plato...",
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Filled.Search,
                        contentDescription = null,
                        tint = KomiColors.OnSurfaceVariant
                    )
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { searchQuery = "" }) {
                            Icon(
                                imageVector = Icons.Filled.Close,
                                contentDescription = "Limpiar",
                                tint = KomiColors.OnSurfaceVariant
                            )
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
                modifier = Modifier.weight(1f)
            )

            Box {
                val activeColor = when (selectedFilter) {
                    TableFilter.FREE -> KomiColors.Secondary
                    TableFilter.BUSY -> KomiColors.Primary
                    TableFilter.KITCHEN -> KomiColors.Cyan
                    TableFilter.ALL -> KomiColors.OnSurface
                }
                Surface(
                    onClick = { filterMenuExpanded = true },
                    shape = RoundedCornerShape(12.dp),
                    color = KomiColors.Surface,
                    border = BorderStroke(
                        1.dp,
                        if (selectedFilter == TableFilter.ALL) KomiColors.Outline else activeColor.copy(alpha = 0.55f)
                    )
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "${selectedFilter.label} (${counts[selectedFilter] ?: 0})",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = activeColor,
                            maxLines = 1
                        )
                        Icon(
                            imageVector = Icons.Filled.ExpandMore,
                            contentDescription = "Filtrar disponibilidad",
                            tint = activeColor,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                DropdownMenu(
                    expanded = filterMenuExpanded,
                    onDismissRequest = { filterMenuExpanded = false }
                ) {
                    TableFilter.entries.forEach { filter ->
                        val count = counts[filter] ?: 0
                        DropdownMenuItem(
                            text = {
                                Text(
                                    text = "${filter.label} ($count)",
                                    fontWeight = if (selectedFilter == filter) FontWeight.Bold else FontWeight.Normal
                                )
                            },
                            onClick = {
                                selectedFilter = filter
                                filterMenuExpanded = false
                            }
                        )
                    }
                }
            }
        }

        // Pestañas subrayadas: Salón Principal | Para Llevar (como web móvil)
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            listOf(
                0 to "Salón Principal (${filteredModels.size})",
                1 to "Para Llevar (${takeawayOrders.size})"
            ).forEach { (idx, label) ->
                val isSelected = activeTab == idx
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clickable { activeTab = idx },
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) KomiColors.Primary else KomiColors.OnSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(vertical = 8.dp)
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.dp)
                            .background(if (isSelected) KomiColors.Primary else KomiColors.Outline.copy(alpha = 0.5f))
                    )
                }
            }
        }

        if (activeTab == 1) {
            if (canCreateTakeaway) {
                Button(
                    onClick = { viewModel.startTakeawayOrder() },
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Primary,
                        contentColor = KomiColors.OnPrimary
                    ),
                    modifier = Modifier.fillMaxWidth().height(44.dp)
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

            if (takeawayOrders.isEmpty()) {
                KomiEmptyState(
                    icon = Icons.Filled.ShoppingBag,
                    title = "No hay pedidos para llevar activos",
                    subtitle = "Genera uno nuevo con el botón superior.",
                    modifier = Modifier.weight(1f)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 12.dp)
                ) {
                    items(takeawayOrders, key = { it.id }) { ord ->
                        Card(
                            onClick = {
                                if (canCreateOrders) {
                                    viewModel.openTableForOrder(
                                        tableNumber = ord.tableNumber.orEmpty(),
                                        existingOrder = ord
                                    )
                                }
                            },
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                            border = BorderStroke(1.dp, KomiColors.Outline)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = ord.customerName.ifBlank { "Para Llevar" },
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = KomiColors.OnSurface
                                    )
                                    Text(
                                        text = "${ord.items.sumOf { it.quantity }} prod. • ${ord.orderType.uppercase()}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = KomiColors.OnSurfaceVariant
                                    )
                                }
                                Text(
                                    text = formatSoles(ord.total),
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Black,
                                    color = KomiColors.Primary
                                )
                            }
                        }
                    }
                }
            }
        } else if (filteredModels.isEmpty()) {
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
