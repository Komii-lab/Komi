package app.komi.staff.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.TrendingDown
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.CashMovement
import app.komi.staff.data.PaymentMethodSummary
import app.komi.staff.data.RolePermissions
import app.komi.staff.ui.components.PaymentMethodBrandIcon
import app.komi.staff.ui.components.YapeBrandIcon
import app.komi.staff.ui.components.paymentMethodBrandColor
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.SyncPendingBadge
import app.komi.staff.ui.theme.formatShortTime
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.util.Locale

@Composable
fun CashShiftScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    val user = state.session?.user
    val canManageCash = RolePermissions.canManageCash(user, state.isImpersonating)
    val canRegisterExpense = RolePermissions.canRegisterCashExpense(user, state.isImpersonating)

    var showOpenDialog by remember { mutableStateOf(false) }
    var showMovementDialog by remember { mutableStateOf(false) }
    var showCloseDialog by remember { mutableStateOf(false) }

    val snapshot = state.cashShift
    val summary = snapshot.summary
    val activeShift = snapshot.activeShift

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Shift Status Header Card
        item {
            val statusColor = if (snapshot.isOpen) KomiColors.Secondary else KomiColors.Error
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                border = BorderStroke(1.5.dp, statusColor.copy(alpha = 0.55f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            StatusPill(
                                text = if (snapshot.isOpen) "Caja Abierta" else "Caja Cerrada",
                                color = statusColor,
                                icon = if (snapshot.isOpen) Icons.Filled.CheckCircle else Icons.Filled.Lock
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = if (snapshot.isOpen) {
                                    "Cajero: ${activeShift?.cashierName?.ifBlank { state.session?.user?.name.orEmpty() } ?: "Turno Activo"}"
                                } else {
                                    "Sin turno de caja activo"
                                },
                                style = MaterialTheme.typography.titleMedium,
                                color = KomiColors.OnSurface
                            )
                        }

                        if (snapshot.isOpen) {
                            StatusPill(
                                text = "${summary.hoursActive}h ${summary.minsActive}m",
                                color = KomiColors.Primary,
                                icon = Icons.Filled.Schedule
                            )
                        }
                    }

                    if (!snapshot.isOpen) {
                        if (canManageCash) {
                            Button(
                                onClick = { showOpenDialog = true },
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = KomiColors.Secondary,
                                    contentColor = KomiColors.OnSecondary
                                ),
                                modifier = Modifier.fillMaxWidth().height(48.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.AccountBalanceWallet,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Abrir Turno de Caja", fontWeight = FontWeight.Bold)
                            }
                        } else {
                            Text(
                                text = "Sin permiso para abrir turno de caja.",
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                    } else {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            if (canRegisterExpense) {
                                OutlinedButton(
                                    onClick = { showMovementDialog = true },
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, KomiColors.Primary),
                                    modifier = Modifier.weight(1f).height(44.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.Add,
                                        contentDescription = null,
                                        tint = KomiColors.Primary,
                                        modifier = Modifier.size(17.dp)
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = "Movimiento",
                                        color = KomiColors.Primary,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }

                            if (canManageCash) {
                                Button(
                                    onClick = { showCloseDialog = true },
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = KomiColors.Error,
                                        contentColor = KomiColors.OnError
                                    ),
                                    modifier = Modifier.weight(1f).height(44.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.Lock,
                                        contentDescription = null,
                                        modifier = Modifier.size(17.dp)
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = "Cerrar Turno",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // KPI Summary Cards
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    CashKpiCard(
                        title = "Efectivo en Caja",
                        value = formatSoles(summary.totalInCash),
                        subtitle = "Inicial: ${formatSoles(summary.initialAmount)}",
                        accent = KomiColors.Secondary,
                        modifier = Modifier.weight(1f)
                    )
                    CashKpiCard(
                        title = "Ventas Totales",
                        value = formatSoles(summary.totalSales),
                        subtitle = "${summary.salesCount} ${if (summary.salesCount == 1) "venta" else "ventas"}",
                        accent = KomiColors.Primary,
                        modifier = Modifier.weight(1f)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    CashKpiCard(
                        title = "Yape",
                        value = formatSoles(summary.totalInYape),
                        subtitle = "Inicial: ${formatSoles(summary.initialYapeAmount)}",
                        accent = KomiColors.PurpleYape,
                        leadingBadge = { YapeBrandIcon(size = 18.dp) },
                        modifier = Modifier.weight(1f)
                    )
                    CashKpiCard(
                        title = "Ticket Promedio",
                        value = formatSoles(summary.avgTicket),
                        subtitle = "Ingresos: ${formatSoles(summary.totalIngresos)}",
                        accent = KomiColors.Cyan,
                        modifier = Modifier.weight(1f)
                    )
                }

                CashKpiCard(
                    title = "Egresos y Adelantos",
                    value = formatSoles(summary.totalEgresos + summary.totalAdelantos),
                    subtitle = "Egresos: ${formatSoles(summary.totalEgresos)}  •  Adelantos: ${formatSoles(summary.totalAdelantos)}",
                    accent = KomiColors.Error,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // Payment Method Breakdown
        if (snapshot.paymentMethods.isNotEmpty()) {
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
                        snapshot.paymentMethods.forEach { method ->
                            PaymentBreakdownRow(method = method)
                        }
                    }
                }
            }
        }

        // Movements Header
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Movimientos Recientes (${snapshot.movements.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = KomiColors.OnSurface
                )
            }
        }

        if (snapshot.movements.isEmpty()) {
            item {
                KomiEmptyState(
                    icon = Icons.Filled.SwapHoriz,
                    title = "Sin movimientos registrados",
                    subtitle = "Los ingresos, egresos y adelantos del turno aparecerán aquí."
                )
            }
        } else {
            items(snapshot.movements, key = { it.id }) { movement ->
                CashMovementCard(movement = movement)
            }
        }
    }

    if (showOpenDialog) {
        OpenCashShiftDialog(
            onDismiss = { showOpenDialog = false },
            onConfirm = { initialCash, initialYape ->
                viewModel.openCashShift(initialCash, initialYape)
                showOpenDialog = false
            }
        )
    }

    if (showMovementDialog) {
        AddCashMovementDialog(
            onDismiss = { showMovementDialog = false },
            onConfirm = { type, amount, reason ->
                viewModel.addCashMovement(type, amount, reason)
                showMovementDialog = false
            }
        )
    }

    if (showCloseDialog) {
        CloseCashShiftDialog(
            expectedCash = summary.totalInCash,
            expectedYape = summary.totalInYape,
            onDismiss = { showCloseDialog = false },
            onConfirm = { countedCash, countedYape, notes ->
                viewModel.closeCashShift(countedCash, countedYape, notes)
                showCloseDialog = false
            }
        )
    }
}

@Composable
private fun CashKpiCard(
    title: String,
    value: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier,
    leadingBadge: (@Composable () -> Unit)? = null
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
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                if (leadingBadge != null) {
                    leadingBadge()
                }
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelMedium,
                    color = KomiColors.OnSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold,
                color = accent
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
private fun PaymentBreakdownRow(method: PaymentMethodSummary) {
    val barColor = paymentMethodBrandColor(method.key)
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
                    text = "${method.name} (${method.count})",
                    style = MaterialTheme.typography.bodyMedium,
                    color = KomiColors.OnSurface
                )
            }
            Text(
                text = "${formatSoles(method.amount)} • ${method.percent}%",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = barColor
            )
        }
        LinearProgressIndicator(
            progress = { (method.percent.coerceIn(0, 100)) / 100f },
            color = barColor,
            trackColor = KomiColors.SurfaceVariant,
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
        )
    }
}

@Composable
private fun CashMovementCard(movement: CashMovement) {
    val isIncome = movement.type.equals("ingreso", ignoreCase = true)
    val isAdvance = movement.type.equals("adelanto", ignoreCase = true)
    val badgeColor = when {
        isIncome -> KomiColors.Secondary
        isAdvance -> KomiColors.Primary
        else -> KomiColors.Error
    }
    val signedAmount = if (isIncome) "+ ${formatSoles(movement.amount)}" else "- ${formatSoles(movement.amount)}"

    Card(
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
        border = BorderStroke(1.dp, KomiColors.Outline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = if (isIncome) Icons.Filled.TrendingUp else Icons.Filled.TrendingDown,
                contentDescription = null,
                tint = badgeColor,
                modifier = Modifier.size(22.dp)
            )
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    StatusPill(
                        text = movement.type.uppercase(Locale.US),
                        color = badgeColor
                    )
                    if (movement.isPendingSync) {
                        SyncPendingBadge()
                    }
                }
                Text(
                    text = movement.reason,
                    style = MaterialTheme.typography.bodyMedium,
                    color = KomiColors.OnSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                val meta = buildList {
                    if (movement.responsible.isNotBlank()) add(movement.responsible)
                    if (movement.createdAt.isNotBlank()) add(formatShortTime(movement.createdAt))
                }.joinToString(" • ")
                if (meta.isNotBlank()) {
                    Text(
                        text = meta,
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.OnSurfaceVariant
                    )
                }
            }
            Text(
                text = signedAmount,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = badgeColor
            )
        }
    }
}

@Composable
private fun OpenCashShiftDialog(
    onDismiss: () -> Unit,
    onConfirm: (initialCash: Double, initialYape: Double) -> Unit
) {
    var cashInput by remember { mutableStateOf("0.00") }
    var yapeInput by remember { mutableStateOf("0.00") }
    val fieldColors = cashFieldColors()

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KomiColors.Surface,
        title = { Text("Abrir Turno de Caja", color = KomiColors.OnSurface) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Ingresa los saldos iniciales con los que arranca el turno.",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
                OutlinedTextField(
                    value = cashInput,
                    onValueChange = { cashInput = it },
                    label = { Text("Efectivo Inicial (S/)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = yapeInput,
                    onValueChange = { yapeInput = it },
                    label = { Text("Yape Inicial (S/)") },
                    leadingIcon = { YapeBrandIcon(size = 20.dp) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val cash = cashInput.replace(',', '.').toDoubleOrNull() ?: 0.0
                    val yape = yapeInput.replace(',', '.').toDoubleOrNull() ?: 0.0
                    onConfirm(cash.coerceAtLeast(0.0), yape.coerceAtLeast(0.0))
                },
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Secondary,
                    contentColor = KomiColors.OnSecondary
                )
            ) {
                Text("Abrir Turno", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = KomiColors.OnSurfaceVariant)
            }
        }
    )
}

@Composable
private fun AddCashMovementDialog(
    onDismiss: () -> Unit,
    onConfirm: (type: String, amount: Double, reason: String) -> Unit
) {
    var selectedType by remember { mutableStateOf("egreso") }
    var amountInput by remember { mutableStateOf("") }
    var reasonInput by remember { mutableStateOf("") }
    val fieldColors = cashFieldColors()

    val parsedAmount = amountInput.replace(',', '.').toDoubleOrNull() ?: 0.0
    val isValid = parsedAmount > 0.0 && reasonInput.trim().isNotEmpty()

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KomiColors.Surface,
        title = { Text("Registrar Movimiento", color = KomiColors.OnSurface) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(
                        "ingreso" to "Ingreso",
                        "egreso" to "Egreso",
                        "adelanto" to "Adelanto"
                    ).forEach { (key, label) ->
                        val selected = selectedType == key
                        Surface(
                            onClick = { selectedType = key },
                            shape = RoundedCornerShape(10.dp),
                            color = if (selected) KomiColors.Primary.copy(alpha = 0.22f) else KomiColors.SurfaceVariant,
                            border = BorderStroke(
                                1.dp,
                                if (selected) KomiColors.Primary else KomiColors.Outline
                            ),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                color = if (selected) KomiColors.Primary else KomiColors.OnSurfaceVariant,
                                maxLines = 1,
                                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                                modifier = Modifier.padding(horizontal = 4.dp, vertical = 10.dp)
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = amountInput,
                    onValueChange = { amountInput = it },
                    label = { Text("Monto (S/)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = reasonInput,
                    onValueChange = { reasonInput = it },
                    label = { Text("Motivo o descripción") },
                    placeholder = { Text("Ej. Compra de insumos, adelanto mozo...") },
                    maxLines = 2,
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(selectedType, parsedAmount, reasonInput.trim()) },
                enabled = isValid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Primary,
                    contentColor = KomiColors.OnPrimary
                )
            ) {
                Text("Guardar", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = KomiColors.OnSurfaceVariant)
            }
        }
    )
}

@Composable
private fun CloseCashShiftDialog(
    expectedCash: Double,
    expectedYape: Double,
    onDismiss: () -> Unit,
    onConfirm: (countedCash: Double, countedYape: Double, notes: String) -> Unit
) {
    var countedCashInput by remember(expectedCash) {
        mutableStateOf(String.format(Locale.US, "%.2f", expectedCash))
    }
    var countedYapeInput by remember(expectedYape) {
        mutableStateOf(String.format(Locale.US, "%.2f", expectedYape))
    }
    var notesInput by remember { mutableStateOf("") }
    val fieldColors = cashFieldColors()

    val countedCash = countedCashInput.replace(',', '.').toDoubleOrNull() ?: 0.0
    val countedYape = countedYapeInput.replace(',', '.').toDoubleOrNull() ?: 0.0
    val cashDiff = countedCash - expectedCash

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KomiColors.Surface,
        title = { Text("Arqueo y Cierre de Turno", color = KomiColors.OnSurface) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = KomiColors.SurfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "Esperado en Sistema",
                            style = MaterialTheme.typography.labelSmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                        Text(
                            text = "Efectivo: ${formatSoles(expectedCash)}  •  Yape: ${formatSoles(expectedYape)}",
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold,
                            color = KomiColors.OnSurface
                        )
                    }
                }

                OutlinedTextField(
                    value = countedCashInput,
                    onValueChange = { countedCashInput = it },
                    label = { Text("Efectivo Contado (S/)") },
                    leadingIcon = { PaymentMethodBrandIcon(methodKey = "efectivo", size = 20.dp) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = countedYapeInput,
                    onValueChange = { countedYapeInput = it },
                    label = { Text("Yape Contado (S/)") },
                    leadingIcon = { YapeBrandIcon(size = 20.dp) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                val diffColor = when {
                    kotlin.math.abs(cashDiff) < 0.01 -> KomiColors.Secondary
                    cashDiff > 0 -> KomiColors.Cyan
                    else -> KomiColors.Error
                }
                val diffLabel = when {
                    kotlin.math.abs(cashDiff) < 0.01 -> "Efectivo Cuadrado (S/ 0.00)"
                    cashDiff > 0 -> "Sobrante en efectivo: +${formatSoles(cashDiff)}"
                    else -> "Faltante en efectivo: ${formatSoles(cashDiff)}"
                }
                Text(
                    text = diffLabel,
                    style = MaterialTheme.typography.labelMedium,
                    color = diffColor
                )

                val yapeDiff = countedYape - expectedYape
                val yapeDiffColor = when {
                    kotlin.math.abs(yapeDiff) < 0.01 -> KomiColors.Secondary
                    yapeDiff > 0 -> KomiColors.Cyan
                    else -> KomiColors.Error
                }
                val yapeDiffLabel = when {
                    kotlin.math.abs(yapeDiff) < 0.01 -> "Yape Cuadrado (S/ 0.00)"
                    yapeDiff > 0 -> "Sobrante en Yape: +${formatSoles(yapeDiff)}"
                    else -> "Faltante en Yape: ${formatSoles(yapeDiff)}"
                }
                Text(
                    text = yapeDiffLabel,
                    style = MaterialTheme.typography.labelMedium,
                    color = yapeDiffColor
                )

                HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.5f))

                OutlinedTextField(
                    value = notesInput,
                    onValueChange = { notesInput = it },
                    label = { Text("Notas de cierre (opcional)") },
                    maxLines = 2,
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onConfirm(
                        countedCash.coerceAtLeast(0.0),
                        countedYape.coerceAtLeast(0.0),
                        notesInput.trim()
                    )
                },
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Error,
                    contentColor = KomiColors.OnError
                )
            ) {
                Text("Cerrar Turno", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = KomiColors.OnSurfaceVariant)
            }
        }
    )
}

@Composable
private fun cashFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = KomiColors.Primary,
    unfocusedBorderColor = KomiColors.Outline,
    focusedLabelColor = KomiColors.Primary,
    unfocusedLabelColor = KomiColors.OnSurfaceVariant,
    cursorColor = KomiColors.Primary,
    focusedContainerColor = KomiColors.SurfaceVariant,
    unfocusedContainerColor = KomiColors.SurfaceVariant
)
