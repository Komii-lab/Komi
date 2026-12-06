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
import androidx.compose.material.icons.filled.Autorenew
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.PauseCircle
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Subscriptions
import androidx.compose.material.icons.filled.Update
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
import app.komi.staff.data.SuperAdminSubscriptionItem
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.ui.theme.parseIsoDateMs
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private enum class SubscriptionStatusFilter(val label: String) {
    ALL("Todas"),
    ACTIVE("Activas"),
    TRIAL("Prueba"),
    EXPIRED("Vencidas")
}

private enum class SubscriptionActionType {
    EXTEND_30,
    ACTIVATE,
    SUSPEND
}

private data class SubscriptionConfirmAction(
    val subscription: SuperAdminSubscriptionItem,
    val type: SubscriptionActionType
)

@Composable
fun SuperAdminSubscriptionsScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf(SubscriptionStatusFilter.ALL) }
    var pendingAction by remember { mutableStateOf<SubscriptionConfirmAction?>(null) }

    val activeCount = remember(state.superAdminSubscriptions) {
        state.superAdminSubscriptions.count { it.status.orEmpty().equals("active", ignoreCase = true) }
    }
    val trialCount = remember(state.superAdminSubscriptions) {
        state.superAdminSubscriptions.count { it.status.orEmpty().equals("trial", ignoreCase = true) }
    }
    val expiredCount = remember(state.superAdminSubscriptions) {
        state.superAdminSubscriptions.count { isSubscriptionExpiredOrPaused(it.status.orEmpty()) }
    }

    val filteredSubscriptions = remember(state.superAdminSubscriptions, searchQuery, selectedFilter) {
        val query = searchQuery.trim()
        state.superAdminSubscriptions.filter { sub ->
            val status = sub.status.orEmpty()
            val statusMatch = when (selectedFilter) {
                SubscriptionStatusFilter.ALL -> true
                SubscriptionStatusFilter.ACTIVE -> status.equals("active", ignoreCase = true)
                SubscriptionStatusFilter.TRIAL -> status.equals("trial", ignoreCase = true)
                SubscriptionStatusFilter.EXPIRED -> isSubscriptionExpiredOrPaused(status)
            }
            val searchMatch = query.isBlank() ||
                sub.accountName.contains(query, ignoreCase = true) ||
                sub.planName.contains(query, ignoreCase = true)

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
                text = "Suscripciones y Cobranzas",
                style = MaterialTheme.typography.titleLarge,
                color = KomiColors.OnSurface
            )
            Text(
                text = "$activeCount activas • $trialCount en prueba • $expiredCount vencidas / pausadas",
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant
            )
        }

        if (state.isOffline) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = KomiColors.Error.copy(alpha = 0.14f),
                border = BorderStroke(1.dp, KomiColors.Error.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.CloudOff,
                        contentDescription = null,
                        tint = KomiColors.Error,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Sin conexión: las acciones de extender, activar o suspender requieren internet.",
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.Error
                    )
                }
            }
        }

        // Search bar
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Buscar por restaurante o plan...") },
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
                SubscriptionStatusFilter.ALL to state.superAdminSubscriptions.size,
                SubscriptionStatusFilter.ACTIVE to activeCount,
                SubscriptionStatusFilter.TRIAL to trialCount,
                SubscriptionStatusFilter.EXPIRED to expiredCount
            )
            SubscriptionStatusFilter.entries.forEach { filter ->
                val selected = selectedFilter == filter
                val count = counts[filter] ?: 0
                val chipColor = when (filter) {
                    SubscriptionStatusFilter.ALL -> KomiColors.Primary
                    SubscriptionStatusFilter.ACTIVE -> KomiColors.Secondary
                    SubscriptionStatusFilter.TRIAL -> KomiColors.Cyan
                    SubscriptionStatusFilter.EXPIRED -> KomiColors.Error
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

        if (filteredSubscriptions.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.Subscriptions,
                title = "Sin suscripciones para mostrar",
                subtitle = if (state.superAdminSubscriptions.isEmpty()) {
                    "No hay suscripciones cargadas todavía."
                } else {
                    "No hay suscripciones que coincidan con la búsqueda o filtro."
                },
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 16.dp)
            ) {
                items(filteredSubscriptions, key = { it.id }) { subscription ->
                    SuperAdminSubscriptionCard(
                        subscription = subscription,
                        isOffline = state.isOffline,
                        isLoading = state.isLoading,
                        onExtendClick = {
                            pendingAction = SubscriptionConfirmAction(
                                subscription = subscription,
                                type = SubscriptionActionType.EXTEND_30
                            )
                        },
                        onActivateClick = {
                            pendingAction = SubscriptionConfirmAction(
                                subscription = subscription,
                                type = SubscriptionActionType.ACTIVATE
                            )
                        },
                        onSuspendClick = {
                            pendingAction = SubscriptionConfirmAction(
                                subscription = subscription,
                                type = SubscriptionActionType.SUSPEND
                            )
                        }
                    )
                }
            }
        }
    }

    pendingAction?.let { action ->
        val sub = action.subscription
        val title = when (action.type) {
            SubscriptionActionType.EXTEND_30 -> "Extender +30 días"
            SubscriptionActionType.ACTIVATE -> "Activar Suscripción"
            SubscriptionActionType.SUSPEND -> "Suspender Suscripción"
        }
        val body = when (action.type) {
            SubscriptionActionType.EXTEND_30 ->
                "¿Confirmas extender 30 días adicionales y mantener activa la suscripción de \"${sub.accountName}\" (${sub.planName})?"
            SubscriptionActionType.ACTIVATE ->
                "¿Confirmas activar la suscripción de \"${sub.accountName}\" (${sub.planName})?"
            SubscriptionActionType.SUSPEND ->
                "¿Confirmas suspender la suscripción de \"${sub.accountName}\"? El acceso operativo del restaurante quedará bloqueado."
        }
        val confirmColor = when (action.type) {
            SubscriptionActionType.EXTEND_30 -> KomiColors.Primary
            SubscriptionActionType.ACTIVATE -> KomiColors.Secondary
            SubscriptionActionType.SUSPEND -> KomiColors.Error
        }
        val confirmTextColor = when (action.type) {
            SubscriptionActionType.EXTEND_30 -> KomiColors.OnPrimary
            SubscriptionActionType.ACTIVATE -> KomiColors.OnSecondary
            SubscriptionActionType.SUSPEND -> KomiColors.OnError
        }

        AlertDialog(
            onDismissRequest = { pendingAction = null },
            containerColor = KomiColors.Surface,
            title = { Text(text = title, color = KomiColors.OnSurface) },
            text = { Text(text = body, color = KomiColors.OnSurfaceVariant) },
            confirmButton = {
                Button(
                    onClick = {
                        when (action.type) {
                            SubscriptionActionType.EXTEND_30 ->
                                viewModel.updateSubscriptionStatus(sub.id, "active", 30)
                            SubscriptionActionType.ACTIVATE ->
                                viewModel.updateSubscriptionStatus(sub.id, "active", null)
                            SubscriptionActionType.SUSPEND ->
                                viewModel.updateSubscriptionStatus(sub.id, "paused", null)
                        }
                        pendingAction = null
                    },
                    enabled = !state.isOffline,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = confirmColor,
                        contentColor = confirmTextColor
                    )
                ) {
                    Text("Confirmar", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingAction = null }) {
                    Text("Cancelar", color = KomiColors.OnSurfaceVariant)
                }
            }
        )
    }
}

@Composable
private fun SuperAdminSubscriptionCard(
    subscription: SuperAdminSubscriptionItem,
    isOffline: Boolean,
    isLoading: Boolean,
    onExtendClick: () -> Unit,
    onActivateClick: () -> Unit,
    onSuspendClick: () -> Unit
) {
    val status = subscription.status.orEmpty()
    val (statusLabel, statusColor) = formatSubscriptionStatus(status)
    val isAnnual = subscription.billingCycle.orEmpty().lowercase(Locale.US) in listOf("annual", "yearly")
    val cycleLabel = if (isAnnual) "Anual" else "Mensual"
    val cycleSuffix = if (isAnnual) "/año" else "/mes"
    val actionsEnabled = !isOffline && !isLoading
    val isActive = status.equals("active", ignoreCase = true)
    val isTrial = status.equals("trial", ignoreCase = true)

    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
        border = BorderStroke(
            width = 1.dp,
            color = if (isSubscriptionExpiredOrPaused(status)) {
                KomiColors.Error.copy(alpha = 0.45f)
            } else {
                KomiColors.Outline
            }
        ),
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
                        text = subscription.accountName,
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
                            text = subscription.planName.ifBlank { "Plan" },
                            color = KomiColors.Primary
                        )
                        StatusPill(
                            text = cycleLabel,
                            color = KomiColors.Cyan
                        )
                    }
                }
                Spacer(modifier = Modifier.width(8.dp))
                StatusPill(text = statusLabel, color = statusColor)
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${formatSoles(subscription.price.toDouble())}$cycleSuffix",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = KomiColors.Primary
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Autorenew,
                        contentDescription = null,
                        tint = if (subscription.autoRenew) KomiColors.Secondary else KomiColors.OnSurfaceVariant,
                        modifier = Modifier.size(14.dp)
                    )
                    Text(
                        text = if (subscription.autoRenew) "Auto-renovación" else "Manual",
                        style = MaterialTheme.typography.labelSmall,
                        color = if (subscription.autoRenew) KomiColors.Secondary else KomiColors.OnSurfaceVariant
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.CalendarMonth,
                    contentDescription = null,
                    tint = KomiColors.OnSurfaceVariant,
                    modifier = Modifier.size(15.dp)
                )
                Text(
                    text = "Próx. cobro: ${formatBillingDate(subscription.nextBillingDate.orEmpty())}",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
            }

            HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.5f))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onExtendClick,
                    enabled = actionsEnabled,
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Primary,
                        contentColor = KomiColors.OnPrimary,
                        disabledContainerColor = KomiColors.SurfaceVariant,
                        disabledContentColor = KomiColors.OnSurfaceVariant
                    ),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Update,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "Extender +30d",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (!isActive) {
                    Button(
                        onClick = onActivateClick,
                        enabled = actionsEnabled,
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Secondary,
                            contentColor = KomiColors.OnSecondary,
                            disabledContainerColor = KomiColors.SurfaceVariant,
                            disabledContentColor = KomiColors.OnSurfaceVariant
                        ),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                        modifier = Modifier.weight(0.85f)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.CheckCircle,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Activar",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }
                }

                if (isActive || isTrial) {
                    OutlinedButton(
                        onClick = onSuspendClick,
                        enabled = actionsEnabled,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(
                            width = 1.dp,
                            color = if (actionsEnabled) KomiColors.Error else KomiColors.Outline
                        ),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                        modifier = Modifier.weight(0.85f)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.PauseCircle,
                            contentDescription = null,
                            tint = if (actionsEnabled) KomiColors.Error else KomiColors.OnSurfaceVariant,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Suspender",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = if (actionsEnabled) KomiColors.Error else KomiColors.OnSurfaceVariant,
                            maxLines = 1
                        )
                    }
                }
            }

            if (isOffline) {
                Text(
                    text = "Conéctate a internet para modificar esta suscripción.",
                    style = MaterialTheme.typography.labelSmall,
                    color = KomiColors.Error
                )
            }
        }
    }
}

private fun isSubscriptionExpiredOrPaused(status: String): Boolean {
    return status.lowercase(Locale.US) in listOf(
        "expired",
        "past_due",
        "paused",
        "suspended",
        "canceled",
        "cancelled"
    )
}

private fun formatSubscriptionStatus(status: String): Pair<String, Color> {
    return when (status.lowercase(Locale.US)) {
        "active" -> "Activa" to KomiColors.Secondary
        "trial" -> "Prueba" to KomiColors.Cyan
        "expired", "past_due" -> "Vencida" to KomiColors.Error
        "paused", "suspended" -> "Suspendida" to KomiColors.Primary
        "canceled", "cancelled" -> "Cancelada" to KomiColors.Error
        else -> (status.ifBlank { "Desconocida" }.replaceFirstChar { it.uppercase() }) to KomiColors.OnSurfaceVariant
    }
}

private fun formatBillingDate(rawDate: String): String {
    val trimmed = rawDate.trim()
    if (trimmed.isBlank()) return "Sin fecha"
    val parsedMs = parseIsoDateMs(trimmed)
    if (parsedMs != null) {
        return SimpleDateFormat("dd/MM/yyyy", Locale.getDefault()).format(Date(parsedMs))
    }
    if (trimmed.length >= 10 && trimmed[4] == '-' && trimmed[7] == '-') {
        val parts = trimmed.substring(0, 10).split("-")
        if (parts.size == 3) {
            return "${parts[2]}/${parts[1]}/${parts[0]}"
        }
    }
    return trimmed
}
