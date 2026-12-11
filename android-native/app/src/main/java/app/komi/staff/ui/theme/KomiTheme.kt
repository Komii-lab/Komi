package app.komi.staff.ui.theme

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

object KomiColors {
    val Background = Color(0xFF0C0A09)
    val Surface = Color(0xFF1C1917)
    val SurfaceVariant = Color(0xFF292524)
    val Primary = Color(0xFFF59E0B)
    val OnPrimary = Color(0xFF1C1917)
    val Secondary = Color(0xFF10B981)
    val OnSecondary = Color(0xFF052E16)
    val Error = Color(0xFFF43F5E)
    val OnError = Color(0xFFFAFAF9)
    val Outline = Color(0xFF44403C)
    val OnSurface = Color(0xFFFAFAF9)
    val OnSurfaceVariant = Color(0xFFA8A29E)

    val Cyan = Color(0xFF06B6D4)
    val PurpleYape = Color(0xFFA855F7)
    val YapeBrandBg = Color(0xFF742284)
    val TealPlin = Color(0xFF14B8A6)
    val PlinBrandBg = Color(0xFF00D0B7)
    val BlueCard = Color(0xFF3B82F6)
    val CardViolet = Color(0xFF8B5CF6)
    val TransferAmber = Color(0xFFF59E0B)
    val WhatsAppGreen = Color(0xFF25D366)
}

private val KomiDarkColorScheme = darkColorScheme(
    primary = KomiColors.Primary,
    onPrimary = KomiColors.OnPrimary,
    primaryContainer = Color(0xFF451A03),
    onPrimaryContainer = Color(0xFFFDE68A),
    secondary = KomiColors.Secondary,
    onSecondary = KomiColors.OnSecondary,
    secondaryContainer = Color(0xFF064E3B),
    onSecondaryContainer = Color(0xFFA7F3D0),
    tertiary = KomiColors.Cyan,
    onTertiary = Color(0xFF083344),
    background = KomiColors.Background,
    onBackground = KomiColors.OnSurface,
    surface = KomiColors.Surface,
    onSurface = KomiColors.OnSurface,
    surfaceVariant = KomiColors.SurfaceVariant,
    onSurfaceVariant = KomiColors.OnSurfaceVariant,
    error = KomiColors.Error,
    onError = KomiColors.OnError,
    errorContainer = Color(0xFF4C0519),
    onErrorContainer = Color(0xFFFECDD3),
    outline = KomiColors.Outline,
    outlineVariant = Color(0xFF292524)
)

private val KomiTypography = Typography(
    headlineSmall = TextStyle(
        fontSize = 22.sp,
        fontWeight = FontWeight.Bold,
        lineHeight = 28.sp
    ),
    titleLarge = TextStyle(
        fontSize = 18.sp,
        fontWeight = FontWeight.Bold,
        lineHeight = 24.sp
    ),
    titleMedium = TextStyle(
        fontSize = 16.sp,
        fontWeight = FontWeight.SemiBold,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontSize = 14.sp,
        fontWeight = FontWeight.Normal,
        lineHeight = 20.sp
    ),
    bodySmall = TextStyle(
        fontSize = 12.sp,
        fontWeight = FontWeight.Normal,
        lineHeight = 16.sp
    ),
    labelMedium = TextStyle(
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        lineHeight = 16.sp
    ),
    labelSmall = TextStyle(
        fontSize = 11.sp,
        fontWeight = FontWeight.SemiBold,
        lineHeight = 14.sp
    )
)

@Composable
fun KomiTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = KomiDarkColorScheme,
        typography = KomiTypography,
        content = content
    )
}

fun formatSoles(amount: Double): String {
    val safe = if (amount.isNaN() || amount.isInfinite()) 0.0 else amount
    return String.format(Locale.US, "S/ %.2f", safe)
}

fun formatEpochTimestamp(epochMs: Long): String {
    if (epochMs <= 0L) return "Nunca"
    return SimpleDateFormat("dd/MM HH:mm:ss", Locale.getDefault()).format(Date(epochMs))
}

fun parseIsoDateMs(isoString: String): Long? {
    val cleaned = isoString.trim()
    if (cleaned.isBlank()) return null

    val normalized = when {
        Regex("""^\d{4}-\d{2}-\d{2}$""").matches(cleaned) -> "${cleaned}T23:59:59.000-05:00"
        Regex("""^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$""").matches(cleaned) ->
            "${cleaned.replace(' ', 'T')}:00.000-05:00"
        Regex("""^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}$""").matches(cleaned) ->
            "${cleaned.replace(' ', 'T')}.000-05:00"
        else -> {
            var s = cleaned.replace(' ', 'T')
            if (s.endsWith("Z")) {
                s = s.dropLast(1) + "+00:00"
            }
            val tzRegex = Regex("""^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?([+-]\d{2}:?\d{2})?$""")
            val m = tzRegex.matchEntire(s)
            if (m != null) {
                val base = m.groupValues[1]
                val fracRaw = m.groupValues[2]
                val millis = if (fracRaw.isEmpty()) "000" else fracRaw.padEnd(3, '0').take(3)
                var tz = m.groupValues[3].ifEmpty { "-05:00" }
                if (tz.length == 5) {
                    tz = tz.substring(0, 3) + ":" + tz.substring(3)
                }
                "$base.$millis$tz"
            } else {
                s
            }
        }
    }

    val patterns = listOf(
        "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
        "yyyy-MM-dd'T'HH:mm:ssXXX",
        "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
        "yyyy-MM-dd'T'HH:mm:ss'Z'",
        "yyyy-MM-dd HH:mm:ss"
    )
    for (pattern in patterns) {
        try {
            val sdf = SimpleDateFormat(pattern, Locale.US).apply {
                if (pattern.endsWith("'Z'")) {
                    timeZone = TimeZone.getTimeZone("UTC")
                }
            }
            val parsed = sdf.parse(normalized)
            if (parsed != null) return parsed.time
        } catch (_: Exception) {
        }
    }
    return null
}

fun formatLimaDateTime(isoString: String): String {
    val trimmed = isoString.trim()
    if (trimmed.isBlank()) return "Sin fecha"
    val ms = parseIsoDateMs(trimmed)
    if (ms != null) {
        return SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("America/Lima")
        }.format(Date(ms))
    }
    return trimmed
}

fun formatVigenciaLabel(
    isoString: String,
    status: String,
    pausedRemainingMs: Long? = null,
    nowMs: Long = System.currentTimeMillis()
): String {
    val normStatus = status.lowercase(Locale.US).trim()
    if (normStatus == "paused") {
        val remDays = if (pausedRemainingMs != null && pausedRemainingMs > 0L) {
            kotlin.math.ceil(pausedRemainingMs.toDouble() / 86_400_000.0).toInt()
        } else {
            0
        }
        return if (remDays > 0) "Pausada ($remDays d congelados)" else "Pausada (sin días)"
    }
    if (normStatus == "canceled" || normStatus == "cancelled") {
        return "Cancelada"
    }
    val expMs = parseIsoDateMs(isoString) ?: return "Sin fecha límite"
    val diffMs = expMs - nowMs
    val absMs = kotlin.math.abs(diffMs)
    val days = (absMs / 86_400_000L).toInt()
    val hours = ((absMs % 86_400_000L) / 3_600_000L).toInt()
    val minutes = ((absMs % 3_600_000L) / 60_000L).toInt()

    return if (diffMs <= 0L) {
        when {
            days == 0 && hours == 0 -> "Vencida hace ${minutes.coerceAtLeast(1)}m"
            days == 0 -> "Vencida hace ${hours}h ${minutes}m"
            else -> "Vencida hace ${days}d ${hours}h"
        }
    } else {
        when {
            days == 0 && hours == 0 -> "Vence en ${minutes.coerceAtLeast(1)}m"
            days == 0 -> "Vence hoy (${hours}h ${minutes}m)"
            days <= 5 -> "Por vencer (${days}d ${hours}h)"
            else -> "Vigente por $days días"
        }
    }
}

fun formatShortTime(isoString: String): String {
    val ms = parseIsoDateMs(isoString) ?: return isoString.takeLast(8)
    return SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(ms))
}

fun elapsedMinutesFromIso(isoString: String, nowMs: Long = System.currentTimeMillis()): Int? {
    val createdMs = parseIsoDateMs(isoString) ?: return null
    val diff = ((nowMs - createdMs) / 60_000L).toInt()
    return diff.coerceAtLeast(0)
}

fun formatRoleLabel(role: String, isSuperAdmin: Boolean = false): String {
    if (isSuperAdmin || role.equals("superadmin", ignoreCase = true)) return "SUPER ADMIN"
    return when (role.lowercase(Locale.US)) {
        "owner", "dueño", "dueno" -> "DUEÑO"
        "admin" -> "ADMIN"
        "chef", "cocina" -> "COCINA"
        "cashier", "caja", "cajero" -> "CAJERO"
        "waiter", "mozo", "staff" -> "MOZO"
        else -> role.uppercase(Locale.US).ifBlank { "STAFF" }
    }
}

fun formatOrderTypeLabel(orderType: String, tableNumber: String?): String {
    return when (orderType.lowercase(Locale.US)) {
        "mesa" -> if (!tableNumber.isNullOrBlank()) "Mesa $tableNumber" else "Salón"
        "delivery" -> "Delivery"
        else -> "Para Llevar"
    }
}

fun formatOrderStatusLabel(status: String): String {
    return when (status.lowercase(Locale.US)) {
        "pending" -> "Pendiente"
        "confirmed" -> "Confirmado"
        "preparing" -> "Preparando"
        "served" -> "Listo / Servido"
        "cancelled" -> "Cancelado"
        else -> status.replaceFirstChar { it.uppercase() }
    }
}

fun orderStatusColor(status: String): Color {
    return when (status.lowercase(Locale.US)) {
        "pending" -> KomiColors.Primary
        "confirmed" -> KomiColors.BlueCard
        "preparing" -> KomiColors.Cyan
        "served" -> KomiColors.Secondary
        "cancelled" -> KomiColors.Error
        else -> KomiColors.OnSurfaceVariant
    }
}

@Composable
fun StatusPill(
    text: String,
    color: Color,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null
) {
    Surface(
        modifier = modifier,
        color = color.copy(alpha = 0.16f),
        border = BorderStroke(1.dp, color.copy(alpha = 0.45f)),
        shape = RoundedCornerShape(999.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = color,
                    modifier = Modifier.size(12.dp)
                )
            }
            Text(
                text = text,
                color = color,
                style = MaterialTheme.typography.labelSmall,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun SyncPendingBadge(modifier: Modifier = Modifier) {
    StatusPill(
        text = "Sync pendiente",
        color = KomiColors.Primary,
        icon = Icons.Filled.Sync,
        modifier = modifier
    )
}

@Composable
fun KomiEmptyState(
    icon: ImageVector,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Surface(
            color = KomiColors.SurfaceVariant,
            shape = RoundedCornerShape(20.dp),
            modifier = Modifier.size(64.dp)
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = KomiColors.OnSurfaceVariant,
                    modifier = Modifier.size(30.dp)
                )
            }
        }
        Spacer(modifier = Modifier.height(14.dp))
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            color = KomiColors.OnSurface,
            textAlign = TextAlign.Center
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodySmall,
            color = KomiColors.OnSurfaceVariant,
            textAlign = TextAlign.Center
        )
    }
}
