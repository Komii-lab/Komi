package app.komi.staff.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.komi.staff.R
import app.komi.staff.ui.theme.KomiColors
import java.util.Locale

fun paymentMethodBrandColor(methodKey: String?): Color {
    val norm = methodKey.orEmpty().lowercase(Locale.US).trim()
    return when {
        norm.contains("yape") -> KomiColors.PurpleYape
        norm.contains("plin") -> KomiColors.TealPlin
        norm.contains("efectivo") || norm == "cash" -> KomiColors.Secondary
        norm.contains("tarjeta") || norm.contains("card") || norm.contains("culqi") || norm == "pos" -> KomiColors.CardViolet
        norm.contains("transfer") || norm.contains("banco") -> KomiColors.TransferAmber
        norm.contains("mixto") || norm.contains("mixed") -> KomiColors.Cyan
        else -> KomiColors.BlueCard
    }
}

@Composable
fun WhatsAppBrandIcon(
    size: Dp = 20.dp,
    modifier: Modifier = Modifier
) {
    Image(
        painter = painterResource(id = R.drawable.ic_logo_whatsapp),
        contentDescription = "WhatsApp",
        contentScale = ContentScale.Fit,
        modifier = modifier.size(size)
    )
}

@Composable
fun YapeBrandIcon(
    size: Dp = 24.dp,
    modifier: Modifier = Modifier
) {
    val corner = (size * 0.25f)
    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(corner))
            .background(KomiColors.YapeBrandBg),
        contentAlignment = Alignment.Center
    ) {
        Image(
            painter = painterResource(id = R.drawable.ic_logo_yape),
            contentDescription = "Yape",
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )
    }
}

@Composable
fun PlinBrandIcon(
    size: Dp = 24.dp,
    modifier: Modifier = Modifier
) {
    val corner = (size * 0.25f)
    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(corner))
            .background(KomiColors.PlinBrandBg),
        contentAlignment = Alignment.Center
    ) {
        Image(
            painter = painterResource(id = R.drawable.ic_logo_plin),
            contentDescription = "Plin",
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )
    }
}

@Composable
fun CardBrandIcon(
    size: Dp = 24.dp,
    modifier: Modifier = Modifier
) {
    Image(
        painter = painterResource(id = R.drawable.ic_logo_card),
        contentDescription = "Tarjeta",
        contentScale = ContentScale.Fit,
        modifier = modifier.size(size)
    )
}

@Composable
fun PaymentMethodBrandIcon(
    methodKey: String?,
    size: Dp = 24.dp,
    modifier: Modifier = Modifier
) {
    val norm = methodKey.orEmpty().lowercase(Locale.US).trim()
    when {
        norm.contains("yape") -> YapeBrandIcon(size = size, modifier = modifier)
        norm.contains("plin") -> PlinBrandIcon(size = size, modifier = modifier)
        norm.contains("tarjeta") || norm.contains("card") || norm.contains("culqi") || norm == "pos" ->
            CardBrandIcon(size = size, modifier = modifier)
        norm.contains("transfer") || norm.contains("banco") -> Image(
            painter = painterResource(id = R.drawable.ic_logo_transfer),
            contentDescription = "Transferencia",
            contentScale = ContentScale.Fit,
            modifier = modifier.size(size)
        )
        norm.contains("mixto") || norm.contains("mixed") -> Image(
            painter = painterResource(id = R.drawable.ic_logo_mixed),
            contentDescription = "Mixto",
            contentScale = ContentScale.Fit,
            modifier = modifier.size(size)
        )
        else -> Image(
            painter = painterResource(id = R.drawable.ic_logo_cash),
            contentDescription = "Efectivo",
            contentScale = ContentScale.Fit,
            modifier = modifier.size(size)
        )
    }
}

@Composable
fun KomiBrandLogo(
    size: Dp = 72.dp,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.size(size),
        shape = CircleShape,
        color = Color.White,
        border = BorderStroke(2.dp, KomiColors.Primary.copy(alpha = 0.65f))
    ) {
        Box(
            modifier = Modifier.fillMaxSize().padding((size * 0.08f)),
            contentAlignment = Alignment.Center
        ) {
            Image(
                painter = painterResource(id = R.drawable.ic_logo_komi),
                contentDescription = "Komi",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .clip(CircleShape)
            )
        }
    }
}
