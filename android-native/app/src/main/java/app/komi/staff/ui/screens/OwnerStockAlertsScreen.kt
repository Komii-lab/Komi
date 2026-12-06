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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.ProductItem
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.util.Locale

private enum class StockAlertFilter(val label: String) {
    ALL("Todos"),
    OUT_OF_STOCK("Agotados"),
    LOW_STOCK("Stock Bajo (1–5)")
}

@Composable
fun OwnerStockAlertsScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    var selectedFilter by remember { mutableStateOf(StockAlertFilter.ALL) }
    var restockTarget by remember { mutableStateOf<ProductItem?>(null) }

    val alertProducts = remember(state.products) {
        state.products
            .filter { it.trackStock && (it.stock ?: 0.0) <= 5.0 }
            .sortedWith(
                compareBy<ProductItem> { it.stock ?: 0.0 }
                    .thenBy { it.title.lowercase(Locale.US) }
            )
    }

    val outOfStockCount = remember(alertProducts) {
        alertProducts.count { (it.stock ?: 0.0) <= 0.0 }
    }
    val lowStockCount = remember(alertProducts) {
        alertProducts.count { (it.stock ?: 0.0) > 0.0 }
    }

    val filteredProducts = remember(alertProducts, selectedFilter) {
        when (selectedFilter) {
            StockAlertFilter.ALL -> alertProducts
            StockAlertFilter.OUT_OF_STOCK -> alertProducts.filter { (it.stock ?: 0.0) <= 0.0 }
            StockAlertFilter.LOW_STOCK -> alertProducts.filter { (it.stock ?: 0.0) > 0.0 }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Column {
            Text(
                text = "Alertas de Stock",
                style = MaterialTheme.typography.titleLarge,
                color = KomiColors.OnSurface
            )
            Text(
                text = if (alertProducts.isEmpty()) {
                    "Sin productos críticos en inventario"
                } else {
                    "${alertProducts.size} productos con stock ≤ 5 unidades"
                },
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant
            )
        }

        // Summary chips: Agotados (rose) and Stock Bajo (amber)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val counts = mapOf(
                StockAlertFilter.ALL to alertProducts.size,
                StockAlertFilter.OUT_OF_STOCK to outOfStockCount,
                StockAlertFilter.LOW_STOCK to lowStockCount
            )
            StockAlertFilter.entries.forEach { filter ->
                val count = counts[filter] ?: 0
                val selected = selectedFilter == filter
                val chipColor = when (filter) {
                    StockAlertFilter.ALL -> KomiColors.Cyan
                    StockAlertFilter.OUT_OF_STOCK -> KomiColors.Error
                    StockAlertFilter.LOW_STOCK -> KomiColors.Primary
                }
                FilterChip(
                    selected = selected,
                    onClick = { selectedFilter = filter },
                    label = { Text("${filter.label} ($count)") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = chipColor.copy(alpha = 0.22f),
                        selectedLabelColor = chipColor,
                        containerColor = KomiColors.Surface,
                        labelColor = chipColor.copy(alpha = 0.85f)
                    )
                )
            }
        }

        if (alertProducts.isEmpty()) {
            val hasTrackedProducts = state.products.any { it.trackStock }
            KomiEmptyState(
                icon = Icons.Filled.Inventory2,
                title = "Inventario bien abastecido",
                subtitle = if (hasTrackedProducts) {
                    "Todos los productos con control de stock tienen más de 5 unidades disponibles."
                } else {
                    "Activa 'Controlar stock' en tus productos desde Carta para monitorear alertas aquí."
                },
                modifier = Modifier.weight(1f)
            )
        } else if (filteredProducts.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.Inventory2,
                title = "Sin alertas en esta categoría",
                subtitle = "Selecciona 'Todos' para revisar las alertas restantes.",
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 16.dp)
            ) {
                items(filteredProducts, key = { it.id }) { product ->
                    StockAlertCard(
                        product = product,
                        onQuickAddTen = {
                            val current = (product.stock ?: 0.0).coerceAtLeast(0.0)
                            viewModel.updateProductDetails(
                                product = product,
                                newPrice = product.price,
                                newStock = current + 10.0,
                                trackStock = true
                            )
                        },
                        onOpenRestock = { restockTarget = product }
                    )
                }
            }
        }
    }

    restockTarget?.let { target ->
        RestockProductDialog(
            product = target,
            onDismiss = { restockTarget = null },
            onConfirm = { newStock ->
                viewModel.updateProductDetails(
                    product = target,
                    newPrice = target.price,
                    newStock = newStock,
                    trackStock = true
                )
                restockTarget = null
            }
        )
    }
}

@Composable
private fun StockAlertCard(
    product: ProductItem,
    onQuickAddTen: () -> Unit,
    onOpenRestock: () -> Unit
) {
    val currentStock = product.stock ?: 0.0
    val isOut = currentStock <= 0.0
    val severityColor = if (isOut) KomiColors.Error else KomiColors.Primary
    val stockBadgeText = if (isOut) {
        "Agotado • 0"
    } else {
        "Stock bajo • ${formatAlertStock(currentStock)}"
    }

    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
        border = BorderStroke(1.2.dp, severityColor.copy(alpha = 0.55f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = product.title,
                        style = MaterialTheme.typography.titleMedium,
                        color = KomiColors.OnSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        StatusPill(
                            text = product.categoryName.ifBlank { "General" },
                            color = KomiColors.Cyan
                        )
                        Text(
                            text = formatSoles(product.price),
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.OnSurfaceVariant
                        )
                        if (!product.isActive) {
                            StatusPill(text = "Inactivo", color = KomiColors.OnSurfaceVariant)
                        }
                    }
                }

                Spacer(modifier = Modifier.width(8.dp))

                StatusPill(
                    text = stockBadgeText,
                    color = severityColor,
                    icon = Icons.Filled.Warning
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onQuickAddTen,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, KomiColors.Secondary),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Add,
                        contentDescription = null,
                        tint = KomiColors.Secondary,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "+10",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = KomiColors.Secondary
                    )
                }

                Button(
                    onClick = onOpenRestock,
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Primary,
                        contentColor = KomiColors.OnPrimary
                    ),
                    modifier = Modifier.weight(1.4f)
                ) {
                    Text(
                        text = "Reponer",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}

@Composable
private fun RestockProductDialog(
    product: ProductItem,
    onDismiss: () -> Unit,
    onConfirm: (newStock: Double) -> Unit
) {
    val current = (product.stock ?: 0.0).coerceAtLeast(0.0)
    var stockInput by remember(product.id) {
        mutableStateOf(formatAlertStock(current + 10.0))
    }

    val parsedStock = stockInput.replace(',', '.').trim().toDoubleOrNull()
    val isValid = parsedStock != null && parsedStock >= 0.0

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KomiColors.Surface,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = "Reponer Stock",
                    color = KomiColors.OnSurface
                )
                Text(
                    text = product.title,
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.Primary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = KomiColors.SurfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Stock actual",
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                        Text(
                            text = formatAlertStock(current),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = if (current <= 0.0) KomiColors.Error else KomiColors.Primary
                        )
                    }
                }

                OutlinedTextField(
                    value = stockInput,
                    onValueChange = { stockInput = it },
                    label = { Text("Nuevo stock total") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = KomiColors.Primary,
                        unfocusedBorderColor = KomiColors.Outline,
                        focusedLabelColor = KomiColors.Primary,
                        unfocusedLabelColor = KomiColors.OnSurfaceVariant,
                        cursorColor = KomiColors.Primary,
                        focusedContainerColor = KomiColors.SurfaceVariant,
                        unfocusedContainerColor = KomiColors.SurfaceVariant,
                        focusedTextColor = KomiColors.OnSurface,
                        unfocusedTextColor = KomiColors.OnSurface
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(5, 10, 25, 50).forEach { increment ->
                        OutlinedButton(
                            onClick = {
                                val base = (stockInput.replace(',', '.').trim().toDoubleOrNull() ?: current)
                                    .coerceAtLeast(0.0)
                                stockInput = formatAlertStock(base + increment)
                            },
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, KomiColors.Outline),
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 6.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(
                                text = "+$increment",
                                style = MaterialTheme.typography.labelSmall,
                                color = KomiColors.Primary
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val safeStock = parsedStock ?: return@Button
                    onConfirm(safeStock.coerceAtLeast(0.0))
                },
                enabled = isValid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Primary,
                    contentColor = KomiColors.OnPrimary
                )
            ) {
                Text("Actualizar Stock", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = KomiColors.OnSurfaceVariant)
            }
        }
    )
}

private fun formatAlertStock(stock: Double): String {
    return if (stock % 1.0 == 0.0) {
        stock.toInt().toString()
    } else {
        String.format(Locale.US, "%.1f", stock)
    }
}
