package app.komi.staff.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Store
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.Subscriptions
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.AppSection
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState

@Composable
fun SuperAdminOverviewScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    val user = state.session?.user
    val overview = state.superAdminOverview
    val totalAccounts = overview?.totalAccounts?.toInt() ?: 0
    val activeSubscriptions = overview?.activeSubscriptions?.toInt() ?: 0
    val mrr = overview?.mrr?.toDouble() ?: 0.0
    val totalProcessedSales = overview?.totalProcessedSales?.toDouble() ?: 0.0
    val totalUsers = overview?.totalUsers?.toInt() ?: 0
    val pendingApprovalsCount = overview?.pendingApprovalsCount?.toInt() ?: 0

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // SuperAdmin Root Banner
        item {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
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
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        StatusPill(
                            text = "ACCESO ROOT SAAS",
                            color = KomiColors.Primary,
                            icon = Icons.Filled.AdminPanelSettings
                        )
                        if (state.isOffline) {
                            StatusPill(
                                text = "Offline",
                                color = KomiColors.Error,
                                icon = Icons.Filled.CloudOff
                            )
                        } else if (state.isRefreshing) {
                            CircularProgressIndicator(
                                color = KomiColors.Primary,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = user?.name?.ifBlank { "SuperAdmin Komi" } ?: "SuperAdmin Komi",
                            style = MaterialTheme.typography.titleLarge,
                            color = KomiColors.OnSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        val email = user?.email.orEmpty()
                        if (email.isNotBlank()) {
                            Text(
                                text = email,
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Text(
                        text = "Consola global de cuentas, métricas SaaS y cobranzas",
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.Cyan
                    )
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
                    SuperAdminKpiCard(
                        title = "Cuentas SaaS",
                        value = totalAccounts.toString(),
                        subtitle = "$activeSubscriptions activas",
                        accent = KomiColors.Cyan,
                        icon = Icons.Filled.Store,
                        modifier = Modifier.weight(1f)
                    )
                    SuperAdminKpiCard(
                        title = "MRR Mensual",
                        value = formatSoles(mrr),
                        subtitle = "Ingreso recurrente",
                        accent = KomiColors.Secondary,
                        icon = Icons.AutoMirrored.Filled.TrendingUp,
                        modifier = Modifier.weight(1f)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SuperAdminKpiCard(
                        title = "GMV Facturado",
                        value = formatSoles(totalProcessedSales),
                        subtitle = "Volumen procesado",
                        accent = KomiColors.Primary,
                        icon = Icons.Filled.Payments,
                        modifier = Modifier.weight(1f)
                    )
                    SuperAdminKpiCard(
                        title = "Usuarios Totales",
                        value = totalUsers.toString(),
                        subtitle = "Staff y propietarios",
                        accent = KomiColors.PurpleYape,
                        icon = Icons.Filled.Group,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Pending Approvals Alert Card
        if (pendingApprovalsCount > 0) {
            item {
                Card(
                    onClick = { viewModel.selectSection(AppSection.SA_SUBSCRIPTIONS) },
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = KomiColors.Error.copy(alpha = 0.14f)),
                    border = BorderStroke(1.5.dp, KomiColors.Error.copy(alpha = 0.55f)),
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
                            color = KomiColors.Error.copy(alpha = 0.22f),
                            modifier = Modifier.size(42.dp)
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.NotificationsActive,
                                    contentDescription = null,
                                    tint = KomiColors.Error,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }

                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(
                                text = "$pendingApprovalsCount ${if (pendingApprovalsCount == 1) "aprobación pendiente" else "aprobaciones pendientes"}",
                                style = MaterialTheme.typography.titleMedium,
                                color = KomiColors.OnSurface
                            )
                            Text(
                                text = "Toca para revisar suscripciones y cobranzas",
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.Error,
                                fontWeight = FontWeight.SemiBold
                            )
                        }

                        Icon(
                            imageVector = Icons.Filled.ChevronRight,
                            contentDescription = "Ir a Suscripciones",
                            tint = KomiColors.Error
                        )
                    }
                }
            }
        }

        // Quick Navigation Cards
        item {
            Text(
                text = "Navegación Rápida",
                style = MaterialTheme.typography.titleMedium,
                color = KomiColors.OnSurface,
                modifier = Modifier.padding(top = 2.dp)
            )
        }

        item {
            SuperAdminNavCard(
                title = "Gestionar Restaurantes",
                subtitle = "${state.superAdminAccounts.size} restaurantes • Soporte e impersonación",
                icon = Icons.Filled.Storefront,
                accent = KomiColors.Primary,
                onClick = { viewModel.selectSection(AppSection.SA_ACCOUNTS) }
            )
        }

        item {
            SuperAdminNavCard(
                title = "Suscripciones y Cobranzas",
                subtitle = "${state.superAdminSubscriptions.size} suscripciones • Activar, suspender y extender",
                icon = Icons.Filled.Subscriptions,
                accent = KomiColors.Secondary,
                onClick = { viewModel.selectSection(AppSection.SA_SUBSCRIPTIONS) }
            )
        }

        item {
            SuperAdminNavCard(
                title = "Ajustes / Cuenta",
                subtitle = "Estado de red, caché offline y cierre de sesión",
                icon = Icons.Filled.Settings,
                accent = KomiColors.Cyan,
                onClick = { viewModel.selectSection(AppSection.PROFILE) }
            )
        }
    }
}

@Composable
private fun SuperAdminKpiCard(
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
private fun SuperAdminNavCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accent: Color,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = KomiColors.Surface),
        border = BorderStroke(1.dp, KomiColors.Outline),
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
                color = accent.copy(alpha = 0.16f),
                modifier = Modifier.size(44.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = accent,
                        modifier = Modifier.size(22.dp)
                    )
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    color = KomiColors.OnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Icon(
                imageVector = Icons.Filled.ChevronRight,
                contentDescription = null,
                tint = KomiColors.OnSurfaceVariant
            )
        }
    }
}
