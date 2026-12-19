package app.komi.staff.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.TableRestaurant
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.window.Dialog
import app.komi.staff.data.CustomerRecord
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.OrderRecord
import app.komi.staff.data.ProductItem
import app.komi.staff.data.RolePermissions
import app.komi.staff.ui.components.CheckoutDialog
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatOrderTypeLabel
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.CartItem
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState

private data class OrderTypeOption(val key: String, val label: String)

private val orderTypeOptions = listOf(
    OrderTypeOption("mesa", "Mesa"),
    OrderTypeOption("llevar", "Para Llevar"),
    OrderTypeOption("delivery", "Delivery")
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PosOrderScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    var showCustomerRow by remember { mutableStateOf(false) }
    var showCustomerPickerDialog by remember { mutableStateOf(false) }
    var showCartSheet by remember { mutableStateOf(false) }
    var showCheckoutDialog by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val canCheckout = RolePermissions.canCheckout(state.session?.user, state.isImpersonating)
    val canCreateTakeaway = RolePermissions.canCreateTakeaway(state.session?.user, state.isImpersonating)

    val editingOrder = remember(state.editingOrderId, state.orders) {
        state.editingOrderId?.let { id -> state.orders.firstOrNull { it.id == id } }
    }

    val categories = remember(state.products) {
        val dynamic = state.products
            .filter { it.isActive }
            .map { it.categoryName.trim() }
            .filter { it.isNotBlank() && !it.equals("Todos", ignoreCase = true) }
            .distinctBy { it.lowercase() }
        listOf("Todos") + dynamic
    }

    val filteredProducts = remember(state.products, state.selectedCategory, state.productSearchQuery) {
        val query = state.productSearchQuery.trim()
        state.products.filter { product ->
            if (!product.isActive) return@filter false
            val catMatch = state.selectedCategory.equals("Todos", ignoreCase = true) ||
                product.categoryName.equals(state.selectedCategory, ignoreCase = true) ||
                product.categoryId.equals(state.selectedCategory, ignoreCase = true)
            val searchMatch = query.isBlank() ||
                product.title.contains(query, ignoreCase = true) ||
                product.categoryName.contains(query, ignoreCase = true)
            catMatch && searchMatch
        }
    }

    val cartQuantities = remember(state.cart) {
        state.cart.associate { it.product.id to it.quantity }
    }

    val cartSubtotal = remember(state.cart) {
        state.cart.sumOf { it.product.price * it.quantity }
    }
    val cartTaperCharge = remember(state.cart, state.orderType) {
        if (state.orderType != "llevar") {
            0.0
        } else {
            state.cart.sumOf { item ->
                if (item.product.chargesTaper) {
                    item.product.taperPrice * item.quantity
                } else {
                    0.0
                }
            }
        }
    }
    val cartTotal = cartSubtotal + cartTaperCharge
    val cartCount = remember(state.cart) { state.cart.sumOf { it.quantity } }
    val checkoutTotal = (editingOrder?.total ?: 0.0) + cartTotal

    Column(modifier = Modifier.fillMaxSize()) {
        // POS header + order type + collapsible customer/notes
        Surface(
            color = KomiColors.Surface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = when (state.orderType) {
                                "mesa" -> Icons.Filled.TableRestaurant
                                "delivery" -> Icons.Filled.LocalShipping
                                else -> Icons.Filled.ShoppingBag
                            },
                            contentDescription = null,
                            tint = KomiColors.Primary,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = formatOrderTypeLabel(state.orderType, state.selectedTableNumber),
                            style = MaterialTheme.typography.titleMedium,
                            color = KomiColors.OnSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (editingOrder != null) {
                            StatusPill(text = "Agregando", color = KomiColors.Cyan)
                        }
                    }

                    TextButton(
                        onClick = { showCustomerRow = !showCustomerRow },
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "Cliente / Notas",
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.Primary
                        )
                        Icon(
                            imageVector = if (showCustomerRow) {
                                Icons.Filled.ExpandLess
                            } else {
                                Icons.Filled.ExpandMore
                            },
                            contentDescription = null,
                            tint = KomiColors.Primary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                // Order type chips
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    orderTypeOptions.forEach { option ->
                        val selected = state.orderType == option.key
                        val enabled = editingOrder == null && (option.key == "mesa" || canCreateTakeaway)
                        FilterChip(
                            selected = selected,
                            enabled = enabled,
                            onClick = { if (enabled) viewModel.setOrderType(option.key) },
                            label = {
                                Text(
                                    text = option.label,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = KomiColors.Primary.copy(alpha = 0.2f),
                                selectedLabelColor = KomiColors.Primary,
                                containerColor = KomiColors.SurfaceVariant,
                                labelColor = KomiColors.OnSurfaceVariant
                            ),
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                AnimatedVisibility(visible = showCustomerRow) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        val fieldColors = posFieldColors()
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = state.customerName,
                                onValueChange = { viewModel.setCustomerName(it) },
                                label = { Text("Cliente") },
                                singleLine = true,
                                colors = fieldColors,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            )
                            OutlinedTextField(
                                value = state.customerPhone,
                                onValueChange = { viewModel.setCustomerPhone(it) },
                                label = { Text("Teléfono") },
                                singleLine = true,
                                colors = fieldColors,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(0.9f)
                            )
                        }
                        OutlinedTextField(
                            value = state.orderNotes,
                            onValueChange = { viewModel.setOrderNotes(it) },
                            label = { Text("Notas de la comanda") },
                            singleLine = true,
                            colors = fieldColors,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedButton(
                            onClick = { showCustomerPickerDialog = true },
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, KomiColors.Primary.copy(alpha = 0.5f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Person,
                                contentDescription = null,
                                tint = KomiColors.Primary,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Buscar o registrar cliente",
                                style = MaterialTheme.typography.labelMedium,
                                color = KomiColors.Primary,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.5f))

        // Search & Categories
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = state.productSearchQuery,
                onValueChange = { viewModel.setProductSearch(it) },
                placeholder = { Text("Buscar plato o bebida...") },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Filled.Search,
                        contentDescription = null,
                        tint = KomiColors.OnSurfaceVariant
                    )
                },
                trailingIcon = {
                    if (state.productSearchQuery.isNotBlank()) {
                        IconButton(onClick = { viewModel.setProductSearch("") }) {
                            Icon(
                                imageVector = Icons.Filled.Close,
                                contentDescription = "Limpiar búsqueda",
                                tint = KomiColors.OnSurfaceVariant
                            )
                        }
                    }
                },
                singleLine = true,
                colors = posFieldColors(),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            )

            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(end = 8.dp)
            ) {
                items(categories, key = { it }) { category ->
                    val selected = state.selectedCategory.equals(category, ignoreCase = true)
                    FilterChip(
                        selected = selected,
                        onClick = { viewModel.selectCategory(category) },
                        label = { Text(category) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = KomiColors.Primary.copy(alpha = 0.22f),
                            selectedLabelColor = KomiColors.Primary,
                            containerColor = KomiColors.Surface,
                            labelColor = KomiColors.OnSurfaceVariant
                        )
                    )
                }
            }
        }

        // Products Grid
        if (filteredProducts.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.Restaurant,
                title = "Sin productos encontrados",
                subtitle = "Prueba con otra categoría o limpia el filtro de búsqueda.",
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyVerticalGrid(
                columns = GridCells.Adaptive(minSize = 156.dp),
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 12.dp)
            ) {
                items(filteredProducts, key = { it.id }) { product ->
                    ProductGridCard(
                        product = product,
                        cartQty = cartQuantities[product.id] ?: 0,
                        showTaperBadge = state.orderType == "llevar" && product.chargesTaper,
                        onAdd = { viewModel.addToCart(product) }
                    )
                }
            }
        }

        // Sticky Bottom Cart Bar
        if (cartCount > 0 || editingOrder != null) {
            Surface(
                color = KomiColors.Surface,
                border = BorderStroke(1.dp, KomiColors.Outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (cartCount > 0) {
                                "$cartCount ${if (cartCount == 1) "ítem nuevo" else "ítems nuevos"}"
                            } else {
                                "Cuenta ${formatOrderTypeLabel(editingOrder?.orderType.orEmpty(), editingOrder?.tableNumber)}"
                            },
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.OnSurfaceVariant
                        )
                        Text(
                            text = formatSoles(if (cartCount > 0) cartTotal else (editingOrder?.total ?: 0.0)),
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = KomiColors.Primary
                        )
                    }

                    if (cartCount > 0 || editingOrder != null) {
                        OutlinedButton(
                            onClick = { showCartSheet = true },
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, KomiColors.Primary),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.ShoppingCart,
                                contentDescription = null,
                                tint = KomiColors.Primary,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (cartCount > 0) "Ver" else "Cuenta",
                                color = KomiColors.Primary,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    if (cartCount > 0) {
                        Button(
                            onClick = { viewModel.submitOrderToKitchen() },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KomiColors.Primary,
                                contentColor = KomiColors.OnPrimary
                            ),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Kitchen,
                                contentDescription = null,
                                modifier = Modifier.size(17.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "Enviar",
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    if (canCheckout) {
                        Button(
                            onClick = { showCheckoutDialog = true },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KomiColors.Secondary,
                                contentColor = KomiColors.OnSecondary
                            ),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Payments,
                                contentDescription = null,
                                modifier = Modifier.size(17.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "Cobrar",
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }

    if (showCartSheet) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showCartSheet = false },
            sheetState = sheetState,
            containerColor = KomiColors.Surface
        ) {
            CartReviewSheetContent(
                cart = state.cart,
                editingOrder = editingOrder,
                canCheckout = canCheckout,
                subtotal = cartSubtotal,
                taperCharge = cartTaperCharge,
                total = cartTotal,
                isSubmitting = state.isLoading,
                onUpdateQuantity = { id, delta -> viewModel.updateCartQuantity(id, delta) },
                onRemove = { id -> viewModel.removeFromCart(id) },
                onClearCart = {
                    viewModel.clearCart()
                    showCartSheet = false
                },
                onSendToKitchen = {
                    viewModel.submitOrderToKitchen()
                    showCartSheet = false
                },
                onCheckoutNow = {
                    showCartSheet = false
                    showCheckoutDialog = true
                }
            )
        }
    }

    if (showCheckoutDialog && canCheckout) {
        CheckoutDialog(
            title = "Cobrar Pedido",
            subtitle = formatOrderTypeLabel(state.orderType, state.selectedTableNumber),
            total = checkoutTotal,
            initialCustomerName = state.customerName.ifBlank { editingOrder?.customerName.orEmpty() },
            isCashShiftOpen = state.cashShift.isOpen,
            hasBillingPermission = state.hasBillingPermission,
            isOffline = state.isOffline,
            isLoading = state.isLoading,
            errorMessage = state.errorMessage,
            ticketSettings = state.ticketSettings,
            fallbackRestaurantName = state.session?.user?.restaurantName.orEmpty().ifBlank { "Komi Restobar" },
            selectedPrinterName = state.selectedPrinterName,
            pairedPrinters = state.pairedPrinters,
            onRefreshPrinters = { viewModel.refreshPairedPrinters() },
            onSelectPrinter = { viewModel.selectPrinter(it) },
            onDismiss = { showCheckoutDialog = false },
            onLookupDniRuc = { docTypeLookup, numberLookup, cb ->
                viewModel.lookupDniRuc(docTypeLookup, numberLookup, cb)
            },
            onConfirmCheckout = { paymentMethod, cashReceived, docType, custDocType, custDocNum, custDenom, custAddress, refCode, mixedSummary, onSuccess ->
                viewModel.checkoutOrder(
                    orderId = state.editingOrderId,
                    paymentMethod = paymentMethod,
                    cashReceived = cashReceived,
                    docType = docType,
                    customerDocType = custDocType,
                    customerDocNumber = custDocNum,
                    customerDenominacion = custDenom,
                    customerAddress = custAddress,
                    referenceCode = refCode,
                    mixedBreakdownSummary = mixedSummary,
                    onSuccess = onSuccess
                )
            },
            onPrintTicket = { completed ->
                viewModel.printOrderTicket(completed, kitchenCopy = false)
            }
        )
    }

    if (showCustomerPickerDialog) {
        CustomerQuickPickerDialog(
            customers = state.customers,
            onSelectCustomer = { selected ->
                viewModel.setCustomerName(selected.name)
                if (selected.phone.isNotBlank()) {
                    viewModel.setCustomerPhone(selected.phone)
                }
                showCustomerPickerDialog = false
            },
            onCreateCustomer = { name, phone, docNumber, onDone ->
                scope.launch {
                    viewModel.createCustomerQuick(
                        name = name,
                        phone = phone,
                        docType = if (docNumber.length == 11) "RUC" else "DNI",
                        docNumber = docNumber
                    )
                    onDone()
                    showCustomerPickerDialog = false
                }
            },
            onDismiss = { showCustomerPickerDialog = false }
        )
    }
}

@Composable
private fun CustomerQuickPickerDialog(
    customers: List<CustomerRecord>,
    onSelectCustomer: (CustomerRecord) -> Unit,
    onCreateCustomer: (name: String, phone: String, docNumber: String, onDone: () -> Unit) -> Unit,
    onDismiss: () -> Unit
) {
    var search by remember { mutableStateOf("") }
    var isCreateMode by remember { mutableStateOf(false) }
    var newName by remember { mutableStateOf("") }
    var newPhone by remember { mutableStateOf("") }
    var newDoc by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }

    val filtered = remember(customers, search) {
        val q = search.trim().lowercase()
        if (q.isEmpty()) customers.take(15)
        else customers.filter {
            it.name.lowercase().contains(q) ||
                it.phone.lowercase().contains(q) ||
                it.docNumber.lowercase().contains(q)
        }.take(20)
    }

    fun openCreatePrefilled(rawQuery: String) {
        val trimmed = rawQuery.trim()
        val digitsOnly = trimmed.all { it.isDigit() } && trimmed.isNotEmpty()
        newName = if (!digitsOnly) trimmed else ""
        newPhone = if (digitsOnly && trimmed.length == 9) trimmed else ""
        newDoc = if (digitsOnly && trimmed.length != 9) trimmed else ""
        isCreateMode = true
    }

    Dialog(onDismissRequest = onDismiss) {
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
                        text = if (isCreateMode) "Nuevo Cliente" else "Seleccionar Cliente",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = KomiColors.OnSurface
                    )
                    IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                        Icon(Icons.Filled.Close, contentDescription = "Cerrar", tint = KomiColors.OnSurfaceVariant)
                    }
                }

                if (!isCreateMode) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        placeholder = { Text("Buscar por nombre, WhatsApp o DNI...") },
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                        singleLine = true,
                        colors = posFieldColors(),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (filtered.isEmpty()) {
                        Text(
                            text = "No se encontró ningún cliente.",
                            style = MaterialTheme.typography.bodySmall,
                            color = KomiColors.OnSurfaceVariant
                        )
                    } else {
                        LazyColumn(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(200.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            items(filtered, key = { it.id.ifBlank { it.name + it.phone } }) { c ->
                                Surface(
                                    onClick = { onSelectCustomer(c) },
                                    shape = RoundedCornerShape(10.dp),
                                    color = KomiColors.Background,
                                    border = BorderStroke(1.dp, KomiColors.Outline)
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 12.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(c.name, fontWeight = FontWeight.Bold, color = KomiColors.OnSurface)
                                            val sub = listOfNotNull(
                                                c.phone.takeIf { it.isNotBlank() }?.let { "WhatsApp: $it" },
                                                c.docNumber.takeIf { it.isNotBlank() }?.let { "${c.docType}: $it" }
                                            ).joinToString(" • ")
                                            if (sub.isNotBlank()) {
                                                Text(sub, style = MaterialTheme.typography.labelSmall, color = KomiColors.OnSurfaceVariant)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    Button(
                        onClick = { openCreatePrefilled(search) },
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KomiColors.Primary,
                            contentColor = KomiColors.OnPrimary
                        ),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Filled.PersonAdd, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (search.isNotBlank()) "Crear cliente \"${search.trim()}\"" else "Registrar nuevo cliente",
                            fontWeight = FontWeight.Bold
                        )
                    }
                } else {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text("Nombre *") },
                        singleLine = true,
                        colors = posFieldColors(),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = newPhone,
                        onValueChange = { newPhone = it },
                        label = { Text("WhatsApp (opcional)") },
                        singleLine = true,
                        colors = posFieldColors(),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = newDoc,
                        onValueChange = { newDoc = it },
                        label = { Text("DNI / RUC (opcional)") },
                        singleLine = true,
                        colors = posFieldColors(),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { isCreateMode = false },
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, KomiColors.Outline),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Volver", color = KomiColors.OnSurface)
                        }
                        Button(
                            onClick = {
                                if (newName.isBlank() || saving) return@Button
                                saving = true
                                onCreateCustomer(newName, newPhone, newDoc) {
                                    saving = false
                                }
                            },
                            enabled = newName.isNotBlank() && !saving,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KomiColors.Primary,
                                contentColor = KomiColors.OnPrimary
                            ),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(if (saving) "Guardando..." else "Guardar", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ProductGridCard(
    product: ProductItem,
    cartQty: Int,
    showTaperBadge: Boolean,
    onAdd: () -> Unit
) {
    val stockValue = product.stock
    val outOfStock = product.trackStock && stockValue != null && stockValue <= 0.0

    Card(
        onClick = { if (!outOfStock) onAdd() },
        enabled = !outOfStock,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = KomiColors.Surface,
            disabledContainerColor = KomiColors.Surface.copy(alpha = 0.55f)
        ),
        border = BorderStroke(
            width = if (cartQty > 0) 1.5.dp else 1.dp,
            color = when {
                outOfStock -> KomiColors.Error.copy(alpha = 0.4f)
                cartQty > 0 -> KomiColors.Primary
                else -> KomiColors.Outline
            }
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = product.categoryName.ifBlank { "General" },
                    style = MaterialTheme.typography.labelSmall,
                    color = KomiColors.OnSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )

                if (cartQty > 0) {
                    Surface(
                        shape = CircleShape,
                        color = KomiColors.Primary
                    ) {
                        Text(
                            text = cartQty.toString(),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = KomiColors.OnPrimary,
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                        )
                    }
                }
            }

            Text(
                text = product.title,
                style = MaterialTheme.typography.titleMedium,
                color = if (outOfStock) KomiColors.OnSurfaceVariant else KomiColors.OnSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.height(44.dp)
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = formatSoles(product.price),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = KomiColors.Primary
                )

                if (product.trackStock && stockValue != null) {
                    val stockColor = when {
                        stockValue <= 0.0 -> KomiColors.Error
                        stockValue <= 5.0 -> KomiColors.Primary
                        else -> KomiColors.Secondary
                    }
                    val stockText = if (stockValue <= 0.0) {
                        "Agotado"
                    } else {
                        "Stock ${stockValue.toInt()}"
                    }
                    StatusPill(text = stockText, color = stockColor)
                } else if (showTaperBadge) {
                    StatusPill(
                        text = "+Taper ${formatSoles(product.taperPrice)}",
                        color = KomiColors.OnSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun CartReviewSheetContent(
    cart: List<CartItem>,
    editingOrder: OrderRecord?,
    canCheckout: Boolean,
    subtotal: Double,
    taperCharge: Double,
    total: Double,
    isSubmitting: Boolean,
    onUpdateQuantity: (productId: String, delta: Int) -> Unit,
    onRemove: (productId: String) -> Unit,
    onClearCart: () -> Unit,
    onSendToKitchen: () -> Unit,
    onCheckoutNow: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .padding(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = if (cart.isNotEmpty()) "Resumen del Carrito" else "Cuenta Actual",
                    style = MaterialTheme.typography.titleLarge,
                    color = KomiColors.OnSurface
                )
                if (editingOrder != null) {
                    Text(
                        text = "${formatOrderTypeLabel(editingOrder.orderType, editingOrder.tableNumber)}: ${formatSoles(editingOrder.total)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = KomiColors.Cyan
                    )
                }
            }
            if (cart.isNotEmpty()) {
                TextButton(onClick = onClearCart) {
                    Text("Vaciar", color = KomiColors.Error)
                }
            }
        }

        HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.6f))

        LazyColumn(
            modifier = Modifier.height(260.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (editingOrder != null && editingOrder.items.isNotEmpty()) {
                item(key = "existing_header") {
                    Text(
                        text = "Platos ya registrados en la orden",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = KomiColors.Cyan
                    )
                }
                items(editingOrder.items.indices.toList(), key = { idx -> "existing_$idx" }) { idx ->
                    val existingItem = editingOrder.items[idx]
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = KomiColors.Background,
                        border = BorderStroke(1.dp, KomiColors.Outline)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "${existingItem.quantity}x ${existingItem.title}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = KomiColors.OnSurface,
                                modifier = Modifier.weight(1f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = formatSoles(existingItem.price * existingItem.quantity),
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                    }
                }
            }
            items(cart, key = { it.product.id }) { item ->
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = KomiColors.SurfaceVariant,
                    border = BorderStroke(1.dp, KomiColors.Outline)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.product.title,
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = KomiColors.OnSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${formatSoles(item.product.price)} c/u",
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            IconButton(
                                onClick = { onUpdateQuantity(item.product.id, -1) },
                                modifier = Modifier.size(32.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Remove,
                                    contentDescription = "Disminuir",
                                    tint = KomiColors.OnSurface,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Text(
                                text = item.quantity.toString(),
                                style = MaterialTheme.typography.titleMedium,
                                color = KomiColors.Primary
                            )
                            IconButton(
                                onClick = { onUpdateQuantity(item.product.id, 1) },
                                modifier = Modifier.size(32.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Add,
                                    contentDescription = "Aumentar",
                                    tint = KomiColors.OnSurface,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }

                        Text(
                            text = formatSoles(item.product.price * item.quantity),
                            style = MaterialTheme.typography.labelMedium,
                            color = KomiColors.OnSurface
                        )

                        IconButton(
                            onClick = { onRemove(item.product.id) },
                            modifier = Modifier.size(30.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Delete,
                                contentDescription = "Quitar",
                                tint = KomiColors.Error,
                                modifier = Modifier.size(17.dp)
                            )
                        }
                    }
                }
            }
        }

        HorizontalDivider(color = KomiColors.Outline.copy(alpha = 0.6f))

        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            SummaryAmountRow(label = "Subtotal nuevos ítems", amount = subtotal)
            if (taperCharge > 0.0) {
                SummaryAmountRow(label = "Cargo por taper", amount = taperCharge)
            }
            SummaryAmountRow(label = "Total nuevos ítems", amount = total, highlight = true)
            if (editingOrder != null) {
                SummaryAmountRow(
                    label = "Total acumulado mesa",
                    amount = editingOrder.total + total,
                    highlight = true
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = onSendToKitchen,
                enabled = cart.isNotEmpty() && !isSubmitting,
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Primary,
                    contentColor = KomiColors.OnPrimary
                ),
                modifier = Modifier.weight(1f).height(50.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Kitchen,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text("Enviar a Cocina", fontWeight = FontWeight.Bold)
            }

            if (canCheckout) {
                Button(
                    onClick = onCheckoutNow,
                    enabled = (cart.isNotEmpty() || editingOrder != null) && !isSubmitting,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = KomiColors.Secondary,
                        contentColor = KomiColors.OnSecondary
                    ),
                    modifier = Modifier.weight(1f).height(50.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Payments,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Cobrar Ahora", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun SummaryAmountRow(
    label: String,
    amount: Double,
    highlight: Boolean = false
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = if (highlight) MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodySmall,
            color = if (highlight) KomiColors.OnSurface else KomiColors.OnSurfaceVariant
        )
        Text(
            text = formatSoles(amount),
            style = if (highlight) MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodySmall,
            fontWeight = if (highlight) FontWeight.Bold else FontWeight.Medium,
            color = if (highlight) KomiColors.Primary else KomiColors.OnSurface
        )
    }
}

@Composable
private fun posFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = KomiColors.Primary,
    unfocusedBorderColor = KomiColors.Outline,
    focusedLabelColor = KomiColors.Primary,
    unfocusedLabelColor = KomiColors.OnSurfaceVariant,
    cursorColor = KomiColors.Primary,
    focusedContainerColor = KomiColors.SurfaceVariant,
    unfocusedContainerColor = KomiColors.SurfaceVariant
)
