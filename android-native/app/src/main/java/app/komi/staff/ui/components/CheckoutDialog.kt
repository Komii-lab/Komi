package app.komi.staff.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.RestaurantTicketSettings
import app.komi.staff.hardware.PrinterDevice
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.formatSoles
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

private data class PaymentOption(
    val key: String,
    val label: String
)

private val paymentOptions = listOf(
    PaymentOption("efectivo", "Efectivo"),
    PaymentOption("yape", "Yape"),
    PaymentOption("plin", "Plin"),
    PaymentOption("tarjeta", "Tarjeta"),
    PaymentOption("transferencia", "Transfer."),
    PaymentOption("mixto", "Mixto")
)

private val singleLegPaymentOptions = paymentOptions.filter { it.key != "mixto" }

@Composable
fun CheckoutDialog(
    title: String,
    subtitle: String,
    total: Double,
    initialCustomerName: String = "",
    isCashShiftOpen: Boolean,
    hasBillingPermission: Boolean,
    isOffline: Boolean,
    isLoading: Boolean = false,
    errorMessage: String? = null,
    ticketSettings: RestaurantTicketSettings = RestaurantTicketSettings(),
    fallbackRestaurantName: String = "Komi Restobar",
    selectedPrinterName: String? = null,
    pairedPrinters: List<PrinterDevice> = emptyList(),
    onRefreshPrinters: () -> Unit = {},
    onSelectPrinter: (PrinterDevice) -> Unit = {},
    onDismiss: () -> Unit,
    onLookupDniRuc: ((type: String, number: String, onResult: (name: String?, address: String?, error: String?) -> Unit) -> Unit)? = null,
    onConfirmCheckout: (
        paymentMethod: String,
        cashReceived: Double,
        docType: String,
        customerDocType: String,
        customerDocNumber: String,
        customerDenominacion: String,
        customerAddress: String,
        referenceCode: String,
        mixedBreakdownSummary: String,
        onSuccess: (OrderRecord) -> Unit
    ) -> Unit,
    onPrintTicket: (OrderRecord) -> Unit
) {
    var paymentMethod by remember { mutableStateOf("efectivo") }
    var cashInput by remember(total) {
        mutableStateOf(String.format(Locale.US, "%.2f", total))
    }

    // Pago Mixto (2 tramos, paridad con ProcessPaymentModal web)
    val defaultHalf1 = remember(total) { ((total / 2.0) * 100.0).roundToInt() / 100.0 }
    val defaultHalf2 = remember(total, defaultHalf1) { max(0.0, ((total - defaultHalf1) * 100.0).roundToInt() / 100.0) }
    var mixedMethod1 by remember { mutableStateOf("efectivo") }
    var mixedMethod2 by remember { mutableStateOf("yape") }
    var mixedAmount1Input by remember(total) { mutableStateOf(String.format(Locale.US, "%.2f", defaultHalf1)) }
    var mixedAmount2Input by remember(total) { mutableStateOf(String.format(Locale.US, "%.2f", defaultHalf2)) }
    var referenceCode by remember { mutableStateOf("") }

    var docType by remember { mutableStateOf("NTV") }
    var customerDocNumber by remember { mutableStateOf("") }
    var customerDenominacion by remember(initialCustomerName) {
        mutableStateOf(initialCustomerName)
    }
    var customerAddress by remember { mutableStateOf("") }
    var isLookingUpDoc by remember { mutableStateOf(false) }
    var docLookupFeedback by remember { mutableStateOf<String?>(null) }

    var isSubmitting by remember { mutableStateOf(false) }
    var hasAttemptedSubmit by remember { mutableStateOf(false) }
    var completedOrder by remember { mutableStateOf<OrderRecord?>(null) }

    LaunchedEffect(isLoading, errorMessage) {
        if (isSubmitting && !isLoading) {
            isSubmitting = false
        }
    }

    val parsedCash = cashInput.replace(',', '.').toDoubleOrNull() ?: 0.0
    val changeAmount = max(0.0, parsedCash - total)
    val isCashShort = paymentMethod == "efectivo" && parsedCash + 0.001 < total

    val parsedMix1 = mixedAmount1Input.replace(',', '.').toDoubleOrNull() ?: 0.0
    val parsedMix2 = mixedAmount2Input.replace(',', '.').toDoubleOrNull() ?: 0.0
    val mixedSumDiff = (parsedMix1 + parsedMix2) - total
    val mixedValidationError = if (paymentMethod == "mixto") {
        when {
            parsedMix1 <= 0.0 || parsedMix2 <= 0.0 -> "Ingresa montos mayores a S/ 0.00 en ambos métodos."
            mixedMethod1 == mixedMethod2 -> "Selecciona dos métodos distintos para pago mixto."
            abs(mixedSumDiff) > 0.05 -> "La suma (${formatSoles(parsedMix1 + parsedMix2)}) debe coincidir con ${formatSoles(total)}."
            else -> null
        }
    } else {
        null
    }

    val cleanDocNumber = customerDocNumber.trim()
    val cleanDenominacion = customerDenominacion.trim()
    val isOfflineFiscalBlocked = isOffline && (docType == "BOLETA" || docType == "FACTURA")

    val fiscalValidationError = when (docType) {
        "FACTURA" -> when {
            cleanDocNumber.length != 11 || !cleanDocNumber.all { it.isDigit() } ->
                "La Factura requiere un RUC válido de 11 dígitos."
            cleanDenominacion.isBlank() ->
                "La Factura requiere la Razón Social del cliente."
            else -> null
        }
        "BOLETA" -> when {
            cleanDocNumber.isNotBlank() && (cleanDocNumber.length != 8 || !cleanDocNumber.all { it.isDigit() }) ->
                "El DNI para Boleta debe tener 8 dígitos."
            total > 700.0 && cleanDocNumber.length != 8 ->
                "Boletas mayores a S/ 700 requieren DNI de 8 dígitos."
            else -> null
        }
        else -> null
    }

    val canConfirm = !isSubmitting &&
        !isLoading &&
        isCashShiftOpen &&
        !isCashShort &&
        mixedValidationError == null &&
        !isOfflineFiscalBlocked &&
        fiscalValidationError == null

    Dialog(
        onDismissRequest = {
            if (!isSubmitting) onDismiss()
        },
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 20.dp)
                .heightIn(max = 710.dp),
            shape = RoundedCornerShape(22.dp),
            color = KomiColors.Surface,
            border = BorderStroke(1.dp, KomiColors.Outline)
        ) {
            val finishedOrder = completedOrder
            if (finishedOrder != null) {
                ReceiptModalContent(
                    title = "¡Pago Confirmado!",
                    order = finishedOrder,
                    ticketSettings = ticketSettings,
                    fallbackRestaurantName = fallbackRestaurantName,
                    selectedPrinterName = selectedPrinterName,
                    pairedPrinters = pairedPrinters,
                    onRefreshPrinters = onRefreshPrinters,
                    onSelectPrinter = onSelectPrinter,
                    onPrintTicket = { onPrintTicket(finishedOrder) },
                    onDone = onDismiss
                )
            } else {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 18.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = title,
                                style = MaterialTheme.typography.titleLarge,
                                color = KomiColors.OnSurface
                            )
                            Text(
                                text = subtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                        IconButton(
                            onClick = onDismiss,
                            enabled = !isSubmitting
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Close,
                                contentDescription = "Cerrar cobro",
                                tint = KomiColors.OnSurfaceVariant
                            )
                        }
                    }

                    HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.6f))

                    Column(
                        modifier = Modifier
                            .weight(1f, fill = false)
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 18.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        // Total Banner
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            color = KomiColors.Primary.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.45f)),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Column(
                                modifier = Modifier.padding(vertical = 14.dp, horizontal = 16.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = "TOTAL A COBRAR",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = KomiColors.Primary
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = formatSoles(total),
                                    style = MaterialTheme.typography.headlineSmall,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = KomiColors.OnSurface
                                )
                            }
                        }

                        if (!isCashShiftOpen) {
                            InlineWarningBox(
                                icon = Icons.Filled.Warning,
                                color = KomiColors.Error,
                                message = "Caja cerrada: abre un turno en el módulo de Caja antes de confirmar el cobro."
                            )
                        }

                        // Payment methods grid with official brand logos
                        Text(
                            text = "Método de Pago",
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.OnSurfaceVariant
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            paymentOptions.chunked(3).forEach { rowItems ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    rowItems.forEach { opt ->
                                        val selected = paymentMethod == opt.key
                                        val optColor = paymentMethodBrandColor(opt.key)
                                        Surface(
                                            onClick = { paymentMethod = opt.key },
                                            modifier = Modifier.weight(1f),
                                            shape = RoundedCornerShape(12.dp),
                                            color = if (selected) {
                                                optColor.copy(alpha = 0.18f)
                                            } else {
                                                KomiColors.SurfaceVariant
                                            },
                                            border = BorderStroke(
                                                width = if (selected) 1.5.dp else 1.dp,
                                                color = if (selected) optColor else KomiColors.Outline
                                            )
                                        ) {
                                            Column(
                                                modifier = Modifier.padding(vertical = 10.dp, horizontal = 6.dp),
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                verticalArrangement = Arrangement.spacedBy(5.dp)
                                            ) {
                                                PaymentMethodBrandIcon(methodKey = opt.key, size = 24.dp)
                                                Text(
                                                    text = opt.label,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = if (selected) optColor else KomiColors.OnSurface,
                                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // Pago en efectivo
                        if (paymentMethod == "efectivo") {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = "Efectivo Recibido",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = KomiColors.OnSurfaceVariant
                                )

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    QuickCashChip(
                                        label = "Exacto",
                                        onClick = { cashInput = String.format(Locale.US, "%.2f", total) },
                                        modifier = Modifier.weight(1f)
                                    )
                                    listOf(20, 50, 100).forEach { denom ->
                                        QuickCashChip(
                                            label = "S/ $denom",
                                            onClick = { cashInput = denom.toString() },
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    OutlinedTextField(
                                        value = cashInput,
                                        onValueChange = { cashInput = it },
                                        label = { Text("Recibido (S/)") },
                                        singleLine = true,
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                        colors = checkoutFieldColors(),
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier.weight(1f)
                                    )

                                    Surface(
                                        modifier = Modifier.weight(1f),
                                        shape = RoundedCornerShape(12.dp),
                                        color = if (isCashShort) {
                                            KomiColors.Error.copy(alpha = 0.14f)
                                        } else {
                                            KomiColors.Secondary.copy(alpha = 0.14f)
                                        },
                                        border = BorderStroke(
                                            1.dp,
                                            if (isCashShort) KomiColors.Error else KomiColors.Secondary.copy(alpha = 0.5f)
                                        )
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                        ) {
                                            Text(
                                                text = if (isCashShort) "Falta" else "Vuelto",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = if (isCashShort) KomiColors.Error else KomiColors.Secondary
                                            )
                                            Text(
                                                text = if (isCashShort) {
                                                    formatSoles(max(0.0, total - parsedCash))
                                                } else {
                                                    formatSoles(changeAmount)
                                                },
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = KomiColors.OnSurface
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        // Pago Mixto (2 tramos)
                        if (paymentMethod == "mixto") {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                color = KomiColors.SurfaceVariant,
                                border = BorderStroke(1.dp, KomiColors.Cyan.copy(alpha = 0.45f))
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = "Dividir Pago (Mixto)",
                                            style = MaterialTheme.typography.labelLarge,
                                            fontWeight = FontWeight.Bold,
                                            color = KomiColors.Cyan
                                        )
                                        TextButton(
                                            onClick = {
                                                val half1 = ((total / 2.0) * 100.0).roundToInt() / 100.0
                                                val half2 = max(0.0, ((total - half1) * 100.0).roundToInt() / 100.0)
                                                mixedAmount1Input = String.format(Locale.US, "%.2f", half1)
                                                mixedAmount2Input = String.format(Locale.US, "%.2f", half2)
                                            },
                                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                                        ) {
                                            Text("50 / 50", style = MaterialTheme.typography.labelMedium, color = KomiColors.Primary)
                                        }
                                    }

                                    Text("Primer método", style = MaterialTheme.typography.labelSmall, color = KomiColors.OnSurfaceVariant)
                                    MixedLegSelectorRow(
                                        selectedMethod = mixedMethod1,
                                        onSelect = { chosen ->
                                            mixedMethod1 = chosen
                                            if (mixedMethod2 == chosen) {
                                                mixedMethod2 = singleLegPaymentOptions.first { it.key != chosen }.key
                                            }
                                        }
                                    )
                                    OutlinedTextField(
                                        value = mixedAmount1Input,
                                        onValueChange = { raw ->
                                            mixedAmount1Input = raw
                                            val parsed = raw.replace(',', '.').toDoubleOrNull()
                                            if (parsed != null && parsed in 0.0..total) {
                                                val rem = max(0.0, ((total - parsed) * 100.0).roundToInt() / 100.0)
                                                mixedAmount2Input = String.format(Locale.US, "%.2f", rem)
                                            }
                                        },
                                        label = { Text("Monto 1 (S/)") },
                                        leadingIcon = { PaymentMethodBrandIcon(methodKey = mixedMethod1, size = 20.dp) },
                                        singleLine = true,
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                        colors = checkoutFieldColors(),
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier.fillMaxWidth()
                                    )

                                    Text("Segundo método", style = MaterialTheme.typography.labelSmall, color = KomiColors.OnSurfaceVariant)
                                    MixedLegSelectorRow(
                                        selectedMethod = mixedMethod2,
                                        onSelect = { chosen ->
                                            mixedMethod2 = chosen
                                            if (mixedMethod1 == chosen) {
                                                mixedMethod1 = singleLegPaymentOptions.first { it.key != chosen }.key
                                            }
                                        }
                                    )
                                    OutlinedTextField(
                                        value = mixedAmount2Input,
                                        onValueChange = { mixedAmount2Input = it },
                                        label = { Text("Monto 2 (S/)") },
                                        leadingIcon = { PaymentMethodBrandIcon(methodKey = mixedMethod2, size = 20.dp) },
                                        singleLine = true,
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                        colors = checkoutFieldColors(),
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier.fillMaxWidth()
                                    )

                                    if (mixedValidationError != null) {
                                        Text(
                                            text = mixedValidationError,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = KomiColors.Error
                                        )
                                    }
                                }
                            }
                        }

                        // Referencia / N° Operación para medios digitales, tarjeta o mixto
                        if (paymentMethod != "efectivo") {
                            OutlinedTextField(
                                value = referenceCode,
                                onValueChange = { referenceCode = it },
                                label = { Text("N° Operación / Referencia (opcional)") },
                                placeholder = { Text("Ej. Op. 849201") },
                                leadingIcon = { PaymentMethodBrandIcon(methodKey = paymentMethod, size = 20.dp) },
                                singleLine = true,
                                colors = checkoutFieldColors(),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        // Document type selector
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                text = "Comprobante",
                                style = MaterialTheme.typography.labelMedium,
                                color = KomiColors.OnSurfaceVariant
                            )
                            val docOptions = if (hasBillingPermission) {
                                listOf("NTV", "BOLETA", "FACTURA")
                            } else {
                                listOf("NTV")
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                docOptions.forEach { option ->
                                    val selected = docType == option
                                    FilterChip(
                                        selected = selected,
                                        onClick = {
                                            docType = option
                                            docLookupFeedback = null
                                        },
                                        label = {
                                            Text(
                                                text = if (option == "NTV") "Nota Venta" else option,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        },
                                        leadingIcon = if (selected) {
                                            {
                                                Icon(
                                                    imageVector = Icons.Filled.Check,
                                                    contentDescription = null,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                            }
                                        } else null,
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = KomiColors.Primary.copy(alpha = 0.2f),
                                            selectedLabelColor = KomiColors.Primary,
                                            selectedLeadingIconColor = KomiColors.Primary,
                                            containerColor = KomiColors.SurfaceVariant,
                                            labelColor = KomiColors.OnSurface
                                        ),
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                        }

                        if (isOfflineFiscalBlocked) {
                            InlineWarningBox(
                                icon = Icons.Filled.CloudOff,
                                color = KomiColors.Error,
                                message = "Sin conexión: la emisión de BOLETA o FACTURA electrónica requiere internet. Cambia a Nota Venta (NTV) o espera reconexión."
                            )
                        }

                        // Customer fields
                        val fieldColors = checkoutFieldColors()
                        if (docType == "BOLETA" || docType == "FACTURA") {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                OutlinedTextField(
                                    value = customerDocNumber,
                                    onValueChange = {
                                        customerDocNumber = it.filter { ch -> ch.isDigit() }
                                        docLookupFeedback = null
                                    },
                                    label = {
                                        Text(
                                            if (docType == "FACTURA") "RUC (11 dígitos) *"
                                            else if (total > 700.0) "DNI (8 dígitos) *"
                                            else "DNI (8 dígitos, opcional)"
                                        )
                                    },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    colors = fieldColors,
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.weight(1f)
                                )

                                if (onLookupDniRuc != null) {
                                    val expectedLen = if (docType == "FACTURA") 11 else 8
                                    val lookupType = if (docType == "FACTURA") "ruc" else "dni"
                                    OutlinedButton(
                                        onClick = {
                                            isLookingUpDoc = true
                                            docLookupFeedback = null
                                            onLookupDniRuc(lookupType, cleanDocNumber) { name, addr, err ->
                                                isLookingUpDoc = false
                                                if (!name.isNullOrBlank()) {
                                                    customerDenominacion = name
                                                    if (!addr.isNullOrBlank()) customerAddress = addr
                                                    docLookupFeedback = "Datos obtenidos de ${if (lookupType == "ruc") "SUNAT" else "RENIEC"}."
                                                } else {
                                                    docLookupFeedback = err ?: "No se pudo consultar el documento."
                                                }
                                            }
                                        },
                                        enabled = !isLookingUpDoc && !isOffline && cleanDocNumber.length == expectedLen,
                                        shape = RoundedCornerShape(12.dp),
                                        border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.6f)),
                                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 14.dp)
                                    ) {
                                        if (isLookingUpDoc) {
                                            CircularProgressIndicator(
                                                color = KomiColors.Primary,
                                                strokeWidth = 2.dp,
                                                modifier = Modifier.size(16.dp)
                                            )
                                        } else {
                                            Icon(
                                                imageVector = Icons.Filled.Search,
                                                contentDescription = "Buscar DNI/RUC",
                                                tint = KomiColors.Primary,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    }
                                }
                            }

                            if (!docLookupFeedback.isNullOrBlank()) {
                                Text(
                                    text = docLookupFeedback.orEmpty(),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (docLookupFeedback.orEmpty().startsWith("Datos")) KomiColors.Secondary else KomiColors.Primary
                                )
                            }
                        }

                        OutlinedTextField(
                            value = customerDenominacion,
                            onValueChange = { customerDenominacion = it },
                            label = {
                                Text(
                                    when (docType) {
                                        "FACTURA" -> "Razón Social *"
                                        "BOLETA" -> "Nombre del Cliente (opcional)"
                                        else -> "Nombre del Cliente (opcional)"
                                    }
                                )
                            },
                            singleLine = true,
                            colors = fieldColors,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )

                        if (docType == "BOLETA" || docType == "FACTURA") {
                            OutlinedTextField(
                                value = customerAddress,
                                onValueChange = { customerAddress = it },
                                label = { Text("Dirección Fiscal (opcional)") },
                                singleLine = true,
                                colors = fieldColors,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        if (fiscalValidationError != null) {
                            InlineWarningBox(
                                icon = Icons.Filled.Warning,
                                color = KomiColors.Error,
                                message = fiscalValidationError
                            )
                        }

                        if (hasAttemptedSubmit && !errorMessage.isNullOrBlank()) {
                            InlineWarningBox(
                                icon = Icons.Filled.Warning,
                                color = KomiColors.Error,
                                message = errorMessage
                            )
                        }
                    }

                    HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.6f))

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 18.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = onDismiss,
                            enabled = !isSubmitting,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, KomiColors.Outline),
                            modifier = Modifier.weight(0.9f).height(48.dp)
                        ) {
                            Text("Cancelar", color = KomiColors.OnSurface)
                        }

                        Button(
                            onClick = {
                                val resolvedDocType = when (docType) {
                                    "FACTURA" -> "ruc"
                                    "BOLETA" -> if (cleanDocNumber.isNotBlank()) "dni" else "ninguno"
                                    else -> "ninguno"
                                }
                                val effectiveCash = when (paymentMethod) {
                                    "efectivo" -> parsedCash
                                    "mixto" -> when {
                                        mixedMethod1 == "efectivo" -> parsedMix1
                                        mixedMethod2 == "efectivo" -> parsedMix2
                                        else -> 0.0
                                    }
                                    else -> total
                                }
                                val mixedSummary = if (paymentMethod == "mixto") {
                                    val l1 = singleLegPaymentOptions.firstOrNull { it.key == mixedMethod1 }?.label ?: mixedMethod1
                                    val l2 = singleLegPaymentOptions.firstOrNull { it.key == mixedMethod2 }?.label ?: mixedMethod2
                                    "Mixto: $l1 ${formatSoles(parsedMix1)} + $l2 ${formatSoles(parsedMix2)}"
                                } else {
                                    ""
                                }
                                hasAttemptedSubmit = true
                                isSubmitting = true
                                onConfirmCheckout(
                                    paymentMethod,
                                    effectiveCash,
                                    docType,
                                    resolvedDocType,
                                    cleanDocNumber,
                                    cleanDenominacion,
                                    customerAddress.trim(),
                                    referenceCode.trim(),
                                    mixedSummary
                                ) { created ->
                                    isSubmitting = false
                                    completedOrder = created
                                }
                            },
                            enabled = canConfirm,
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KomiColors.Secondary,
                                contentColor = KomiColors.OnSecondary,
                                disabledContainerColor = KomiColors.SurfaceVariant,
                                disabledContentColor = KomiColors.OnSurfaceVariant
                            ),
                            modifier = Modifier.weight(1.4f).height(48.dp)
                        ) {
                            if (isSubmitting) {
                                CircularProgressIndicator(
                                    color = KomiColors.OnSecondary,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(20.dp)
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Filled.CheckCircle,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Confirmar Cobro",
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MixedLegSelectorRow(
    selectedMethod: String,
    onSelect: (String) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        singleLegPaymentOptions.forEach { opt ->
            val selected = selectedMethod == opt.key
            val color = paymentMethodBrandColor(opt.key)
            Surface(
                onClick = { onSelect(opt.key) },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(10.dp),
                color = if (selected) color.copy(alpha = 0.22f) else KomiColors.Surface,
                border = BorderStroke(if (selected) 1.5.dp else 1.dp, if (selected) color else KomiColors.Outline)
            ) {
                Column(
                    modifier = Modifier.padding(vertical = 6.dp, horizontal = 2.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    PaymentMethodBrandIcon(methodKey = opt.key, size = 18.dp)
                    Text(
                        text = opt.label,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (selected) color else KomiColors.OnSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun CheckoutSuccessContent(
    order: OrderRecord,
    onPrintTicket: () -> Unit,
    onDone: () -> Unit
) {
    val invNum = order.issuedInvoice?.formattedNumber?.takeIf { it.isNotBlank() }
    val docText = buildString {
        append(order.docType.ifBlank { "NTV" })
        if (invNum != null) append(" ($invNum)")
        append(" • ")
        append(order.paymentMethod.uppercase(Locale.US))
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Icon(
            imageVector = Icons.Filled.CheckCircle,
            contentDescription = null,
            tint = KomiColors.Secondary,
            modifier = Modifier.size(56.dp)
        )
        Text(
            text = "¡Cobro Registrado!",
            style = MaterialTheme.typography.headlineSmall,
            color = KomiColors.OnSurface
        )
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            PaymentMethodBrandIcon(methodKey = order.paymentMethod, size = 20.dp)
            Text(
                text = docText,
                style = MaterialTheme.typography.labelMedium,
                color = KomiColors.OnSurfaceVariant
            )
        }
        Text(
            text = formatSoles(order.total),
            style = MaterialTheme.typography.headlineSmall,
            color = KomiColors.Secondary,
            fontWeight = FontWeight.ExtraBold
        )
        if (order.isPendingSync) {
            InlineWarningBox(
                icon = Icons.Filled.CloudOff,
                color = KomiColors.Primary,
                message = "Guardado en cola local. Se sincronizará automáticamente al recuperar conexión."
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        Button(
            onClick = onPrintTicket,
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = KomiColors.Primary,
                contentColor = KomiColors.OnPrimary
            ),
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.Print,
                contentDescription = null,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text("Imprimir Ticket", fontWeight = FontWeight.Bold)
        }
        OutlinedButton(
            onClick = onDone,
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, KomiColors.Outline),
            modifier = Modifier.fillMaxWidth().height(46.dp)
        ) {
            Text("Listo", color = KomiColors.OnSurface)
        }
    }
}

@Composable
private fun QuickCashChip(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        modifier = modifier,
        color = KomiColors.SurfaceVariant,
        border = BorderStroke(1.dp, KomiColors.Outline),
        shape = RoundedCornerShape(10.dp)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = KomiColors.OnSurface,
            modifier = Modifier.padding(vertical = 8.dp, horizontal = 4.dp),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun InlineWarningBox(
    icon: ImageVector,
    color: Color,
    message: String
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = color.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, color.copy(alpha = 0.45f)),
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier.padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = color,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall,
                color = KomiColors.OnSurface
            )
        }
    }
}

@Composable
private fun checkoutFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = KomiColors.Primary,
    unfocusedBorderColor = KomiColors.Outline,
    focusedLabelColor = KomiColors.Primary,
    unfocusedLabelColor = KomiColors.OnSurfaceVariant,
    cursorColor = KomiColors.Primary,
    focusedContainerColor = KomiColors.SurfaceVariant,
    unfocusedContainerColor = KomiColors.SurfaceVariant
)
