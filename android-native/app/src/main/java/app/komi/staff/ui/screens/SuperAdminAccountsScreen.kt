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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Login
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.SuperAdminAccountItem
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.util.Locale

private enum class AccountStatusFilter(val label: String) {
    ALL("Todas"),
    ACTIVE("Activas"),
    TRIAL("Prueba"),
    SUSPENDED("Suspendidas")
}

@Composable
fun SuperAdminAccountsScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf(AccountStatusFilter.ALL) }
    var accountToImpersonate by remember { mutableStateOf<SuperAdminAccountItem?>(null) }
    var accountToToggleStatus by remember { mutableStateOf<SuperAdminAccountItem?>(null) }

    val activeCount = remember(state.superAdminAccounts) {
        state.superAdminAccounts.count { it.status.orEmpty().equals("active", ignoreCase = true) }
    }
    val trialCount = remember(state.superAdminAccounts) {
        state.superAdminAccounts.count { it.status.orEmpty().equals("trial", ignoreCase = true) }
    }
    val suspendedCount = remember(state.superAdminAccounts) {
        state.superAdminAccounts.count { isAccountSuspended(it.status.orEmpty()) }
    }

    val filteredAccounts = remember(state.superAdminAccounts, searchQuery, selectedFilter) {
        val query = searchQuery.trim()
        state.superAdminAccounts.filter { account ->
            val status = account.status.orEmpty()
            val statusMatch = when (selectedFilter) {
                AccountStatusFilter.ALL -> true
                AccountStatusFilter.ACTIVE -> status.equals("active", ignoreCase = true)
                AccountStatusFilter.TRIAL -> status.equals("trial", ignoreCase = true)
                AccountStatusFilter.SUSPENDED -> isAccountSuspended(status)
            }
            val searchMatch = query.isBlank() ||
                account.name.contains(query, ignoreCase = true) ||
                account.slug.orEmpty().contains(query, ignoreCase = true) ||
                account.ruc.orEmpty().contains(query, ignoreCase = true) ||
                account.ownerName.orEmpty().contains(query, ignoreCase = true) ||
                account.ownerEmail.orEmpty().contains(query, ignoreCase = true)

            statusMatch && searchMatch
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
                text = "Restaurantes SaaS",
                style = MaterialTheme.typography.titleLarge,
                color = KomiColors.OnSurface
            )
            Text(
                text = "${state.superAdminAccounts.size} cuentas • $activeCount activas",
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant
            )
        }

        // Search bar
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Buscar por nombre, slug, RUC o dueño...") },
            leadingIcon = {
                Icon(
                    imageVector = Icons.Filled.Search,
                    contentDescription = null,
                    tint = KomiColors.OnSurfaceVariant
                )
            },
            trailingIcon = {
                if (searchQuery.isNotBlank()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(
                            imageVector = Icons.Filled.Close,
                            contentDescription = "Limpiar búsqueda",
                            tint = KomiColors.OnSurfaceVariant
                        )
                    }
                }
            },
            singleLine = true,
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

        // Status filter chips
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val counts = mapOf(
                AccountStatusFilter.ALL to state.superAdminAccounts.size,
                AccountStatusFilter.ACTIVE to activeCount,
                AccountStatusFilter.TRIAL to trialCount,
                AccountStatusFilter.SUSPENDED to suspendedCount
            )
            AccountStatusFilter.entries.forEach { filter ->
                val selected = selectedFilter == filter
                val count = counts[filter] ?: 0
                val chipColor = when (filter) {
                    AccountStatusFilter.ALL -> KomiColors.Primary
                    AccountStatusFilter.ACTIVE -> KomiColors.Secondary
                    AccountStatusFilter.TRIAL -> KomiColors.Cyan
                    AccountStatusFilter.SUSPENDED -> KomiColors.Error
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

        if (filteredAccounts.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.Storefront,
                title = "Sin cuentas encontradas",
                subtitle = if (state.superAdminAccounts.isEmpty()) {
                    "No hay restaurantes registrados o aún están cargando."
                } else {
                    "Ningún restaurante coincide con el filtro o búsqueda."
                },
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 16.dp)
            ) {
                items(filteredAccounts, key = { it.id }) { account ->
                    SuperAdminAccountCard(
                        account = account,
                        isOffline = state.isOffline,
                        onImpersonateClick = { accountToImpersonate = account },
                        onToggleStatusClick = { accountToToggleStatus = account }
                    )
                }
            }
        }
    }

    accountToImpersonate?.let { target ->
        AlertDialog(
            onDismissRequest = { accountToImpersonate = null },
            containerColor = KomiColors.Surface,
            title = {
                Text(
                    text = "Entrar como Dueño",
                    color = KomiColors.OnSurface
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "¿Confirmas ingresar a \"${target.name}\" con permisos de dueño para soporte? Podrás volver al panel SuperAdmin en cualquier momento.",
                        color = KomiColors.OnSurfaceVariant
                    )
                    if (state.isOffline) {
                        Text(
                            text = "Sin conexión a internet: necesitas estar en línea para entrar a esta cuenta.",
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.Error,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.enterRestaurantAsOwner(target)
                        accountToImpersonate = null
                    },
                    enabled = !state.isOffline,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Primary,
                        contentColor = KomiColors.OnPrimary
                    )
                ) {
                    Text("Entrar Ahora", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { accountToImpersonate = null }) {
                    Text("Cancelar", color = KomiColors.OnSurfaceVariant)
                }
            }
        )
    }

    accountToToggleStatus?.let { target ->
        val isInactive = isAccountSuspended(target.status.orEmpty())
        AlertDialog(
            onDismissRequest = { accountToToggleStatus = null },
            containerColor = KomiColors.Surface,
            title = {
                Text(
                    text = if (isInactive) "Reactivar Cuenta" else "Suspender / Pausar Cuenta",
                    color = KomiColors.OnSurface
                )
            },
            text = {
                Text(
                    text = if (isInactive) {
                        "¿Confirmas reactivar \"${target.name}\"? El restaurante volverá a operar si su fecha límite sigue vigente."
                    } else {
                        "¿Confirmas suspender \"${target.name}\"? Se pausará su suscripción y se bloquearán los accesos."
                    },
                    color = KomiColors.OnSurfaceVariant
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.toggleAccountStatus(target)
                        accountToToggleStatus = null
                    },
                    enabled = !state.isOffline,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isInactive) KomiColors.Secondary else KomiColors.Error,
                        contentColor = if (isInactive) KomiColors.OnSecondary else KomiColors.OnError
                    )
                ) {
                    Text(if (isInactive) "Reactivar" else "Suspender", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { accountToToggleStatus = null }) {
                    Text("Cancelar", color = KomiColors.OnSurfaceVariant)
                }
            }
        )
    }
}

@Composable
private fun SuperAdminAccountCard(
    account: SuperAdminAccountItem,
    isOffline: Boolean,
    onImpersonateClick: () -> Unit,
    onToggleStatusClick: () -> Unit
) {
    val (statusLabel, statusColor) = formatAccountStatus(account.status.orEmpty())
    val slug = account.slug.orEmpty()
    val ruc = account.ruc.orEmpty()
    val planName = account.planName.orEmpty().ifBlank { "Sin plan" }
    val ownerName = account.ownerName.orEmpty()
    val ownerEmail = account.ownerEmail.orEmpty()
    val phone = account.phone.orEmpty()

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
            // Header row: name + status pill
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
                        text = account.name,
                        style = MaterialTheme.typography.titleMedium,
                        color = KomiColors.OnSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    val meta = buildList {
                        if (slug.isNotBlank()) add("/$slug")
                        if (ruc.isNotBlank()) add("RUC $ruc")
                    }.joinToString(" • ")
                    if (meta.isNotBlank()) {
                        Text(
                            text = meta,
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.OnSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Spacer(modifier = Modifier.width(8.dp))
                Column(
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    StatusPill(text = statusLabel, color = statusColor)
                    StatusPill(text = planName, color = KomiColors.Primary)
                }
            }

            // Owner contact block
            if (ownerName.isNotBlank() || ownerEmail.isNotBlank() || phone.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = KomiColors.SurfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        if (ownerName.isNotBlank()) {
                            AccountContactRow(icon = Icons.Filled.Person, text = ownerName)
                        }
                        if (ownerEmail.isNotBlank()) {
                            AccountContactRow(icon = Icons.Filled.Email, text = ownerEmail)
                        }
                        if (phone.isNotBlank()) {
                            AccountContactRow(icon = Icons.Filled.Phone, text = phone)
                        }
                    }
                }
            }

            HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.5f))

            // Metrics row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                AccountMetricColumn(
                    label = "Facturado",
                    value = formatSoles(account.totalRevenue.toDouble()),
                    accent = KomiColors.Secondary,
                    modifier = Modifier.weight(1f)
                )
                AccountMetricColumn(
                    label = "Ventas",
                    value = account.salesCount.toString(),
                    accent = KomiColors.Primary,
                    modifier = Modifier.weight(0.7f)
                )
                AccountMetricColumn(
                    label = "Productos",
                    value = account.productsCount.toString(),
                    accent = KomiColors.Cyan,
                    modifier = Modifier.weight(0.7f)
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val isInactive = isAccountSuspended(account.status.orEmpty())
                OutlinedButton(
                    onClick = onToggleStatusClick,
                    enabled = !isOffline,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(
                        1.dp,
                        if (isInactive) KomiColors.Secondary else KomiColors.Error
                    ),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    modifier = Modifier.weight(0.85f)
                ) {
                    Icon(
                        imageVector = if (isInactive) Icons.Filled.CheckCircle else Icons.Filled.Block,
                        contentDescription = null,
                        tint = if (isInactive) KomiColors.Secondary else KomiColors.Error,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = if (isInactive) "Reactivar" else "Suspender",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = if (isInactive) KomiColors.Secondary else KomiColors.Error,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Button(
                    onClick = onImpersonateClick,
                    enabled = !isOffline,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Primary,
                        contentColor = KomiColors.OnPrimary,
                        disabledContainerColor = KomiColors.SurfaceVariant,
                        disabledContentColor = KomiColors.OnSurfaceVariant
                    ),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    modifier = Modifier.weight(1.15f)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Login,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = if (isOffline) "Sin red" else "Entrar Dueño",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun AccountContactRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    text: String
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = KomiColors.OnSurfaceVariant,
            modifier = Modifier.size(14.dp)
        )
        Text(
            text = text,
            style = MaterialTheme.typography.bodySmall,
            color = KomiColors.OnSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun AccountMetricColumn(
    label: String,
    value: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = KomiColors.OnSurfaceVariant
        )
        Text(
            text = value,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = accent,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

private fun isAccountSuspended(status: String): Boolean {
    return status.lowercase(Locale.US) in listOf("suspended", "paused", "canceled", "cancelled", "expired")
}

private fun formatAccountStatus(status: String): Pair<String, Color> {
    return when (status.lowercase(Locale.US)) {
        "active" -> "Activo" to KomiColors.Secondary
        "trial" -> "Prueba" to KomiColors.Cyan
        "suspended", "paused" -> "Suspendido" to KomiColors.Error
        "canceled", "cancelled" -> "Cancelado" to KomiColors.Error
        "expired" -> "Vencido" to KomiColors.Error
        else -> (status.ifBlank { "Desconocido" }.replaceFirstChar { it.uppercase() }) to KomiColors.OnSurfaceVariant
    }
}
