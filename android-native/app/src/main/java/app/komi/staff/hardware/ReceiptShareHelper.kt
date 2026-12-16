package app.komi.staff.hardware

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.util.Base64
import androidx.core.content.FileProvider
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.RestaurantTicketSettings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToInt

object ReceiptShareHelper {

    suspend fun loadLogoBitmap(logoUrl: String?): Bitmap? = withContext(Dispatchers.IO) {
        val clean = logoUrl?.trim().orEmpty()
        if (clean.isEmpty()) return@withContext null
        runCatching {
            if (clean.startsWith("data:image", ignoreCase = true)) {
                val base64Part = clean.substringAfter("base64,", "")
                if (base64Part.isNotEmpty()) {
                    val bytes = Base64.decode(base64Part, Base64.DEFAULT)
                    return@runCatching BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                }
                return@runCatching null
            }
            if (clean.startsWith("http://", ignoreCase = true) || clean.startsWith("https://", ignoreCase = true)) {
                val conn = (URL(clean).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 5000
                    readTimeout = 5000
                    instanceFollowRedirects = true
                }
                conn.inputStream.use { stream ->
                    return@runCatching BitmapFactory.decodeStream(stream)
                }
            }
            null
        }.getOrNull()
    }

    fun resolveBusinessName(settings: RestaurantTicketSettings, fallbackName: String): String {
        val candidate = settings.name.trim()
        if (candidate.isNotEmpty() && !candidate.equals("MI RESTAURANTE", ignoreCase = true)) {
            return candidate
        }
        return fallbackName.trim().ifEmpty { "Komi Restobar" }
    }

    fun buildWhatsAppSummaryText(
        order: OrderRecord,
        settings: RestaurantTicketSettings,
        fallbackName: String
    ): String {
        val business = resolveBusinessName(settings, fallbackName).uppercase(Locale.US)
        val shortId = (order.id.removePrefix("ord_").takeLast(8)).uppercase(Locale.US)
        val docTitle = order.docType.ifBlank { "NOTA DE VENTA" }
        val location = when {
            !order.tableNumber.isNullOrBlank() -> "Mesa ${order.tableNumber}"
            order.orderType.equals("llevar", ignoreCase = true) -> "Para Llevar"
            order.orderType.equals("delivery", ignoreCase = true) -> "Delivery"
            else -> "Venta Directa"
        }
        val client = order.customerName.ifBlank { "Cliente General" }
        val dateText = formatReceiptDate(order.createdAt)
        val itemsBlock = order.items.joinToString("\n") { item ->
            val lineTotal = String.format(Locale.US, "%.2f", item.price * item.quantity)
            "• *${item.quantity}x* ${item.title}  ➔  _S/ ${lineTotal}_"
        }

        return buildString {
            appendLine("*COMPROBANTE DE PAGO*")
            appendLine("*$business*")
            appendLine("━━━━━━━━━━━━━━━━━━━━━━")
            appendLine("*Documento:* $docTitle")
            appendLine("*N° Pedido:* #$shortId")
            appendLine("*Fecha:* $dateText")
            appendLine("*Cliente:* $client")
            appendLine("*Ubicación:* $location")
            appendLine("━━━━━━━━━━━━━━━━━━━━━━")
            appendLine("*DETALLE DEL CONSUMO:*")
            appendLine(itemsBlock)
            appendLine("━━━━━━━━━━━━━━━━━━━━━━")
            appendLine("*TOTAL PAGADO: S/ ${String.format(Locale.US, "%.2f", order.total)}*")
            appendLine("*Método de Pago:* ${order.paymentMethod.ifBlank { "Efectivo" }}")
            appendLine("━━━━━━━━━━━━━━━━━━━━━━")
            append("¡Muchas gracias por su preferencia!")
        }
    }

    fun renderTicketBitmap(
        order: OrderRecord,
        settings: RestaurantTicketSettings,
        fallbackName: String,
        logoBitmap: Bitmap? = null
    ): Bitmap {
        val width = 576
        val pad = 32f
        val contentWidth = width - pad * 2f

        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textSize = 26f
            textAlign = Paint.Align.CENTER
        }
        val boldCenterPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textSize = 21f
            textAlign = Paint.Align.CENTER
        }
        val smallCenterPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.DKGRAY
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.NORMAL)
            textSize = 18f
            textAlign = Paint.Align.CENTER
        }
        val regularPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.NORMAL)
            textSize = 19f
            textAlign = Paint.Align.LEFT
        }
        val boldLeftPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textSize = 20f
            textAlign = Paint.Align.LEFT
        }
        val boldRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textSize = 20f
            textAlign = Paint.Align.RIGHT
        }
        val totalLeftPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textSize = 25f
            textAlign = Paint.Align.LEFT
        }
        val totalRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textSize = 25f
            textAlign = Paint.Align.RIGHT
        }
        val dashPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.GRAY
            strokeWidth = 2f
        }

        val business = resolveBusinessName(settings, fallbackName).uppercase(Locale.US)
        val shortId = (order.id.removePrefix("ord_").takeLast(8)).uppercase(Locale.US)
        val invNumber = order.issuedInvoice?.formattedNumber?.takeIf { it.isNotBlank() }
        val docHeader = order.docType.ifBlank { "NOTA DE PEDIDO" }.uppercase(Locale.US)
        val orderNumLabel = invNumber ?: "#$shortId"
        val dateText = formatReceiptDate(order.createdAt)
        val client = order.customerName.ifBlank { "CLIENTE VARIOS" }.uppercase(Locale.US)
        val location = when {
            !order.tableNumber.isNullOrBlank() -> "MESA ${order.tableNumber}"
            order.orderType.equals("llevar", ignoreCase = true) -> "PARA LLEVAR"
            order.orderType.equals("delivery", ignoreCase = true) -> "DELIVERY"
            else -> "VENTA DIRECTA"
        }

        // First pass to compute height
        var y = 36f
        val logoDrawHeight = if (logoBitmap != null) 110f else 0f
        if (logoBitmap != null) y += logoDrawHeight + 16f
        y += 32f // business name
        if (settings.ruc.isNotBlank()) y += 24f
        if (settings.address.isNotBlank()) y += wrapLines(settings.address, smallCenterPaint, contentWidth).size * 22f
        if (settings.phone.isNotBlank()) y += 22f
        y += 22f // divider
        y += 28f + 30f // docHeader + orderNumLabel
        y += 22f // divider
        y += 24f * 4f // fecha, cliente, ubicacion, pago
        y += 22f // divider
        y += 26f // table header
        for (item in order.items) {
            val lines = wrapLines("${item.quantity}x ${item.title}", regularPaint, contentWidth - 125f)
            y += max(1, lines.size) * 24f + 6f
        }
        y += 22f // divider
        y += 26f // subtotal
        if (order.takeawayCharge > 0.0) y += 26f
        y += 38f // total
        y += 24f // divider
        y += wrapLines(settings.ticketFooter, smallCenterPaint, contentWidth).size * 22f
        y += wrapLines(settings.ticketLegal, smallCenterPaint, contentWidth).size * 22f
        y += 36f

        val height = max(420, y.roundToInt())
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(Color.WHITE)

        var cy = 36f
        if (logoBitmap != null) {
            val scale = minOf(180f / logoBitmap.width, logoDrawHeight / logoBitmap.height)
            val dw = (logoBitmap.width * scale).roundToInt().coerceAtLeast(1)
            val dh = (logoBitmap.height * scale).roundToInt().coerceAtLeast(1)
            val left = ((width - dw) / 2f).roundToInt()
            val top = cy.roundToInt()
            canvas.drawBitmap(logoBitmap, null, Rect(left, top, left + dw, top + dh), null)
            cy += dh + 18f
        }

        canvas.drawText(business, width / 2f, cy, titlePaint)
        cy += 30f
        if (settings.ruc.isNotBlank()) {
            canvas.drawText("RUC: ${settings.ruc}", width / 2f, cy, smallCenterPaint)
            cy += 24f
        }
        if (settings.address.isNotBlank()) {
            for (line in wrapLines(settings.address, smallCenterPaint, contentWidth)) {
                canvas.drawText(line, width / 2f, cy, smallCenterPaint)
                cy += 22f
            }
        }
        if (settings.phone.isNotBlank()) {
            canvas.drawText("Telf. ${settings.phone}", width / 2f, cy, smallCenterPaint)
            cy += 22f
        }

        cy += 8f
        drawDashedLine(canvas, pad, width - pad, cy, dashPaint)
        cy += 28f
        canvas.drawText(docHeader, width / 2f, cy, boldCenterPaint)
        cy += 28f
        canvas.drawText(orderNumLabel, width / 2f, cy, titlePaint)
        cy += 16f
        drawDashedLine(canvas, pad, width - pad, cy, dashPaint)
        cy += 28f

        canvas.drawText("FECHA: $dateText", pad, cy, regularPaint); cy += 24f
        canvas.drawText("CLIENTE: $client", pad, cy, regularPaint); cy += 24f
        canvas.drawText("UBICACIÓN: $location", pad, cy, regularPaint); cy += 24f
        canvas.drawText("PAGO: ${order.paymentMethod.ifBlank { "EFECTIVO" }.uppercase(Locale.US)}", pad, cy, regularPaint); cy += 18f
        drawDashedLine(canvas, pad, width - pad, cy, dashPaint)
        cy += 26f

        canvas.drawText("CANT / DESCRIPCIÓN", pad, cy, boldLeftPaint)
        canvas.drawText("TOTAL", width - pad, cy, boldRightPaint)
        cy += 26f

        for (item in order.items) {
            val lines = wrapLines("${item.quantity}x ${item.title}", regularPaint, contentWidth - 125f)
            val priceText = String.format(Locale.US, "S/ %.2f", item.price * item.quantity)
            canvas.drawText(priceText, width - pad, cy, boldRightPaint)
            for (line in lines) {
                canvas.drawText(line, pad, cy, regularPaint)
                cy += 24f
            }
            cy += 6f
        }

        drawDashedLine(canvas, pad, width - pad, cy, dashPaint)
        cy += 26f

        val subtotal = if (order.subtotal > 0.0) order.subtotal else order.total
        canvas.drawText("SUBTOTAL:", pad, cy, regularPaint)
        canvas.drawText(String.format(Locale.US, "S/ %.2f", subtotal), width - pad, cy, boldRightPaint)
        cy += 26f

        if (order.takeawayCharge > 0.0) {
            canvas.drawText("EMPAQUE / TÁPER:", pad, cy, regularPaint)
            canvas.drawText(String.format(Locale.US, "S/ %.2f", order.takeawayCharge), width - pad, cy, boldRightPaint)
            cy += 26f
        }

        cy += 6f
        canvas.drawText("TOTAL A PAGAR:", pad, cy, totalLeftPaint)
        canvas.drawText(String.format(Locale.US, "S/ %.2f", order.total), width - pad, cy, totalRightPaint)
        cy += 28f

        drawDashedLine(canvas, pad, width - pad, cy, dashPaint)
        cy += 26f
        for (line in wrapLines(settings.ticketFooter, smallCenterPaint, contentWidth)) {
            canvas.drawText(line, width / 2f, cy, boldCenterPaint)
            cy += 22f
        }
        for (line in wrapLines(settings.ticketLegal, smallCenterPaint, contentWidth)) {
            canvas.drawText(line, width / 2f, cy, smallCenterPaint)
            cy += 22f
        }

        return bitmap
    }

    suspend fun generateTicketPdfFile(
        context: Context,
        order: OrderRecord,
        settings: RestaurantTicketSettings,
        fallbackName: String
    ): File = withContext(Dispatchers.IO) {
        val logo = loadLogoBitmap(settings.logoUrl)
        val bmp = renderTicketBitmap(order, settings, fallbackName, logo)
        val pageWidth = 227 // ~80mm in points (1/72 inch)
        val pageHeight = ((bmp.height.toFloat() / bmp.width.toFloat()) * pageWidth).roundToInt().coerceAtLeast(240)

        val pdf = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, 1).create()
        val page = pdf.startPage(pageInfo)
        page.canvas.drawBitmap(bmp, null, Rect(0, 0, pageWidth, pageHeight), Paint(Paint.FILTER_BITMAP_FLAG))
        pdf.finishPage(page)

        val dir = File(context.cacheDir, "receipts").apply { mkdirs() }
        val shortId = (order.id.removePrefix("ord_").takeLast(8)).uppercase(Locale.US)
        val outFile = File(dir, "comprobante-$shortId.pdf")
        FileOutputStream(outFile).use { fos -> pdf.writeTo(fos) }
        pdf.close()
        bmp.recycle()
        outFile
    }

    suspend fun generateTicketPngFile(
        context: Context,
        order: OrderRecord,
        settings: RestaurantTicketSettings,
        fallbackName: String
    ): File = withContext(Dispatchers.IO) {
        val logo = loadLogoBitmap(settings.logoUrl)
        val bmp = renderTicketBitmap(order, settings, fallbackName, logo)
        val dir = File(context.cacheDir, "receipts").apply { mkdirs() }
        val shortId = (order.id.removePrefix("ord_").takeLast(8)).uppercase(Locale.US)
        val outFile = File(dir, "comprobante-$shortId.png")
        FileOutputStream(outFile).use { fos ->
            bmp.compress(Bitmap.CompressFormat.PNG, 100, fos)
        }
        bmp.recycle()
        outFile
    }

    fun shareReceiptFile(
        context: Context,
        file: File,
        mimeType: String,
        summaryText: String,
        targetPhone: String = ""
    ) {
        val uri: Uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        val cleanPhone = normalizePeruPhone(targetPhone)
        if (cleanPhone.isNotEmpty()) {
            // Try direct WhatsApp share with jid hint if WhatsApp is installed
            for (pkg in listOf("com.whatsapp", "com.whatsapp.w4b")) {
                val directIntent = Intent(Intent.ACTION_SEND).apply {
                    type = mimeType
                    setPackage(pkg)
                    putExtra(Intent.EXTRA_STREAM, uri)
                    putExtra(Intent.EXTRA_TEXT, summaryText)
                    putExtra("jid", "$cleanPhone@s.whatsapp.net")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (directIntent.resolveActivity(context.packageManager) != null) {
                    runCatching {
                        context.startActivity(directIntent)
                        return
                    }
                }
            }
        }

        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_TEXT, summaryText)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(shareIntent, "Compartir comprobante").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(chooser)
    }

    fun copyTicketPngToClipboard(context: Context, file: File) {
        val uri: Uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val clip = ClipData.newUri(context.contentResolver, "Comprobante", uri)
        clipboard.setPrimaryClip(clip)
    }

    fun openWhatsAppDirect(context: Context, phone: String, summaryText: String) {
        val clean = normalizePeruPhone(phone)
        val encoded = URLEncoder.encode(summaryText, "UTF-8")
        val url = if (clean.isNotEmpty()) {
            "https://wa.me/$clean?text=$encoded"
        } else {
            "https://wa.me/?text=$encoded"
        }
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    private fun normalizePeruPhone(raw: String): String {
        val digits = raw.filter { it.isDigit() }
        if (digits.length == 9) return "51$digits"
        return digits
    }

    private fun formatReceiptDate(raw: String): String {
        return runCatching {
            val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US)
            val date = parser.parse(raw.take(19)) ?: Date()
            SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(date)
        }.getOrElse {
            SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(Date())
        }
    }

    private fun wrapLines(text: String, paint: Paint, maxWidth: Float): List<String> {
        val words = text.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        if (words.isEmpty()) return listOf("")
        val lines = mutableListOf<String>()
        var current = StringBuilder()
        for (word in words) {
            val test = if (current.isEmpty()) word else "$current $word"
            if (paint.measureText(test) <= maxWidth) {
                current = StringBuilder(test)
            } else {
                if (current.isNotEmpty()) lines.add(current.toString())
                current = StringBuilder(word)
            }
        }
        if (current.isNotEmpty()) lines.add(current.toString())
        return lines
    }

    private fun drawDashedLine(canvas: Canvas, startX: Float, endX: Float, y: Float, paint: Paint) {
        var x = startX
        while (x < endX) {
            val next = minOf(x + 10f, endX)
            canvas.drawLine(x, y, next, y, paint)
            x += 18f
        }
    }
}
