package app.komi.staff.hardware

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.print.PrintAttributes
import android.print.PrintManager
import android.text.TextUtils
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.ContextCompat
import app.komi.staff.background.OfflineOrderReminderEngine
import app.komi.staff.data.OrderLineItem
import app.komi.staff.data.OrderRecord
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.text.Normalizer
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

data class PrinterDevice(
    val name: String,
    val address: String,
    val isBle: Boolean = false
)

/**
 * Gestor nativo de impresión térmica ESC/POS vía Bluetooth Classic SPP con respaldo HTML/PrintManager.
 */
class EscPosPrinterManager(context: Context) {

    private val appContext = context.applicationContext

    // Keep active print WebView alive until PrintManager consumes the adapter.
    private var activePrintWebView: WebView? = null

    fun getPairedPrinters(): List<PrinterDevice> {
        if (!hasBluetoothConnectPermission()) return emptyList()
        val adapter = getBluetoothAdapter() ?: return emptyList()
        return try {
            @SuppressLint("MissingPermission")
            val bonded = adapter.bondedDevices.orEmpty()
            bonded
                .filter { !it.address.isNullOrBlank() }
                .map { device ->
                    @SuppressLint("MissingPermission")
                    val rawName = device.name
                    @SuppressLint("MissingPermission")
                    val isBle = device.type == BluetoothDevice.DEVICE_TYPE_LE
                    PrinterDevice(
                        name = rawName?.trim()?.ifBlank { "Impresora Bluetooth" } ?: "Impresora Bluetooth",
                        address = device.address,
                        isBle = isBle
                    )
                }
                .sortedBy { it.name.lowercase(Locale.US) }
        } catch (_: SecurityException) {
            emptyList()
        }
    }

    suspend fun printOrderTicket(
        address: String,
        restaurantName: String,
        order: OrderRecord,
        kitchenCopy: Boolean = false
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val bytes = buildOrderEscPosBytes(
            restaurantName = restaurantName.ifBlank { "Komi Restobar" },
            order = order,
            kitchenCopy = kitchenCopy
        )
        sendEscPosBytes(address, bytes)
    }

    suspend fun printTestTicket(
        address: String,
        restaurantName: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val bytes = buildTestEscPosBytes(restaurantName.ifBlank { "Komi Restobar" })
        sendEscPosBytes(address, bytes)
    }

    fun printHtmlFallback(
        activity: Activity,
        restaurantName: String,
        order: OrderRecord,
        kitchenCopy: Boolean = false
    ) {
        val html = buildTicketHtml(
            restaurantName = restaurantName.ifBlank { "Komi Restobar" },
            order = order,
            kitchenCopy = kitchenCopy
        )
        val shortId = shortOrderId(order.id)
        val jobName = if (kitchenCopy) "Comanda_$shortId" else "Ticket_$shortId"

        Handler(Looper.getMainLooper()).post {
            if (activity.isFinishing || activity.isDestroyed) return@post
            try {
                val webView = WebView(activity)
                activePrintWebView = webView
                webView.settings.javaScriptEnabled = false
                webView.webViewClient = object : WebViewClient() {
                    override fun onPageFinished(view: WebView, url: String) {
                        try {
                            val printManager = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                            if (printManager != null) {
                                val adapter = view.createPrintDocumentAdapter(jobName)
                                val attrs = PrintAttributes.Builder()
                                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                    .build()
                                printManager.print(jobName, adapter, attrs)
                            }
                        } catch (_: Exception) {
                        }
                    }
                }
                webView.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
            } catch (_: Exception) {
            }
        }
    }

    private fun sendEscPosBytes(address: String, payload: ByteArray): Result<Unit> {
        val cleanAddress = address.trim()
        if (cleanAddress.isBlank()) {
            return Result.failure(IllegalArgumentException("No se seleccionó una impresora Bluetooth."))
        }
        if (!hasBluetoothConnectPermission()) {
            return Result.failure(SecurityException("Falta el permiso de Bluetooth para imprimir."))
        }

        val adapter = getBluetoothAdapter()
            ?: return Result.failure(IllegalStateException("Bluetooth no disponible en este dispositivo."))
        if (!adapter.isEnabled) {
            return Result.failure(IllegalStateException("Activa el Bluetooth antes de imprimir."))
        }

        var socket: BluetoothSocket? = null
        return try {
            val device = adapter.getRemoteDevice(cleanAddress)

            try {
                @SuppressLint("MissingPermission")
                if (adapter.isDiscovering) {
                    adapter.cancelDiscovery()
                }
            } catch (_: SecurityException) {
            }

            socket = connectRfcommSocket(device)
            val outputStream = socket.outputStream
            var offset = 0
            while (offset < payload.size) {
                val len = minOf(WRITE_CHUNK_SIZE, payload.size - offset)
                outputStream.write(payload, offset, len)
                outputStream.flush()
                offset += len
                if (offset < payload.size) {
                    Thread.sleep(20L)
                }
            }
            outputStream.flush()
            // Allow printer buffer to drain before tearing down RFCOMM socket.
            Thread.sleep(150L)
            Result.success(Unit)
        } catch (se: SecurityException) {
            Result.failure(SecurityException("Permiso Bluetooth denegado: ${se.message}", se))
        } catch (e: Exception) {
            Result.failure(IOException("No se pudo imprimir en $cleanAddress: ${e.message ?: "Error de conexión"}", e))
        } finally {
            try {
                socket?.close()
            } catch (_: Exception) {
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun connectRfcommSocket(device: BluetoothDevice): BluetoothSocket {
        val primary = device.createRfcommSocketToServiceRecord(SPP_UUID)
        return try {
            primary.connect()
            primary
        } catch (primaryErr: IOException) {
            try {
                primary.close()
            } catch (_: Exception) {
            }
            val fallback = device.createInsecureRfcommSocketToServiceRecord(SPP_UUID)
            try {
                fallback.connect()
                fallback
            } catch (fallbackErr: IOException) {
                try {
                    fallback.close()
                } catch (_: Exception) {
                }
                throw primaryErr
            }
        }
    }

    private fun getBluetoothAdapter(): BluetoothAdapter? {
        val manager = appContext.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        return manager?.adapter
    }

    private fun hasBluetoothConnectPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(
                appContext,
                Manifest.permission.BLUETOOTH_CONNECT
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    private fun buildTestEscPosBytes(restaurantName: String): ByteArray {
        val out = EscPosBuilder()
        out.init()
        out.alignCenter()
        out.bold(true)
        out.doubleSize(true)
        out.line(restaurantName.uppercase(Locale.US))
        out.doubleSize(false)
        out.line("PRUEBA DE IMPRESION")
        out.bold(false)
        out.divider()
        out.alignLeft()
        out.line("Fecha: ${formatLimaDateTime(System.currentTimeMillis())}")
        out.line("Ancho: Papel termico 58mm")
        out.line("Estado: Conexion Bluetooth OK")
        out.divider()
        out.alignCenter()
        out.bold(true)
        out.line("KOMI STAFF NATIVO")
        out.bold(false)
        out.feed(4)
        out.cut()
        return out.toByteArray()
    }

    private fun buildOrderEscPosBytes(
        restaurantName: String,
        order: OrderRecord,
        kitchenCopy: Boolean
    ): ByteArray {
        val out = EscPosBuilder()
        val shortId = shortOrderId(order.id)
        val location = formatLocation(order)
        val dateText = formatOrderTimestamp(order)

        out.init()
        out.alignCenter()
        out.bold(true)
        out.doubleSize(true)
        out.line(if (kitchenCopy) "*** COCINA ***" else restaurantName.uppercase(Locale.US))
        out.doubleSize(false)

        if (kitchenCopy) {
            out.line(restaurantName.uppercase(Locale.US))
            out.doubleSize(true)
            out.line(location)
            out.doubleSize(false)
            out.line("COMANDA #$shortId")
            out.bold(false)
            out.divider()
            out.alignLeft()
            out.line("Hora: $dateText")
            if (order.waiterName.isNotBlank()) out.line("Mozo: ${order.waiterName}")
            if (order.customerName.isNotBlank()) out.line("Cliente: ${order.customerName}")
            out.divider()

            val kitchenItems = order.items.filter { !it.skipKitchen }.ifEmpty { order.items }
            for (item in kitchenItems) {
                out.bold(true)
                out.line("${item.quantity}x ${item.title}")
                out.bold(false)
                if (item.takeaway) {
                    out.line("   [PARA LLEVAR]")
                }
                if (item.notes.isNotBlank()) {
                    out.line("   NOTA: ${item.notes}")
                }
            }

            if (order.notes.isNotBlank()) {
                out.divider()
                out.bold(true)
                out.line("OBS: ${order.notes}")
                out.bold(false)
            }
            out.divider()
            out.feed(4)
            out.cut()
            return out.toByteArray()
        }

        val inv = order.issuedInvoice
        val isPaid = order.paymentStatus.equals("paid", ignoreCase = true)
        val docTitle = when {
            !isPaid -> "PRECUENTA"
            order.docType.equals("BOLETA", ignoreCase = true) -> "BOLETA DE VENTA ELECTRONICA"
            order.docType.equals("FACTURA", ignoreCase = true) -> "FACTURA ELECTRONICA"
            else -> "NOTA DE VENTA"
        }

        if (inv != null) {
            if (inv.emisorRazonSocial.isNotBlank()) {
                out.bold(true)
                out.line(inv.emisorRazonSocial)
                out.bold(false)
            }
            if (inv.emisorRuc.isNotBlank()) out.line("RUC: ${inv.emisorRuc}")
            if (inv.emisorDireccion.isNotBlank()) out.line(inv.emisorDireccion)
            out.divider()
        }

        out.bold(true)
        out.line(docTitle)
        out.line(if (inv?.formattedNumber?.isNotBlank() == true) inv.formattedNumber else "#$shortId")
        out.bold(false)
        out.divider()

        out.alignLeft()
        out.line("Fecha: $dateText")
        out.line("Ubicacion: $location")
        if (order.waiterName.isNotBlank()) out.line("Atiende: ${order.waiterName}")
        out.line("Cliente: ${order.customerName.ifBlank { "Cliente General" }}")
        if (order.customerDoc.isNotBlank()) out.line("Doc: ${order.customerDoc}")
        out.line(
            if (isPaid) "Pago: ${order.paymentMethod.uppercase(Locale.US)}" else "Estado: POR COBRAR"
        )
        out.divider()

        out.bold(true)
        out.line(formatColumns("CANT DESCRIPCION", "IMPORTE"))
        out.bold(false)

        for (item in order.items) {
            val lineTotal = item.price * item.quantity
            val left = "${item.quantity}x ${item.title}"
            val right = formatMoney(lineTotal)
            printWrappedItemRow(out, left, right)
            if (item.notes.isNotBlank()) {
                out.line("  (${item.notes})")
            }
        }

        out.divider()
        val subtotal = if (order.subtotal > 0.0) order.subtotal else order.items.sumOf { it.price * it.quantity }
        if (inv != null && inv.igv > 0.0) {
            out.line(formatColumns("Op. Gravada:", formatMoney(inv.subtotal)))
            out.line(formatColumns("IGV (18%):", formatMoney(inv.igv)))
        } else {
            out.line(formatColumns("Subtotal:", formatMoney(subtotal)))
        }
        if (order.takeawayCharge > 0.0) {
            out.line(formatColumns("Taper / Envase:", formatMoney(order.takeawayCharge)))
        }
        out.bold(true)
        out.line(formatColumns("TOTAL:", formatMoney(inv?.total?.takeIf { it > 0.0 } ?: order.total)))
        out.bold(false)
        if (inv?.amountInWords?.isNotBlank() == true) {
            out.line("SON: ${inv.amountInWords}")
        }

        if (order.notes.isNotBlank()) {
            out.divider()
            out.line("Notas: ${order.notes}")
        }

        out.divider()
        out.alignCenter()
        val isFiscal = order.docType.equals("BOLETA", ignoreCase = true) ||
            order.docType.equals("FACTURA", ignoreCase = true)
        if (inv != null) {
            if (inv.hash.isNotBlank()) out.line("Hash SUNAT: ${inv.hash}")
            if (inv.qrString.isNotBlank()) out.line("Representacion impresa SUNAT")
        } else if (!isFiscal) {
            out.line("CONSTANCIA DE CONSUMO INTERNO")
        }
        out.bold(true)
        out.line("Gracias por su preferencia!")
        out.bold(false)
        out.feed(4)
        out.cut()
        return out.toByteArray()
    }

    private fun printWrappedItemRow(out: EscPosBuilder, left: String, right: String) {
        val cleanLeft = sanitizeAscii(left)
        val cleanRight = sanitizeAscii(right)
        val maxLeftSingleLine = PAPER_COLUMNS - cleanRight.length - 1
        if (cleanLeft.length <= maxLeftSingleLine) {
            out.line(formatColumns(cleanLeft, cleanRight))
        } else {
            val chunks = cleanLeft.chunked(PAPER_COLUMNS)
            chunks.dropLast(1).forEach { out.line(it) }
            val tail = chunks.last()
            if (tail.length <= maxLeftSingleLine) {
                out.line(formatColumns(tail, cleanRight))
            } else {
                out.line(tail)
                out.line(formatColumns("", cleanRight))
            }
        }
    }

    private fun buildTicketHtml(
        restaurantName: String,
        order: OrderRecord,
        kitchenCopy: Boolean
    ): String {
        val esc = { value: String -> TextUtils.htmlEncode(value) }
        val shortId = esc(shortOrderId(order.id))
        val restEsc = esc(restaurantName.uppercase(Locale.US))
        val location = esc(formatLocation(order))
        val dateText = esc(formatOrderTimestamp(order))
        val waiter = esc(order.waiterName.ifBlank { "Personal" })
        val customer = esc(order.customerName.ifBlank { "Cliente General" })

        val displayItems: List<OrderLineItem> = if (kitchenCopy) {
            order.items.filter { !it.skipKitchen }.ifEmpty { order.items }
        } else {
            order.items
        }

        val itemsHtml = displayItems.joinToString("\n") { item ->
            val noteHtml = if (item.notes.isNotBlank()) {
                "<div class=\"note\">(${esc(item.notes)})</div>"
            } else {
                ""
            }
            val takeawayTag = if (kitchenCopy && item.takeaway) {
                "<div class=\"note\"><b>[PARA LLEVAR]</b></div>"
            } else {
                ""
            }
            val priceCol = if (kitchenCopy) {
                ""
            } else {
                "<div class=\"price\">${esc(formatMoney(item.price * item.quantity))}</div>"
            }
            """
            <div class="item-row">
              <div class="item-desc">
                <div><b>${item.quantity}x</b> ${esc(item.title)}</div>
                $takeawayTag
                $noteHtml
              </div>
              $priceCol
            </div>
            """.trimIndent()
        }

        val isPaid = order.paymentStatus.equals("paid", ignoreCase = true)
        val docLabel = when {
            kitchenCopy -> "COMANDA DE COCINA"
            !isPaid -> "PRECUENTA"
            order.docType.equals("BOLETA", ignoreCase = true) -> "BOLETA DE VENTA"
            order.docType.equals("FACTURA", ignoreCase = true) -> "FACTURA ELECTRÓNICA"
            else -> "NOTA DE VENTA"
        }

        val totalsHtml = if (kitchenCopy) {
            ""
        } else {
            val subtotal = if (order.subtotal > 0.0) order.subtotal else order.items.sumOf { it.price * it.quantity }
            val taperRow = if (order.takeawayCharge > 0.0) {
                "<div class=\"row\"><span>Taper / Envase:</span><span>${esc(formatMoney(order.takeawayCharge))}</span></div>"
            } else {
                ""
            }
            """
            <div class="divider"></div>
            <div class="row"><span>Subtotal:</span><span>${esc(formatMoney(subtotal))}</span></div>
            $taperRow
            <div class="row total"><span>TOTAL:</span><span>${esc(formatMoney(order.total))}</span></div>
            <div class="divider"></div>
            <div class="center small">¡GRACIAS POR SU PREFERENCIA!</div>
            """.trimIndent()
        }

        val notesHtml = if (order.notes.isNotBlank()) {
            "<div class=\"divider\"></div><div class=\"small\"><b>Obs:</b> ${esc(order.notes)}</div>"
        } else {
            ""
        }

        return """
            <!DOCTYPE html>
            <html lang="es">
              <head>
                <meta charset="utf-8" />
                <title>Ticket #$shortId</title>
                <style>
                  @page { margin: 0; size: 58mm auto; }
                  body {
                    font-family: 'Courier New', Courier, monospace;
                    font-size: 11px;
                    color: #000;
                    background: #fff;
                    width: 54mm;
                    margin: 0 auto;
                    padding: 6px 4px;
                    line-height: 1.25;
                  }
                  .center { text-align: center; }
                  .bold { font-weight: 800; }
                  .title { font-size: 13px; font-weight: 900; margin-bottom: 2px; }
                  .divider { border-top: 1px dashed #333; margin: 6px 0; }
                  .row { display: flex; justify-content: space-between; margin-bottom: 2px; }
                  .item-row { display: flex; justify-content: space-between; margin-bottom: 4px; }
                  .item-desc { flex: 1; padding-right: 4px; }
                  .price { font-weight: bold; white-space: nowrap; }
                  .note { font-size: 9px; color: #444; font-style: italic; }
                  .total { font-size: 13px; font-weight: 900; margin-top: 3px; }
                  .small { font-size: 10px; }
                </style>
              </head>
              <body>
                <div class="center">
                  <div class="title">$restEsc</div>
                  <div class="bold">${esc(docLabel)}</div>
                  <div class="bold">#$shortId</div>
                </div>
                <div class="divider"></div>
                <div class="row"><span>Fecha:</span><span>$dateText</span></div>
                <div class="row"><span>Ubicación:</span><span class="bold">$location</span></div>
                <div class="row"><span>Mozo:</span><span>$waiter</span></div>
                <div class="row"><span>Cliente:</span><span>$customer</span></div>
                ${if (!kitchenCopy) "<div class=\"row\"><span>Pago:</span><span>${esc(if (isPaid) order.paymentMethod.uppercase(Locale.US) else "POR COBRAR")}</span></div>" else ""}
                <div class="divider"></div>
                $itemsHtml
                $notesHtml
                $totalsHtml
              </body>
            </html>
        """.trimIndent()
    }

    private fun formatOrderTimestamp(order: OrderRecord): String {
        val epoch = OfflineOrderReminderEngine.parseTimestampMs(order.createdAt)
            ?: OfflineOrderReminderEngine.parseTimestampMs(order.updatedAt)
            ?: System.currentTimeMillis()
        return formatLimaDateTime(epoch)
    }

    private fun formatLimaDateTime(epochMs: Long): String {
        val sdf = SimpleDateFormat("dd/MM/yy HH:mm", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("America/Lima")
        return sdf.format(Date(epochMs))
    }

    private fun shortOrderId(id: String): String {
        val clean = id.removePrefix("ord_").removePrefix("temp_")
        return clean.takeLast(8).uppercase(Locale.US).ifBlank { "000001" }
    }

    private fun formatLocation(order: OrderRecord): String {
        val table = order.tableNumber?.trim().orEmpty()
        return when {
            order.orderType.equals("mesa", ignoreCase = true) && table.isNotBlank() -> "MESA #$table"
            order.orderType.equals("delivery", ignoreCase = true) -> "DELIVERY"
            table.isNotBlank() -> table.uppercase(Locale.US)
            else -> "PARA LLEVAR"
        }
    }

    private fun formatMoney(amount: Double): String =
        String.format(Locale.US, "S/ %.2f", amount)

    private fun formatColumns(left: String, right: String): String {
        val cleanLeft = sanitizeAscii(left)
        val cleanRight = sanitizeAscii(right)
        val spaces = (PAPER_COLUMNS - cleanLeft.length - cleanRight.length).coerceAtLeast(1)
        return cleanLeft + " ".repeat(spaces) + cleanRight
    }

    private class EscPosBuilder {
        private val buffer = ByteArrayOutputStream()

        fun init() {
            buffer.write(byteArrayOf(0x1B, 0x40))
        }

        fun alignLeft() {
            buffer.write(byteArrayOf(0x1B, 0x61, 0x00))
        }

        fun alignCenter() {
            buffer.write(byteArrayOf(0x1B, 0x61, 0x01))
        }

        fun bold(enabled: Boolean) {
            buffer.write(byteArrayOf(0x1B, 0x45, if (enabled) 0x01 else 0x00))
        }

        fun doubleSize(enabled: Boolean) {
            buffer.write(byteArrayOf(0x1D, 0x21, if (enabled) 0x11 else 0x00))
        }

        fun divider() {
            line("-".repeat(PAPER_COLUMNS))
        }

        fun line(text: String = "") {
            val ascii = sanitizeAscii(text)
            for (ch in ascii) {
                buffer.write(ch.code and 0xFF)
            }
            buffer.write(0x0A)
        }

        fun feed(lines: Int) {
            buffer.write(byteArrayOf(0x1B, 0x64, lines.coerceIn(1, 10).toByte()))
        }

        fun cut() {
            buffer.write(byteArrayOf(0x1D, 0x56, 0x00))
        }

        fun toByteArray(): ByteArray = buffer.toByteArray()
    }

    companion object {
        private val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
        private const val WRITE_CHUNK_SIZE = 512
        private const val PAPER_COLUMNS = 32

        private val DIACRITICS_REGEX = Regex("\\p{InCombiningDiacriticalMarks}+")

        private fun sanitizeAscii(input: String): String {
            val normalized = Normalizer.normalize(input, Normalizer.Form.NFD)
            return DIACRITICS_REGEX.replace(normalized, "")
                .replace('\u201C', '"')
                .replace('\u201D', '"')
                .replace('\u2018', '\'')
                .replace('\u2019', '\'')
        }
    }
}
