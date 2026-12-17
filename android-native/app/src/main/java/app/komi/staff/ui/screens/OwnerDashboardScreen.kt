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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PointOfSale
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.komi.staff.data.PaymentMethodSummary
import app.komi.staff.data.RolePermissions
import app.komi.staff.ui.components.PaymentMethodBrandIcon
import app.komi.staff.ui.components.paymentMethodBrandColor
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.AppSection
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.util.Locale

private data class OwnerQuickShortcut(
    val label: String,
    val section: AppSection,
    val icon: ImageVector,
    val accent: Color
)

private val ownerShortcuts = listOf(
    OwnerQuickShortcut("POS", AppSection.POS, Icons.Filled.PointOfSale, KomiColors.Primary),
    OwnerQuickShortcut("Cocina KDS", AppSection.KDS, Icons.Filled.Kitchen, KomiColors.Cyan),
    OwnerQuickShortcut("Pedidos", AppSection.ORDERS, Icons.AutoMirrored.Filled.ReceiptLong, KomiColors.BlueCard),
    OwnerQuickShortcut("Carta", AppSection.OWNER_PRODUCTS, Icons.Filled.RestaurantMenu, KomiColors.Secondary),
    OwnerQuickShortcut("Stock", AppSection.OWNER_STOCK, Icons.Filled.Inventory2, KomiColors.Error),
    OwnerQuickShortcut("Caja", AppSection.CASH, Icons.Filled.AccountBalanceWallet, KomiColors.PurpleYape)
)

@Composable
fun OwnerDashboardScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    val snapshot = state.cashShift
    val summary = snapshot.summary

    val digitalPayments = remember(snapshot.paymentMethods) {
        snapshot.paymentMethods.filter { !it.key.equals("efectivo", ignoreCase = true) }
    }
    val digitalTotal = remember(digitalPayments) {
        digitalPayments.sumOf { it.amount }
    }
    val digitalCount = remember(digitalPayments) {
        digitalPayments.sumOf { it.count }
    }
    val activeOrdersCount = remember(state.orders) {
        state.orders.count { !it.archived && !it.status.equals("cancelled", ignoreCase = true) }
    }
    val lowStockProducts = remember(state.products) {
        state.products.filter { it.isActive && it.trackStock && (it.stock ?: 0.0) <= 5.0 }
    }
    val outOfStockCount = remember(lowStockProducts) {
        lowStockProducts.count { (it.stock ?: 0.0) <= 0.0 }
    }
    val lowOnlyCount = lowStockProducts.size - outOfStockCount
    val totalMethodAmount = remember(snapshot.paymentMethods) {
        snapshot.paymentMethods.sumOf { it.amount }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Hero Card: Total Vendido Hoy
        item {
            val shiftColor = if (snapshot.isOpen) KomiColors.Secondary else KomiColors.Error
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                border = BorderStroke(1.5.dp, KomiColors.Primary.copy(alpha = 0.5f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Total Vendido Hoy",
                                style = MaterialTheme.typography.labelMedium,
                                color = KomiColors.OnSurfaceVariant
                            )
                            val restaurantName = state.session?.user?.restaurantName.orEmpty()
                            if (restaurantName.isNotBlank()) {
                                Text(
                                    text = restaurantName,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KomiColors.OnSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        StatusPill(
                            text = if (snapshot.isOpen) "Caja Abierta" else "Cerrada",
                            color = shiftColor,
                            icon = if (snapshot.isOpen) Icons.Filled.CheckCircle else Icons.Filled.Lock
                        )
                    }

                    Text(
                        text = formatSoles(summary.totalSales),
                        fontSize = 32.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = KomiColors.Primary
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Schedule,
                                contentDescription = null,
                                tint = if (snapshot.isOpen) KomiColors.Primary else KomiColors.OnSurfaceVariant,
                                modifier = Modifier.size(15.dp)
                            )
                            val durationText = if (snapshot.isOpen) {
                                val cashier = snapshot.activeShift?.cashierName?.takeIf { it.isNotBlank() }
                                val timeLabel = "${summary.hoursActive}h ${summary.minsActive}m activo"
                                if (cashier != null) "$timeLabel • $cashier" else timeLabel
                            } else {
                                "Sin turno de caja activo"
                            }
                            Text(
                                text = durationText,
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        if (state.pendingSyncCount > 0) {
                            StatusPill(
                                text = "${state.pendingSyncCount} pend.",
                                color = KomiColors.Primary
                            )
                        }
                    }
                }
            }
        }

        // 2x2 KPI Grid
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OwnerKpiCard(
                        title = "Efectivo en Mano",
                        value = formatSoles(summary.totalInCash),
                        subtitle = "Inicial: ${formatSoles(summary.initialAmount)}",
                        accent = KomiColors.Secondary,
                        icon = Icons.Filled.AccountBalanceWallet,
                        modifier = Modifier.weight(1f)
                    )
                    OwnerKpiCard(
                        title = "Cobros Digitales",
                        value = formatSoles(digitalTotal),
                        subtitle = "$digitalCount ${if (digitalCount == 1) "cobro" else "cobros"}",
                        accent = KomiColors.PurpleYape,
                        icon = Icons.Filled.CreditCard,
                        modifier = Modifier.weight(1f)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OwnerKpiCard(
                        title = "Ticket Promedio",
                        value = formatSoles(summary.avgTicket),
                        subtitle = "Ingresos: ${formatSoles(summary.totalIngresos)}",
                        accent = KomiColors.Cyan,
                        icon = Icons.AutoMirrored.Filled.TrendingUp,
                        modifier = Modifier.weight(1f)
                    )
                    OwnerKpiCard(
                        title = "Ventas Atendidas",
                        value = summary.salesCount.toString(),
                        subtitle = "$activeOrdersCount pedidos en curso",
                        accent = KomiColors.Primary,
                        icon = Icons.AutoMirrored.Filled.ReceiptLong,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Low-stock / Out-of-stock alert banner
        if (lowStockProducts.isNotEmpty()) {
            item {
                val alertColor = if (outOfStockCount > 0) KomiColors.Error else KomiColors.Primary
                Card(
                    onClick = { viewModel.selectSection(AppSection.OWNER_STOCK) },
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = alertColor.copy(alpha = 0.13f)),
                    border = BorderStroke(1.5.dp, alertColor.copy(alpha = 0.55f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = alertColor.copy(alpha = 0.2f),
                            modifier = Modifier.size(42.dp)
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Warning,
                                    contentDescription = null,
                                    tint = alertColor,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }

                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(
                                text = "Alertas de Inventario (${lowStockProducts.size})",
                                style = MaterialTheme.typography.titleMedium,
                                color = KomiColors.OnSurface
                            )
                            val detail = buildList {
                                if (outOfStockCount > 0) add("$outOfStockCount agotados")
                                if (lowOnlyCount > 0) add("$lowOnlyCount con stock bajo")
                            }.joinToString(" • ")
                            Text(
                                text = "$detail — Toca para reponer",
                                style = MaterialTheme.typography.bodySmall,
                                color = alertColor,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        Icon(
                            imageVector = Icons.Filled.ChevronRight,
                            contentDescription = "Ver alertas de stock",
                            tint = alertColor
                        )
                    }
                }
            }
        }

        // Quick shortcuts row
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Accesos Rápidos",
                    style = MaterialTheme.typography.titleMedium,
                    color = KomiColors.OnSurface
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val user = state.session?.user
                    ownerShortcuts.filter {
                        RolePermissions.canAccessSection(user, it.section, state.isImpersonating)
                    }.forEach { shortcut ->
                        Card(
                            onClick = { viewModel.selectSection(shortcut.section) },
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                            border = BorderStroke(1.dp, KomiColors.Outline),
                            modifier = Modifier.width(98.dp)
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 12.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = shortcut.accent.copy(alpha = 0.16f),
                                    modifier = Modifier.size(36.dp)
                                ) {
                                    Column(
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.Center
                                    ) {
                                        Icon(
                                            imageVector = shortcut.icon,
                                            contentDescription = null,
                                            tint = shortcut.accent,
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = shortcut.label,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = KomiColors.OnSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }

        // Payment Methods Breakdown
        item {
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
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Desglose por Método de Pago",
                        style = MaterialTheme.typography.titleMedium,
                        color = KomiColors.OnSurface
                    )
                    if (snapshot.paymentMethods.isEmpty()) {
                        Text(
                            text = "Aún no se registran cobros en el turno actual.",
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                    } else {
                        snapshot.paymentMethods.forEach { method ->
                            OwnerPaymentBreakdownRow(
                                method = method,
                                totalMethodAmount = totalMethodAmount
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun OwnerKpiCard(
    title: String,
    value: String,
    subtitle: String,
    accent: Color,
    icon: ImageVector,
    modifier: Modifier = Modifier
) {
    Card(
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
        border = BorderStroke(1.dp, KomiColors.Outline),
        modifier = modifier
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelMedium,
                    color = KomiColors.OnSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(16.dp)
                )
            }
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold,
                color = accent,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun OwnerPaymentBreakdownRow(
    method: PaymentMethodSummary,
    totalMethodAmount: Double
) {
    val barColor = paymentMethodBrandColor(method.key)
    val pct = if (method.percent > 0) {
        method.percent.coerceIn(0, 100)
    } else if (totalMethodAmount > 0.0) {
        ((method.amount / totalMethodAmount) * 100.0).toInt().coerceIn(0, 100)
    } else {
        0
    }

    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.weight(1f)
            ) {
                PaymentMethodBrandIcon(methodKey = method.key, size = 20.dp)
                Text(
                    text = "${method.name.ifBlank { method.key }} (${method.count})",
                    style = MaterialTheme.typography.bodyMedium,
                    color = KomiColors.OnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "${formatSoles(method.amount)} • $pct%",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = barColor
            )
        }
        LinearProgressIndicator(
            progress = { pct / 100f },
            color = barColor,
            trackColor = KomiColors.SurfaceVariant,
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
                .clip(RoundedCornerShape(999.dp))
        )
    }
}
