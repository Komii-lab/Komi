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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Autorenew
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.PauseCircle
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Subscriptions
import androidx.compose.material.icons.filled.Tune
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
import androidx.compose.runtime.LaunchedEffect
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
import app.komi.staff.data.SuperAdminPendingPaymentItem
import app.komi.staff.data.SuperAdminSubscriptionItem
import app.komi.staff.ui.components.PaymentMethodBrandIcon
import app.komi.staff.ui.components.paymentMethodBrandColor
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatLimaDateTime
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.ui.theme.formatVigenciaLabel
import app.komi.staff.ui.theme.parseIsoDateMs
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private enum class SubscriptionsTab(val label: String) {
    SUBSCRIPTIONS("Suscripciones"),
    PENDING_PAYMENTS("Pagos Pendientes")
}

private enum class SubscriptionStatusFilter(val label: String) {
    ALL("Todas"),
    ACTIVE("Activas"),
    TRIAL("Prueba"),
    PAUSED("Pausadas"),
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
    var activeTab by remember { mutableStateOf(SubscriptionsTab.SUBSCRIPTIONS) }
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf(SubscriptionStatusFilter.ALL) }
    var pendingAction by remember { mutableStateOf<SubscriptionConfirmAction?>(null) }
    var managingSub by remember { mutableStateOf<SuperAdminSubscriptionItem?>(null) }
    var managingNotice by remember { mutableStateOf<String?>(null) }

    // Si backend devolvió REQUIRES_NEW_DEADLINE al intentar continuar/activar, abrir diálogo de fecha límite
    LaunchedEffect(state.requiresNewDeadlineSubId, state.superAdminSubscriptions) {
        val targetId = state.requiresNewDeadlineSubId
        if (!targetId.isNullOrBlank()) {
            val found = state.superAdminSubscriptions.firstOrNull { it.id == targetId }
            if (found != null) {
                managingSub = found
                managingNotice = "Esta suscripción ya venció. Define una nueva fecha límite o extiende días para reactivarla."
            }
            viewModel.clearRequiresNewDeadline()
        }
    }

    val pendingCount = remember(state.superAdminPendingPayments) {
        state.superAdminPendingPayments.count { it.status.equals("pending", ignoreCase = true) }
    }
    val activeCount = remember(state.superAdminSubscriptions) {
        state.superAdminSubscriptions.count { it.status.equals("active", ignoreCase = true) }
    }
    val trialCount = remember(state.superAdminSubscriptions) {
        state.superAdminSubscriptions.count { it.status.equals("trial", ignoreCase = true) }
    }
    val pausedCount = remember(state.superAdminSubscriptions) {
        state.superAdminSubscriptions.count {
            it.status.lowercase(Locale.US) in listOf("paused", "suspended")
        }
    }
    val expiredCount = remember(state.superAdminSubscriptions) {
        state.superAdminSubscriptions.count {
            it.status.lowercase(Locale.US) in listOf("expired", "past_due", "canceled", "cancelled")
        }
    }

    val filteredSubscriptions = remember(state.superAdminSubscriptions, searchQuery, selectedFilter) {
        val query = searchQuery.trim()
        state.superAdminSubscriptions.filter { sub ->
            val status = sub.status.lowercase(Locale.US).trim()
            val statusMatch = when (selectedFilter) {
                SubscriptionStatusFilter.ALL -> true
                SubscriptionStatusFilter.ACTIVE -> status == "active"
                SubscriptionStatusFilter.TRIAL -> status == "trial"
                SubscriptionStatusFilter.PAUSED -> status in listOf("paused", "suspended")
                SubscriptionStatusFilter.EXPIRED -> status in listOf("expired", "past_due", "canceled", "cancelled")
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
                text = "$activeCount activas • $pausedCount pausadas • $expiredCount vencidas",
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurfaceVariant
            )
        }

        // Tabs: Suscripciones vs Pagos Pendientes
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            SubscriptionsTab.entries.forEach { tab ->
                val selected = activeTab == tab
                val label = if (tab == SubscriptionsTab.PENDING_PAYMENTS && pendingCount > 0) {
                    "${tab.label} ($pendingCount)"
                } else {
                    tab.label
                }
                FilterChip(
                    selected = selected,
                    onClick = { activeTab = tab },
                    label = { Text(label, fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = KomiColors.Primary.copy(alpha = 0.2f),
                        selectedLabelColor = KomiColors.Primary,
                        containerColor = KomiColors.Surface,
                        labelColor = KomiColors.OnSurfaceVariant
                    )
                )
            }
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
                        text = "Sin conexión: editar fechas o aprobar pagos requiere internet.",
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.Error
                    )
                }
            }
        }

        if (activeTab == SubscriptionsTab.PENDING_PAYMENTS) {
            PendingPaymentsList(
                payments = state.superAdminPendingPayments,
                isOffline = state.isOffline,
                isLoading = state.isLoading,
                onApprove = { p -> viewModel.reviewPendingPayment(p.id, "approve") },
                onReject = { p -> viewModel.reviewPendingPayment(p.id, "reject", "Comprobante rechazado desde app") },
                modifier = Modifier.weight(1f)
            )
        } else {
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
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val counts = mapOf(
                    SubscriptionStatusFilter.ALL to state.superAdminSubscriptions.size,
                    SubscriptionStatusFilter.ACTIVE to activeCount,
                    SubscriptionStatusFilter.TRIAL to trialCount,
                    SubscriptionStatusFilter.PAUSED to pausedCount,
                    SubscriptionStatusFilter.EXPIRED to expiredCount
                )
                SubscriptionStatusFilter.entries.forEach { filter ->
                    val selected = selectedFilter == filter
                    val count = counts[filter] ?: 0
                    val chipColor = when (filter) {
                        SubscriptionStatusFilter.ALL -> KomiColors.Primary
                        SubscriptionStatusFilter.ACTIVE -> KomiColors.Secondary
                        SubscriptionStatusFilter.TRIAL -> KomiColors.Cyan
                        SubscriptionStatusFilter.PAUSED -> KomiColors.Primary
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
                            onManageClick = {
                                managingSub = subscription
                                managingNotice = null
                            },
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
    }

    pendingAction?.let { action ->
        val sub = action.subscription
        val title = when (action.type) {
            SubscriptionActionType.EXTEND_30 -> "Extender +30 días"
            SubscriptionActionType.ACTIVATE -> if (sub.status.equals("paused", ignoreCase = true)) "Continuar Suscripción" else "Activar Suscripción"
            SubscriptionActionType.SUSPEND -> "Pausar Suscripción"
        }
        val body = when (action.type) {
            SubscriptionActionType.EXTEND_30 ->
                "¿Confirmas extender 30 días adicionales y mantener activa la suscripción de \"${sub.accountName}\"?"
            SubscriptionActionType.ACTIVATE ->
                "¿Confirmas activar/continuar la suscripción de \"${sub.accountName}\"?"
            SubscriptionActionType.SUSPEND ->
                "¿Confirmas pausar la suscripción de \"${sub.accountName}\"? Se congelarán los días restantes y el acceso quedará bloqueado."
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
                                viewModel.updateSubscription(sub.id, newStatus = "active", extendDays = 30)
                            SubscriptionActionType.ACTIVATE ->
                                viewModel.updateSubscription(sub.id, newStatus = "active")
                            SubscriptionActionType.SUSPEND ->
                                viewModel.updateSubscription(sub.id, newStatus = "paused")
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

    managingSub?.let { sub ->
        ManageSubscriptionDialog(
            subscription = sub,
            notice = managingNotice,
            isOffline = state.isOffline,
            onDismiss = {
                managingSub = null
                managingNotice = null
            },
            onSave = { selectedStatus, deadlineIso ->
                viewModel.updateSubscription(
                    subscriptionId = sub.id,
                    newStatus = selectedStatus,
                    nextBillingDate = deadlineIso
                )
                managingSub = null
                managingNotice = null
            }
        )
    }
}

@Composable
private fun PendingPaymentsList(
    payments: List<SuperAdminPendingPaymentItem>,
    isOffline: Boolean,
    isLoading: Boolean,
    onApprove: (SuperAdminPendingPaymentItem) -> Unit,
    onReject: (SuperAdminPendingPaymentItem) -> Unit,
    modifier: Modifier = Modifier
) {
    if (payments.isEmpty()) {
        KomiEmptyState(
            icon = Icons.Filled.ReceiptLong,
            title = "Sin pagos pendientes",
            subtitle = "Las solicitudes de renovación enviadas desde la web o app aparecerán aquí.",
            modifier = modifier
        )
        return
    }

    LazyColumn(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(bottom = 16.dp)
    ) {
        items(payments, key = { it.id }) { payment ->
            val isPending = payment.status.equals("pending", ignoreCase = true)
            val statusColor = when (payment.status.lowercase(Locale.US)) {
                "approved" -> KomiColors.Secondary
                "rejected" -> KomiColors.Error
                else -> KomiColors.Primary
            }
            val statusLabel = when (payment.status.lowercase(Locale.US)) {
                "approved" -> "Aprobado"
                "rejected" -> "Rechazado"
                else -> "Pendiente"
            }

            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
                border = BorderStroke(1.dp, KomiColors.Outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = payment.accountName,
                                style = MaterialTheme.typography.titleMedium,
                                color = KomiColors.OnSurface
                            )
                            Text(
                                text = "${payment.planName} • ${if (payment.billingCycle == "annual") "Anual" else "Mensual"}",
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                        StatusPill(text = statusLabel, color = statusColor)
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        PaymentMethodBrandIcon(methodKey = payment.method, size = 20.dp)
                        Text(
                            text = "${formatSoles(payment.amount)} • ${payment.method.uppercase(Locale.US)} • Op: ${payment.reference}",
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.Bold,
                            color = paymentMethodBrandColor(payment.method)
                        )
                    }

                    if (payment.notes.isNotBlank()) {
                        Text(
                            text = payment.notes,
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                    }

                    if (isPending) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { onReject(payment) },
                                enabled = !isOffline && !isLoading,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, KomiColors.Error),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Rechazar", color = KomiColors.Error, fontWeight = FontWeight.Bold)
                            }
                            Button(
                                onClick = { onApprove(payment) },
                                enabled = !isOffline && !isLoading,
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = KomiColors.Secondary,
                                    contentColor = KomiColors.OnSecondary
                                ),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Aprobar", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ManageSubscriptionDialog(
    subscription: SuperAdminSubscriptionItem,
    notice: String?,
    isOffline: Boolean,
    onDismiss: () -> Unit,
    onSave: (status: String, nextBillingIsoLima: String) -> Unit
) {
    val limaTz = remember { TimeZone.getTimeZone("America/Lima") }
    val initialMs = remember(subscription.nextBillingDate) {
        parseIsoDateMs(subscription.nextBillingDate) ?: (System.currentTimeMillis() + 30L * 86_400_000L)
    }

    var selectedStatus by remember(subscription.id, notice) {
        mutableStateOf(
            if (notice != null && subscription.status.lowercase(Locale.US) in listOf("paused", "canceled", "expired")) {
                "active"
            } else {
                subscription.status.lowercase(Locale.US).ifBlank { "active" }
            }
        )
    }
    var dateText by remember(subscription.id) {
        mutableStateOf(
            SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = limaTz }.format(Date(initialMs))
        )
    }
    var timeText by remember(subscription.id) {
        mutableStateOf(
            SimpleDateFormat("HH:mm", Locale.US).apply { timeZone = limaTz }.format(Date(initialMs))
        )
    }
    var localError by remember { mutableStateOf<String?>(null) }

    fun applyLimaDateMs(ms: Long) {
        dateText = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = limaTz }.format(Date(ms))
        timeText = SimpleDateFormat("HH:mm", Locale.US).apply { timeZone = limaTz }.format(Date(ms))
        if (selectedStatus == "expired" && ms > System.currentTimeMillis()) {
            selectedStatus = "active"
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KomiColors.Surface,
        title = {
            Text(
                text = "Gestionar: ${subscription.accountName}",
                color = KomiColors.OnSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (!notice.isNullOrBlank()) {
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = KomiColors.Primary.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.5f))
                    ) {
                        Text(
                            text = notice,
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.Primary,
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                }

                Text("Estado", style = MaterialTheme.typography.labelMedium, color = KomiColors.OnSurfaceVariant)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(
                        "active" to "Activa",
                        "paused" to "Pausada",
                        "canceled" to "Cancelada",
                        "trial" to "Prueba",
                        "expired" to "Vencida"
                    ).forEach { (code, label) ->
                        FilterChip(
                            selected = selectedStatus == code,
                            onClick = { selectedStatus = code },
                            label = { Text(label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = KomiColors.Primary.copy(alpha = 0.2f),
                                selectedLabelColor = KomiColors.Primary
                            )
                        )
                    }
                }

                Text("Prórroga rápida", style = MaterialTheme.typography.labelMedium, color = KomiColors.OnSurfaceVariant)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(7, 15, 30).forEach { days ->
                        OutlinedButton(
                            onClick = {
                                val currentMs = parseIsoDateMs("${dateText.trim()}T${timeText.trim()}") ?: System.currentTimeMillis()
                                val baseMs = maxOf(currentMs, System.currentTimeMillis())
                                applyLimaDateMs(baseMs + days * 86_400_000L)
                            },
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                        ) {
                            Text("+$days d", style = MaterialTheme.typography.labelSmall)
                        }
                    }
                    OutlinedButton(
                        onClick = {
                            val now = System.currentTimeMillis()
                            val currentMs = parseIsoDateMs("${dateText.trim()}T${timeText.trim()}") ?: now
                            val refMs = maxOf(currentMs, now)
                            val cal = Calendar.getInstance(limaTz).apply {
                                timeInMillis = refMs
                                set(Calendar.DAY_OF_MONTH, getActualMaximum(Calendar.DAY_OF_MONTH))
                                set(Calendar.HOUR_OF_DAY, 23)
                                set(Calendar.MINUTE, 59)
                                set(Calendar.SECOND, 0)
                            }
                            applyLimaDateMs(cal.timeInMillis)
                        },
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                    ) {
                        Text("Fin de mes", style = MaterialTheme.typography.labelSmall)
                    }
                }

                OutlinedTextField(
                    value = dateText,
                    onValueChange = {
                        dateText = it
                        localError = null
                    },
                    label = { Text("Fecha límite (YYYY-MM-DD)") },
                    placeholder = { Text("2026-12-31") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = timeText,
                    onValueChange = {
                        timeText = it
                        localError = null
                    },
                    label = { Text("Hora límite Lima (HH:mm)") },
                    placeholder = { Text("23:59") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                if (!localError.isNullOrBlank()) {
                    Text(
                        text = localError.orEmpty(),
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.Error
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val d = dateText.trim()
                    val t = timeText.trim().ifBlank { "23:59" }
                    if (!Regex("""^\d{4}-\d{2}-\d{2}$""").matches(d)) {
                        localError = "Formato de fecha inválido (usa YYYY-MM-DD)."
                        return@Button
                    }
                    if (!Regex("""^\d{2}:\d{2}$""").matches(t)) {
                        localError = "Formato de hora inválido (usa HH:mm)."
                        return@Button
                    }
                    val parsed = parseIsoDateMs("${d}T${t}:00-05:00")
                    if (parsed == null) {
                        localError = "Fecha u hora inválida."
                        return@Button
                    }
                    onSave(selectedStatus, "${d}T${t}:00-05:00")
                },
                enabled = !isOffline,
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Primary,
                    contentColor = KomiColors.OnPrimary
                )
            ) {
                Text("Guardar cambios", fontWeight = FontWeight.Bold)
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
private fun SuperAdminSubscriptionCard(
    subscription: SuperAdminSubscriptionItem,
    isOffline: Boolean,
    isLoading: Boolean,
    onManageClick: () -> Unit,
    onExtendClick: () -> Unit,
    onActivateClick: () -> Unit,
    onSuspendClick: () -> Unit
) {
    val status = subscription.status.lowercase(Locale.US).trim()
    val (statusLabel, statusColor) = formatSubscriptionStatus(status)
    val isAnnual = subscription.billingCycle.lowercase(Locale.US) in listOf("annual", "yearly")
    val cycleLabel = if (isAnnual) "Anual" else "Mensual"
    val cycleSuffix = if (isAnnual) "/año" else "/mes"
    val actionsEnabled = !isOffline && !isLoading
    val isActive = status == "active"
    val isTrial = status == "trial"
    val isPaused = status == "paused" || status == "suspended"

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
                    text = "${formatSoles(subscription.price)}$cycleSuffix",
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

            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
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
                        text = "Límite: ${formatLimaDateTime(subscription.nextBillingDate)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.OnSurfaceVariant
                    )
                }
                Text(
                    text = formatVigenciaLabel(
                        isoString = subscription.nextBillingDate,
                        status = status,
                        pausedRemainingMs = subscription.pausedRemainingMs
                    ),
                    style = MaterialTheme.typography.labelSmall,
                    color = statusColor,
                    fontWeight = FontWeight.SemiBold
                )
            }

            HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.5f))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                OutlinedButton(
                    onClick = onManageClick,
                    enabled = actionsEnabled,
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Tune,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "Fecha",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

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
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                    modifier = Modifier.weight(0.9f)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Update,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(3.dp))
                    Text(
                        text = "+30d",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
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
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = if (isPaused) Icons.Filled.PlayArrow else Icons.Filled.CheckCircle,
                            contentDescription = null,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(3.dp))
                        Text(
                            text = if (isPaused) "Seguir" else "Activar",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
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
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.PauseCircle,
                            contentDescription = null,
                            tint = if (actionsEnabled) KomiColors.Error else KomiColors.OnSurfaceVariant,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(3.dp))
                        Text(
                            text = "Pausar",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = if (actionsEnabled) KomiColors.Error else KomiColors.OnSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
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
        "paused", "suspended" -> "Pausada" to KomiColors.Primary
        "canceled", "cancelled" -> "Cancelada" to KomiColors.Error
        else -> (status.ifBlank { "Desconocida" }.replaceFirstChar { it.uppercase() }) to KomiColors.OnSurfaceVariant
    }
}
