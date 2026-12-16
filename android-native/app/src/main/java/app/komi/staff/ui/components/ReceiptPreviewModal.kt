package app.komi.staff.ui.components

import android.graphics.Bitmap
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.OpenInFull
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.RestaurantTicketSettings
import app.komi.staff.hardware.PrinterDevice
import app.komi.staff.hardware.ReceiptShareHelper
import app.komi.staff.ui.theme.KomiColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun ReceiptPreviewDialog(
    order: OrderRecord,
    ticketSettings: RestaurantTicketSettings,
    fallbackRestaurantName: String,
    selectedPrinterName: String? = null,
    pairedPrinters: List<PrinterDevice> = emptyList(),
    onRefreshPrinters: () -> Unit = {},
    onSelectPrinter: (PrinterDevice) -> Unit = {},
    onPrintTicket: () -> Unit,
    onDismiss: () -> Unit
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 20.dp)
                .heightIn(max = 760.dp),
            shape = RoundedCornerShape(22.dp),
            color = KomiColors.Surface,
            border = BorderStroke(1.dp, KomiColors.Outline)
        ) {
            ReceiptModalContent(
                title = "Comprobante de Venta",
                order = order,
                ticketSettings = ticketSettings,
                fallbackRestaurantName = fallbackRestaurantName,
                selectedPrinterName = selectedPrinterName,
                pairedPrinters = pairedPrinters,
                onRefreshPrinters = onRefreshPrinters,
                onSelectPrinter = onSelectPrinter,
                onPrintTicket = onPrintTicket,
                onDone = onDismiss
            )
        }
    }
}

@Composable
fun ReceiptModalContent(
    title: String,
    order: OrderRecord,
    ticketSettings: RestaurantTicketSettings,
    fallbackRestaurantName: String,
    selectedPrinterName: String? = null,
    pairedPrinters: List<PrinterDevice> = emptyList(),
    onRefreshPrinters: () -> Unit = {},
    onSelectPrinter: (PrinterDevice) -> Unit = {},
    onPrintTicket: () -> Unit,
    onDone: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val businessName = remember(ticketSettings, fallbackRestaurantName) {
        ReceiptShareHelper.resolveBusinessName(ticketSettings, fallbackRestaurantName)
    }

    var ticketBitmap by remember(order.id, ticketSettings) { mutableStateOf<Bitmap?>(null) }
    var isSharing by remember { mutableStateOf(false) }
    var isExpandedPreviewOpen by remember { mutableStateOf(false) }
    var isPrinterModalOpen by remember { mutableStateOf(false) }
    var isWhatsAppOpen by remember { mutableStateOf(false) }
    var whatsappPhone by remember(order.id) { mutableStateOf(order.customerPhone) }
    var feedbackMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(order.id, ticketSettings, fallbackRestaurantName) {
        val bmp = withContext(Dispatchers.IO) {
            val logo = ReceiptShareHelper.loadLogoBitmap(ticketSettings.logoUrl)
            ReceiptShareHelper.renderTicketBitmap(order, ticketSettings, fallbackRestaurantName, logo)
        }
        ticketBitmap = bmp
    }

    Column(modifier = Modifier.fillMaxWidth()) {
        // Header: título, estado tiquetera y cerrar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(KomiColors.Secondary.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.CheckCircle,
                    contentDescription = null,
                    tint = KomiColors.Secondary,
                    modifier = Modifier.size(18.dp)
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Black,
                    color = KomiColors.OnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = businessName,
                    style = MaterialTheme.typography.labelSmall,
                    color = KomiColors.Primary,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Surface(
                onClick = { isPrinterModalOpen = true },
                shape = RoundedCornerShape(999.dp),
                color = if (!selectedPrinterName.isNullOrBlank()) {
                    KomiColors.Secondary.copy(alpha = 0.14f)
                } else {
                    KomiColors.SurfaceVariant
                },
                border = BorderStroke(
                    1.dp,
                    if (!selectedPrinterName.isNullOrBlank()) {
                        KomiColors.Secondary.copy(alpha = 0.45f)
                    } else {
                        KomiColors.Outline
                    }
                )
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Print,
                        contentDescription = null,
                        tint = if (!selectedPrinterName.isNullOrBlank()) KomiColors.Secondary else KomiColors.OnSurfaceVariant,
                        modifier = Modifier.size(14.dp)
                    )
                    Text(
                        text = if (!selectedPrinterName.isNullOrBlank()) "BT" else "Tiquetera",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = if (!selectedPrinterName.isNullOrBlank()) KomiColors.Secondary else KomiColors.OnSurfaceVariant
                    )
                }
            }

            IconButton(
                onClick = onDone,
                modifier = Modifier.size(32.dp)
            ) {
                Icon(Icons.Filled.Close, contentDescription = "Cerrar", tint = KomiColors.OnSurfaceVariant)
            }
        }

        HorizontalDivider(color = KomiColors.Outline)

        // Cuerpo con scroll: Vista previa + Enviar por WhatsApp plegable
        Column(
            modifier = Modifier
                .weight(1f, fill = false)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (order.isPendingSync) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = KomiColors.Primary.copy(alpha = 0.12f),
                    border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.4f))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.CloudOff,
                            contentDescription = null,
                            tint = KomiColors.Primary,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Guardado en cola local. Se sincronizará automáticamente al recuperar conexión.",
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.Primary
                        )
                    }
                }
            }

            // Vista previa 80mm + botón Agrandar
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = KomiColors.Background.copy(alpha = 0.65f),
                border = BorderStroke(1.dp, KomiColors.Outline)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Vista previa (80mm)",
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.OnSurfaceVariant
                        )
                        Surface(
                            onClick = { if (ticketBitmap != null) isExpandedPreviewOpen = true },
                            shape = RoundedCornerShape(8.dp),
                            color = KomiColors.SurfaceVariant,
                            border = BorderStroke(1.dp, KomiColors.Outline)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.OpenInFull,
                                    contentDescription = null,
                                    tint = KomiColors.OnSurface,
                                    modifier = Modifier.size(12.dp)
                                )
                                Text(
                                    text = "Agrandar",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = KomiColors.OnSurface
                                )
                            }
                        }
                    }

                    val bmp = ticketBitmap
                    if (bmp != null) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 250.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color.White)
                                .clickable { isExpandedPreviewOpen = true },
                            contentAlignment = Alignment.TopCenter
                        ) {
                            Image(
                                bitmap = bmp.asImageBitmap(),
                                contentDescription = "Vista previa del comprobante",
                                contentScale = ContentScale.FillWidth,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    } else {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(140.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(24.dp),
                                color = KomiColors.Primary
                            )
                        }
                    }
                }
            }

            // Sección plegable: Enviar por WhatsApp
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = KomiColors.Background.copy(alpha = 0.7f),
                border = BorderStroke(1.dp, KomiColors.WhatsAppGreen.copy(alpha = 0.35f))
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { isWhatsAppOpen = !isWhatsAppOpen }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            WhatsAppBrandIcon(size = 16.dp)
                            Text(
                                text = "Enviar por WhatsApp",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = KomiColors.WhatsAppGreen
                            )
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            if (whatsappPhone.isNotBlank()) {
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = KomiColors.SurfaceVariant,
                                    border = BorderStroke(1.dp, KomiColors.Outline)
                                ) {
                                    Text(
                                        text = whatsappPhone,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = KomiColors.OnSurface,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                    )
                                }
                            }
                            Icon(
                                imageVector = if (isWhatsAppOpen) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                                contentDescription = null,
                                tint = KomiColors.WhatsAppGreen,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }

                    if (isWhatsAppOpen) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(start = 12.dp, end = 12.dp, bottom = 12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            OutlinedTextField(
                                value = whatsappPhone,
                                onValueChange = { whatsappPhone = it },
                                label = { Text("Número WhatsApp (+51 o 9 dígitos)") },
                                placeholder = { Text("Ej: 999888777") },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = KomiColors.WhatsAppGreen,
                                    unfocusedBorderColor = KomiColors.Outline,
                                    focusedTextColor = KomiColors.OnSurface,
                                    unfocusedTextColor = KomiColors.OnSurface
                                ),
                                modifier = Modifier.fillMaxWidth()
                            )
                            Text(
                                text = "El botón WhatsApp abre el chat directo con el resumen limpio; Compartir PDF o Enviar Foto adjuntan el archivo.",
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                    }
                }
            }

            feedbackMessage?.let { msg ->
                Text(
                    text = msg,
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.Secondary
                )
            }
        }

        HorizontalDivider(color = KomiColors.Outline)

        // Botonera inferior fija
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onDone,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, KomiColors.Outline),
                    contentPadding = PaddingValues(horizontal = 8.dp),
                    modifier = Modifier.weight(1f).height(42.dp)
                ) {
                    Text("Cerrar", style = MaterialTheme.typography.labelMedium, color = KomiColors.OnSurface)
                }
                Button(
                    onClick = {
                        if (isSharing) return@Button
                        isSharing = true
                        scope.launch {
                            runCatching {
                                val file = ReceiptShareHelper.generateTicketPdfFile(
                                    context, order, ticketSettings, fallbackRestaurantName
                                )
                                val summary = ReceiptShareHelper.buildWhatsAppSummaryText(
                                    order, ticketSettings, fallbackRestaurantName
                                )
                                ReceiptShareHelper.shareReceiptFile(
                                    context, file, "application/pdf", summary, whatsappPhone
                                )
                            }.onFailure {
                                feedbackMessage = "No se pudo generar el PDF."
                            }
                            isSharing = false
                        }
                    },
                    enabled = !isSharing,
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.SurfaceVariant,
                        contentColor = KomiColors.OnSurface
                    ),
                    contentPadding = PaddingValues(horizontal = 8.dp),
                    modifier = Modifier.weight(1f).height(42.dp)
                ) {
                    Icon(Icons.Filled.PictureAsPdf, contentDescription = null, tint = KomiColors.Primary, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Compartir PDF", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, maxLines = 1)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onPrintTicket,
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Primary,
                        contentColor = KomiColors.OnPrimary
                    ),
                    contentPadding = PaddingValues(horizontal = 8.dp),
                    modifier = Modifier.weight(1f).height(42.dp)
                ) {
                    Icon(Icons.Filled.Print, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Imprimir", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                }
                Button(
                    onClick = {
                        if (isSharing) return@Button
                        isSharing = true
                        scope.launch {
                            runCatching {
                                val file = ReceiptShareHelper.generateTicketPngFile(
                                    context, order, ticketSettings, fallbackRestaurantName
                                )
                                val summary = ReceiptShareHelper.buildWhatsAppSummaryText(
                                    order, ticketSettings, fallbackRestaurantName
                                )
                                ReceiptShareHelper.shareReceiptFile(
                                    context, file, "image/png", summary, whatsappPhone
                                )
                            }.onFailure {
                                feedbackMessage = "No se pudo generar la foto."
                            }
                            isSharing = false
                        }
                    },
                    enabled = !isSharing,
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF0284C7),
                        contentColor = Color.White
                    ),
                    contentPadding = PaddingValues(horizontal = 8.dp),
                    modifier = Modifier.weight(1f).height(42.dp)
                ) {
                    Icon(Icons.Filled.CameraAlt, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Enviar Foto", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, maxLines = 1)
                }
            }

            Button(
                onClick = {
                    val summary = ReceiptShareHelper.buildWhatsAppSummaryText(
                        order, ticketSettings, fallbackRestaurantName
                    )
                    ReceiptShareHelper.openWhatsAppDirect(context, whatsappPhone, summary)
                },
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.WhatsAppGreen,
                    contentColor = Color.White
                ),
                modifier = Modifier.fillMaxWidth().height(44.dp)
            ) {
                WhatsAppBrandIcon(size = 18.dp)
                Spacer(modifier = Modifier.width(8.dp))
                Text("WhatsApp", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
            }
        }
    }

    // Modal secundario: Vista previa agrandada
    if (isExpandedPreviewOpen && ticketBitmap != null) {
        Dialog(
            onDismissRequest = { isExpandedPreviewOpen = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp)
                    .heightIn(max = 760.dp),
                shape = RoundedCornerShape(18.dp),
                color = Color.White
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                    ) {
                        Image(
                            bitmap = ticketBitmap!!.asImageBitmap(),
                            contentDescription = "Comprobante en tamaño real",
                            contentScale = ContentScale.FillWidth,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    IconButton(
                        onClick = { isExpandedPreviewOpen = false },
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(8.dp)
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.7f))
                    ) {
                        Icon(Icons.Filled.Close, contentDescription = "Cerrar", tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }

    // Modal secundario: Vincular impresora Bluetooth
    if (isPrinterModalOpen) {
        Dialog(onDismissRequest = { isPrinterModalOpen = false }) {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = KomiColors.Surface,
                border = BorderStroke(1.dp, KomiColors.Outline)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Impresora / Tiquetera BT",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = KomiColors.OnSurface
                        )
                        IconButton(onClick = onRefreshPrinters, modifier = Modifier.size(30.dp)) {
                            Icon(Icons.Filled.Refresh, contentDescription = "Actualizar", tint = KomiColors.Primary)
                        }
                    }
                    if (pairedPrinters.isEmpty()) {
                        Text(
                            text = "No se encontraron dispositivos Bluetooth emparejados. Vincúlala en Ajustes de Android y pulsa Actualizar.",
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                    } else {
                        pairedPrinters.forEach { device ->
                            val isSelected = device.name == selectedPrinterName
                            Surface(
                                onClick = {
                                    onSelectPrinter(device)
                                    isPrinterModalOpen = false
                                },
                                shape = RoundedCornerShape(10.dp),
                                color = if (isSelected) KomiColors.Secondary.copy(alpha = 0.14f) else KomiColors.Background,
                                border = BorderStroke(
                                    1.dp,
                                    if (isSelected) KomiColors.Secondary else KomiColors.Outline
                                )
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(device.name, fontWeight = FontWeight.Bold, color = KomiColors.OnSurface)
                                        Text(device.address, style = MaterialTheme.typography.labelSmall, color = KomiColors.OnSurfaceVariant)
                                    }
                                    if (isSelected) {
                                        Text("Activa", style = MaterialTheme.typography.labelSmall, color = KomiColors.Secondary, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                    TextButton(
                        onClick = { isPrinterModalOpen = false },
                        modifier = Modifier.align(Alignment.End)
                    ) {
                        Text("Cerrar", color = KomiColors.OnSurfaceVariant)
                    }
                }
            }
        }
    }
}
