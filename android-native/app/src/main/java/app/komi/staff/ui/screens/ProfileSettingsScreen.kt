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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Bluetooth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.BuildConfig
import app.komi.staff.data.PendingOp
import app.komi.staff.data.PendingOpType
import app.komi.staff.hardware.PrinterDevice
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatEpochTimestamp
import app.komi.staff.ui.theme.formatRoleLabel
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState

@Composable
fun ProfileSettingsScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    var showLogoutConfirm by remember { mutableStateOf(false) }
    val user = state.session?.user

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (state.isImpersonating) {
            item {
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = KomiColors.Primary.copy(alpha = 0.14f)
                    ),
                    border = BorderStroke(1.5.dp, KomiColors.Primary.copy(alpha = 0.6f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.AdminPanelSettings,
                                contentDescription = null,
                                tint = KomiColors.Primary,
                                modifier = Modifier.size(24.dp)
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Modo Dueño Activo",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = KomiColors.Primary,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "Operando en ${user?.restaurantName?.ifBlank { "este restaurante" } ?: "este restaurante"} con privilegios de Super Admin.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KomiColors.OnSurface
                                )
                            }
                        }

                        Button(
                            onClick = { viewModel.exitImpersonationToSuperAdmin() },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KomiColors.Primary,
                                contentColor = KomiColors.OnPrimary
                            ),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Volver al Panel Super Admin",
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        // Staff Profile Card
        item {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                border = BorderStroke(1.dp, KomiColors.Outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Surface(
                            modifier = Modifier.size(54.dp),
                            shape = CircleShape,
                            color = KomiColors.Primary.copy(alpha = 0.16f),
                            border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.5f))
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Filled.Person,
                                    contentDescription = null,
                                    tint = KomiColors.Primary,
                                    modifier = Modifier.size(28.dp)
                                )
                            }
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = user?.name?.ifBlank { "Personal Komi" } ?: "Personal Komi",
                                style = MaterialTheme.typography.titleLarge,
                                color = KomiColors.OnSurface
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            StatusPill(
                                text = formatRoleLabel(user?.role.orEmpty(), user?.isSuperAdmin == true),
                                color = KomiColors.Primary
                            )
                        }
                    }

                    HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.6f))

                    ProfileInfoRow(label = "Correo", value = user?.email.orEmpty().ifBlank { "-" })
                    if (!user?.dni.isNullOrBlank()) {
                        ProfileInfoRow(label = "DNI", value = user?.dni.orEmpty())
                    }
                    ProfileInfoRow(
                        label = "Restaurante",
                        value = user?.restaurantName?.ifBlank { "-" } ?: "-"
                    )
                    ProfileInfoRow(
                        label = "Slug / Sede",
                        value = listOfNotNull(
                            user?.storeSlug?.takeIf { it.isNotBlank() },
                            user?.branch?.takeIf { it.isNotBlank() }
                        ).joinToString(" • ").ifBlank { "-" }
                    )
                }
            }
        }

        // Offline & Sync Card
        item {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                border = BorderStroke(1.dp, KomiColors.Outline),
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
                        Text(
                            text = "Estado y Sincronización",
                            style = MaterialTheme.typography.titleMedium,
                            color = KomiColors.OnSurface
                        )
                        StatusPill(
                            text = if (state.isOffline) "Sin Conexión" else "En Línea",
                            color = if (state.isOffline) KomiColors.Error else KomiColors.Secondary,
                            icon = if (state.isOffline) Icons.Filled.CloudOff else Icons.Filled.CloudDone
                        )
                    }

                    ProfileInfoRow(
                        label = "Última sincronización",
                        value = formatEpochTimestamp(state.lastSyncAtMs)
                    )
                    ProfileInfoRow(
                        label = "Operaciones en cola",
                        value = state.pendingSyncCount.toString(),
                        highlight = state.pendingSyncCount > 0
                    )

                    if (state.pendingOps.isNotEmpty()) {
                        HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.5f))
                        Text(
                            text = "Cola Offline Pendiente",
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.Primary
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            state.pendingOps.forEach { op ->
                                PendingOpSummaryRow(op = op)
                            }
                        }
                    }

                    Button(
                        onClick = { viewModel.triggerManualSync() },
                        enabled = !state.isSyncing,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Primary,
                            contentColor = KomiColors.OnPrimary,
                            disabledContainerColor = KomiColors.SurfaceVariant,
                            disabledContentColor = KomiColors.OnSurfaceVariant
                        ),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        if (state.isSyncing) {
                            CircularProgressIndicator(
                                color = KomiColors.OnPrimary,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Filled.Sync,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (state.isSyncing) "Sincronizando..." else "Sincronizar Ahora",
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Thermal Printer Card
        item {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                border = BorderStroke(1.dp, KomiColors.Outline),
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
                        Text(
                            text = "Impresora Térmica ESC/POS",
                            style = MaterialTheme.typography.titleMedium,
                            color = KomiColors.OnSurface
                        )
                        StatusPill(
                            text = if (!state.selectedPrinterAddress.isNullOrBlank()) "Configurada" else "Sin asignar",
                            color = if (!state.selectedPrinterAddress.isNullOrBlank()) {
                                KomiColors.Secondary
                            } else {
                                KomiColors.OnSurfaceVariant
                            }
                        )
                    }

                    if (!state.selectedPrinterAddress.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = KomiColors.Secondary.copy(alpha = 0.12f),
                            border = BorderStroke(1.dp, KomiColors.Secondary.copy(alpha = 0.45f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Print,
                                    contentDescription = null,
                                    tint = KomiColors.Secondary,
                                    modifier = Modifier.size(18.dp)
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = state.selectedPrinterName ?: "Impresora Bluetooth",
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        color = KomiColors.OnSurface
                                    )
                                    Text(
                                        text = state.selectedPrinterAddress,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = KomiColors.OnSurfaceVariant
                                    )
                                }
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { viewModel.refreshPairedPrinters() },
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, KomiColors.Primary),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Refresh,
                            contentDescription = null,
                            tint = KomiColors.Primary,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Buscar Impresoras Vinculadas",
                            color = KomiColors.Primary,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    if (state.pairedPrinters.isNotEmpty()) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            state.pairedPrinters.forEach { device ->
                                PrinterDeviceRow(
                                    device = device,
                                    selected = device.address == state.selectedPrinterAddress,
                                    onSelect = { viewModel.selectPrinter(device) }
                                )
                            }
                        }
                    } else {
                        Text(
                            text = "Vincula tu impresora térmica desde los ajustes Bluetooth de Android y luego presiona \"Buscar Impresoras Vinculadas\".",
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                    }

                    Button(
                        onClick = { viewModel.printTestTicket() },
                        enabled = !state.selectedPrinterAddress.isNullOrBlank() && !state.isPrinting,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Secondary,
                            contentColor = KomiColors.OnSecondary,
                            disabledContainerColor = KomiColors.SurfaceVariant,
                            disabledContentColor = KomiColors.OnSurfaceVariant
                        ),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        if (state.isPrinting) {
                            CircularProgressIndicator(
                                color = KomiColors.OnSecondary,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Filled.Print,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (state.isPrinting) "Imprimiendo..." else "Imprimir Ticket de Prueba",
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Logout & App Version Footer
        item {
            OutlinedButton(
                onClick = { showLogoutConfirm = true },
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, KomiColors.Error),
                modifier = Modifier.fillMaxWidth().height(50.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Logout,
                    contentDescription = null,
                    tint = KomiColors.Error,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "Cerrar Sesión",
                    color = KomiColors.Error,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = "Komi Staff Native v${BuildConfig.APP_VERSION_NAME} • Compilado ${BuildConfig.BUILD_DATE}",
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant,
                modifier = Modifier.padding(horizontal = 4.dp, vertical = 4.dp)
            )
        }
    }

    if (showLogoutConfirm) {
        val hasPending = state.pendingSyncCount > 0
        AlertDialog(
            onDismissRequest = { showLogoutConfirm = false },
            containerColor = KomiColors.Surface,
            icon = if (hasPending) {
                {
                    Icon(
                        imageVector = Icons.Filled.Warning,
                        contentDescription = null,
                        tint = KomiColors.Error
                    )
                }
            } else null,
            title = {
                Text(
                    text = if (hasPending) "¡Operaciones sin sincronizar!" else "Cerrar Sesión",
                    color = KomiColors.OnSurface
                )
            },
            text = {
                Text(
                    text = if (hasPending) {
                        "Tienes ${state.pendingSyncCount} operaciones offline pendientes de envío. Te recomendamos sincronizar antes de salir para no perder registros locales. ¿Deseas cerrar sesión de todas formas?"
                    } else {
                        "¿Confirmas que deseas cerrar la sesión actual de ${user?.name ?: "personal"}?"
                    },
                    color = KomiColors.OnSurfaceVariant
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showLogoutConfirm = false
                        viewModel.logout()
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Error,
                        contentColor = KomiColors.OnError
                    )
                ) {
                    Text("Cerrar Sesión", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutConfirm = false }) {
                    Text("Cancelar", color = KomiColors.OnSurfaceVariant)
                }
            }
        )
    }
}

@Composable
private fun ProfileInfoRow(
    label: String,
    value: String,
    highlight: Boolean = false
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = KomiColors.OnSurfaceVariant
        )
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = if (highlight) FontWeight.Bold else FontWeight.Medium,
            color = if (highlight) KomiColors.Primary else KomiColors.OnSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = androidx.compose.ui.text.style.TextAlign.End,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun PendingOpSummaryRow(op: PendingOp) {
    val opLabel = when (op.type) {
        PendingOpType.CREATE_ORDER -> "Crear pedido"
        PendingOpType.UPDATE_ORDER_ITEMS -> "Agregar ítems"
        PendingOpType.UPDATE_ORDER_STATUS -> "Actualizar estado"
        PendingOpType.PAY_ORDER -> "Registrar cobro"
        PendingOpType.CANCEL_ORDER -> "Anular pedido"
        PendingOpType.ADD_CASH_MOVEMENT -> "Movimiento de caja"
        PendingOpType.OPEN_CASH_SHIFT -> "Abrir turno caja"
        PendingOpType.CLOSE_CASH_SHIFT -> "Cerrar turno caja"
        PendingOpType.UPDATE_PRODUCT -> "Actualizar producto"
        PendingOpType.CREATE_PRODUCT -> "Crear producto"
    }
    val ref = op.targetOrderId?.takeLast(6)?.let { "#$it" }
        ?: op.tempId?.let { "Temp $it" }
        ?: op.opId.takeLast(6)

    Surface(
        shape = RoundedCornerShape(10.dp),
        color = KomiColors.SurfaceVariant,
        border = BorderStroke(1.dp, KomiColors.Outline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "$opLabel ($ref)",
                    style = MaterialTheme.typography.labelMedium,
                    color = KomiColors.OnSurface
                )
                Text(
                    text = formatEpochTimestamp(op.createdAtMs),
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
            }
            StatusPill(text = "En cola", color = KomiColors.Primary)
        }
    }
}

@Composable
private fun PrinterDeviceRow(
    device: PrinterDevice,
    selected: Boolean,
    onSelect: () -> Unit
) {
    Surface(
        onClick = onSelect,
        shape = RoundedCornerShape(12.dp),
        color = if (selected) KomiColors.Primary.copy(alpha = 0.14f) else KomiColors.SurfaceVariant,
        border = BorderStroke(
            width = if (selected) 1.5.dp else 1.dp,
            color = if (selected) KomiColors.Primary else KomiColors.Outline
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.Bluetooth,
                contentDescription = null,
                tint = if (selected) KomiColors.Primary else KomiColors.OnSurfaceVariant,
                modifier = Modifier.size(20.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = device.name.ifBlank { "Impresora Bluetooth" },
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = KomiColors.OnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${device.address} • ${if (device.isBle) "BLE" else "Clásico"}",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
            }
            if (selected) {
                Icon(
                    imageVector = Icons.Filled.CheckCircle,
                    contentDescription = "Seleccionada",
                    tint = KomiColors.Primary,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}
