package app.komi.staff.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PauseCircle
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.komi.staff.data.TenantSubscriptionStatus
import app.komi.staff.ui.components.PaymentMethodBrandIcon
import app.komi.staff.ui.components.PlinBrandIcon
import app.komi.staff.ui.components.WhatsAppBrandIcon
import app.komi.staff.ui.components.YapeBrandIcon
import app.komi.staff.ui.components.paymentMethodBrandColor
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.net.URLEncoder
import java.util.Locale

@Composable
fun SubscriptionBlockedScreen(
    state: UiState,
    subStatus: TenantSubscriptionStatus,
    viewModel: MainViewModel
) {
    val context = LocalContext.current
    var showRenewalForm by remember { mutableStateOf(false) }
    var selectedMethod by remember { mutableStateOf("yape") }
    var selectedCycle by remember(subStatus.billingCycle) {
        mutableStateOf(if (subStatus.billingCycle == "annual") "annual" else "monthly")
    }
    var reference by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }

    val reason = subStatus.reason.lowercase(Locale.US)
    val badgeInfo = when (reason) {
        "canceled", "cancelled" -> "Suscripción Cancelada" to KomiColors.Error
        "paused" -> "Suscripción Pausada" to KomiColors.Primary
        "suspended" -> "Acceso Suspendido" to KomiColors.Primary
        else -> "Renovación Pendiente" to KomiColors.Error
    }
    val cycleLabel = if (subStatus.billingCycle == "annual") "/ año" else "/ mes"

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(KomiColors.Background)
            .statusBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
            border = BorderStroke(1.dp, KomiColors.Outline)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(
                    modifier = Modifier.size(64.dp),
                    shape = CircleShape,
                    color = badgeInfo.second.copy(alpha = 0.14f),
                    border = BorderStroke(1.5.dp, badgeInfo.second.copy(alpha = 0.45f))
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (reason == "paused") Icons.Filled.PauseCircle else Icons.Filled.Lock,
                            contentDescription = null,
                            tint = badgeInfo.second,
                            modifier = Modifier.size(32.dp)
                        )
                    }
                }

                StatusPill(text = badgeInfo.first, color = badgeInfo.second)

                Text(
                    text = subStatus.title.ifBlank { "Suscripción Inactiva" },
                    style = MaterialTheme.typography.headlineSmall,
                    color = KomiColors.OnSurface,
                    textAlign = TextAlign.Center
                )

                Text(
                    text = subStatus.message.ifBlank {
                        "Tu cuenta no puede operar en este momento. Regulariza o solicita la reactivación de tu membresía."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant,
                    textAlign = TextAlign.Center
                )

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = KomiColors.SurfaceVariant,
                    border = BorderStroke(1.dp, KomiColors.Outline)
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Restaurante", style = MaterialTheme.typography.bodySmall, color = KomiColors.OnSurfaceVariant)
                            Text(
                                subStatus.accountName.ifBlank { state.session?.user?.restaurantName.orEmpty() },
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Bold,
                                color = KomiColors.OnSurface
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Plan", style = MaterialTheme.typography.bodySmall, color = KomiColors.OnSurfaceVariant)
                            Text(
                                subStatus.planName.ifBlank { "Starter" },
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Bold,
                                color = KomiColors.Primary
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Monto", style = MaterialTheme.typography.bodySmall, color = KomiColors.OnSurfaceVariant)
                            Text(
                                "${formatSoles(subStatus.price)} $cycleLabel",
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Bold,
                                color = KomiColors.Secondary
                            )
                        }
                    }
                }

                // Datos de pago si están activos
                val pd = subStatus.paymentDetails
                val clipboard = LocalClipboardManager.current
                var copiedKey by remember { mutableStateOf<String?>(null) }
                if ((pd.yapeActive && pd.yapeNumber.isNotBlank()) || (pd.bankActive && pd.bankAccount.isNotBlank())) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        color = KomiColors.SurfaceVariant,
                        border = BorderStroke(1.dp, KomiColors.Outline)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "Cuentas de Pago Disponibles",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = KomiColors.OnSurface
                            )
                            if (pd.yapeActive && pd.yapeNumber.isNotBlank()) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    YapeBrandIcon(size = 20.dp)
                                    PlinBrandIcon(size = 20.dp)
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Yape / Plin: ${pd.yapeNumber}",
                                            style = MaterialTheme.typography.bodySmall,
                                            fontWeight = FontWeight.SemiBold,
                                            color = KomiColors.OnSurface
                                        )
                                        if (pd.yapeHolder.isNotBlank()) {
                                            Text(
                                                text = "Titular: ${pd.yapeHolder}",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = KomiColors.OnSurfaceVariant
                                            )
                                        }
                                    }
                                    IconButton(
                                        onClick = {
                                            clipboard.setText(AnnotatedString(pd.yapeNumber))
                                            copiedKey = "yape"
                                        },
                                        modifier = Modifier.size(32.dp)
                                    ) {
                                        Icon(
                                            imageVector = if (copiedKey == "yape") Icons.Filled.Check else Icons.Filled.ContentCopy,
                                            contentDescription = "Copiar número Yape/Plin",
                                            tint = if (copiedKey == "yape") KomiColors.Secondary else KomiColors.OnSurfaceVariant,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                            }
                            if (pd.bankActive && pd.bankAccount.isNotBlank()) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    PaymentMethodBrandIcon(methodKey = "transferencia", size = 20.dp)
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "${pd.bankName.ifBlank { "Banco" }}: ${pd.bankAccount}",
                                            style = MaterialTheme.typography.bodySmall,
                                            fontWeight = FontWeight.SemiBold,
                                            color = KomiColors.OnSurface
                                        )
                                        if (pd.bankCci.isNotBlank()) {
                                            Text(
                                                text = "CCI: ${pd.bankCci}",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = KomiColors.OnSurfaceVariant
                                            )
                                        }
                                        if (pd.bankHolder.isNotBlank()) {
                                            Text(
                                                text = "Titular: ${pd.bankHolder}",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = KomiColors.OnSurfaceVariant
                                            )
                                        }
                                    }
                                    IconButton(
                                        onClick = {
                                            val toCopy = pd.bankCci.ifBlank { pd.bankAccount }
                                            clipboard.setText(AnnotatedString(toCopy))
                                            copiedKey = "bank"
                                        },
                                        modifier = Modifier.size(32.dp)
                                    ) {
                                        Icon(
                                            imageVector = if (copiedKey == "bank") Icons.Filled.Check else Icons.Filled.ContentCopy,
                                            contentDescription = "Copiar cuenta bancaria",
                                            tint = if (copiedKey == "bank") KomiColors.Secondary else KomiColors.OnSurfaceVariant,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Formulario colapsable de solicitud / constancia de pago
                OutlinedButton(
                    onClick = { showRenewalForm = !showRenewalForm },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.6f))
                ) {
                    Icon(
                        imageVector = Icons.Filled.Send,
                        contentDescription = null,
                        tint = KomiColors.Primary,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.size(6.dp))
                    Text(
                        text = "Enviar constancia / Solicitar renovación",
                        color = KomiColors.Primary,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f)
                    )
                    Icon(
                        imageVector = if (showRenewalForm) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                        contentDescription = null,
                        tint = KomiColors.Primary
                    )
                }

                if (showRenewalForm) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        color = KomiColors.SurfaceVariant,
                        border = BorderStroke(1.dp, KomiColors.Outline)
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text("Método de pago", style = MaterialTheme.typography.labelSmall, color = KomiColors.OnSurfaceVariant)
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                listOf("yape" to "Yape", "plin" to "Plin", "transferencia" to "Banco").forEach { (key, label) ->
                                    val brandAccent = paymentMethodBrandColor(key)
                                    FilterChip(
                                        selected = selectedMethod == key,
                                        onClick = { selectedMethod = key },
                                        leadingIcon = {
                                            PaymentMethodBrandIcon(methodKey = key, size = 16.dp)
                                        },
                                        label = { Text(label) },
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = brandAccent.copy(alpha = 0.22f),
                                            selectedLabelColor = brandAccent
                                        )
                                    )
                                }
                            }

                            Text("Ciclo", style = MaterialTheme.typography.labelSmall, color = KomiColors.OnSurfaceVariant)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(
                                    selected = selectedCycle == "monthly",
                                    onClick = { selectedCycle = "monthly" },
                                    label = { Text("Mensual") },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = KomiColors.Secondary.copy(alpha = 0.2f),
                                        selectedLabelColor = KomiColors.Secondary
                                    )
                                )
                                FilterChip(
                                    selected = selectedCycle == "annual",
                                    onClick = { selectedCycle = "annual" },
                                    label = { Text("Anual") },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = KomiColors.Secondary.copy(alpha = 0.2f),
                                        selectedLabelColor = KomiColors.Secondary
                                    )
                                )
                            }

                            OutlinedTextField(
                                value = reference,
                                onValueChange = { reference = it },
                                label = { Text("N° de operación / referencia *") },
                                placeholder = { Text("Ej. YAPE-849201") },
                                singleLine = true,
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = KomiColors.Primary,
                                    unfocusedBorderColor = KomiColors.Outline,
                                    focusedTextColor = KomiColors.OnSurface,
                                    unfocusedTextColor = KomiColors.OnSurface
                                ),
                                modifier = Modifier.fillMaxWidth()
                            )

                            OutlinedTextField(
                                value = notes,
                                onValueChange = { notes = it },
                                label = { Text("Nota opcional") },
                                placeholder = { Text("Titular o comentario") },
                                singleLine = true,
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = KomiColors.Primary,
                                    unfocusedBorderColor = KomiColors.Outline,
                                    focusedTextColor = KomiColors.OnSurface,
                                    unfocusedTextColor = KomiColors.OnSurface
                                ),
                                modifier = Modifier.fillMaxWidth()
                            )

                            if (!state.renewalErrorMessage.isNullOrBlank()) {
                                Text(
                                    text = state.renewalErrorMessage,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KomiColors.Error
                                )
                            }
                            if (!state.renewalSubmittedMessage.isNullOrBlank()) {
                                Text(
                                    text = state.renewalSubmittedMessage,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KomiColors.Secondary,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }

                            Button(
                                onClick = {
                                    viewModel.submitRenewalRequest(
                                        method = selectedMethod,
                                        reference = reference,
                                        billingCycle = selectedCycle,
                                        notes = notes
                                    )
                                },
                                enabled = !state.renewalSubmitting && !state.isOffline,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = KomiColors.Primary,
                                    contentColor = KomiColors.OnPrimary
                                ),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                if (state.renewalSubmitting) {
                                    CircularProgressIndicator(
                                        color = KomiColors.OnPrimary,
                                        strokeWidth = 2.dp,
                                        modifier = Modifier.size(18.dp)
                                    )
                                } else {
                                    Text("Enviar para validación", fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }

                // Botón WhatsApp con logo oficial
                Button(
                    onClick = {
                        val digits = subStatus.contactPhone.replace(Regex("\\D"), "").ifBlank { "983495868" }
                        val waPhone = if (digits.length == 9) "51$digits" else digits
                        val msg = "Hola equipo de Komi SaaS, necesito renovar/reactivar la suscripción de " +
                            "\"${subStatus.accountName}\" (Plan: ${subStatus.planName} - ${formatSoles(subStatus.price)} $cycleLabel)."
                        val encoded = URLEncoder.encode(msg, "UTF-8")
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$waPhone?text=$encoded"))
                        runCatching { context.startActivity(intent) }
                    },
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.WhatsAppGreen,
                        contentColor = KomiColors.OnSecondary
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    WhatsAppBrandIcon(size = 20.dp)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Contactar Soporte por WhatsApp", fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.width(6.dp))
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                }

                // Verificar estado nuevamente
                OutlinedButton(
                    onClick = { viewModel.checkTenantSubscription(force = true) },
                    enabled = !state.isRefreshing,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        imageVector = Icons.Filled.Refresh,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.size(6.dp))
                    Text(
                        text = if (state.isRefreshing) "Verificando estado..." else "Ya realicé el pago / Verificar estado",
                        fontWeight = FontWeight.SemiBold
                    )
                }

                HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.5f))

                TextButton(
                    onClick = { viewModel.logout() },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Logout,
                        contentDescription = null,
                        tint = KomiColors.OnSurfaceVariant,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.size(6.dp))
                    Text("Cerrar sesión o cambiar de cuenta", color = KomiColors.OnSurfaceVariant)
                }
            }
        }
    }
}
