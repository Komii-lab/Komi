package app.komi.staff.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.komi.staff.data.AdminCategoryItem
import app.komi.staff.data.ProductItem
import app.komi.staff.ui.theme.KomiColors
import app.komi.staff.ui.theme.KomiEmptyState
import app.komi.staff.ui.theme.StatusPill
import app.komi.staff.ui.theme.formatSoles
import app.komi.staff.viewmodel.MainViewModel
import app.komi.staff.viewmodel.UiState
import java.util.Locale

private enum class ProductStatusFilter(val label: String) {
    ALL("Todos"),
    ACTIVE("Activos"),
    OUT_OR_INACTIVE("Agotados / Inactivos")
}

@Composable
fun OwnerProductsScreen(
    state: UiState,
    viewModel: MainViewModel
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("Todos") }
    var selectedStatus by remember { mutableStateOf(ProductStatusFilter.ALL) }
    var showCreateDialog by remember { mutableStateOf(false) }
    var editingProduct by remember { mutableStateOf<ProductItem?>(null) }

    val categoryOptions = remember(state.categories, state.products) {
        val combined = buildList {
            state.categories.forEach { cat ->
                val name = cat.name.trim()
                if (name.isNotBlank()) add(name)
            }
            state.products.forEach { prod ->
                val name = prod.categoryName.trim()
                if (name.isNotBlank()) add(name)
            }
        }
            .filter { !it.equals("Todos", ignoreCase = true) }
            .distinctBy { it.lowercase(Locale.US) }
        listOf("Todos") + combined
    }

    val activeCount = remember(state.products) {
        state.products.count { it.isActive && (!it.trackStock || (it.stock ?: 0.0) > 0.0) }
    }
    val inactiveOrOutCount = remember(state.products, activeCount) {
        (state.products.size - activeCount).coerceAtLeast(0)
    }

    val filteredProducts = remember(
        state.products,
        state.categories,
        searchQuery,
        selectedCategory,
        selectedStatus
    ) {
        val query = searchQuery.trim()
        val matchedCategoryIds = if (selectedCategory.equals("Todos", ignoreCase = true)) {
            emptySet()
        } else {
            state.categories
                .filter { it.name.trim().equals(selectedCategory, ignoreCase = true) }
                .map { it.id }
                .toSet()
        }

        state.products.filter { product ->
            val isOut = product.trackStock && (product.stock ?: 0.0) <= 0.0
            val statusMatch = when (selectedStatus) {
                ProductStatusFilter.ALL -> true
                ProductStatusFilter.ACTIVE -> product.isActive && !isOut
                ProductStatusFilter.OUT_OR_INACTIVE -> !product.isActive || isOut
            }
            val categoryMatch = selectedCategory.equals("Todos", ignoreCase = true) ||
                product.categoryName.trim().equals(selectedCategory, ignoreCase = true) ||
                product.categoryId in matchedCategoryIds
            val searchMatch = query.isBlank() ||
                product.title.contains(query, ignoreCase = true) ||
                product.categoryName.contains(query, ignoreCase = true)

            statusMatch && categoryMatch && searchMatch
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Header + "+ Nuevo Producto"
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Carta y Productos",
                    style = MaterialTheme.typography.titleLarge,
                    color = KomiColors.OnSurface
                )
                Text(
                    text = "${state.products.size} productos • $activeCount activos",
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.OnSurfaceVariant
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Button(
                onClick = { showCreateDialog = true },
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Primary,
                    contentColor = KomiColors.OnPrimary
                ),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Add,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Nuevo Producto",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        // Search bar
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Buscar por nombre o categoría...") },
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
            colors = ownerProductFieldColors(),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
        )

        // Category FilterChips
        LazyRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(end = 8.dp)
        ) {
            items(categoryOptions, key = { it.lowercase(Locale.US) }) { category ->
                val selected = selectedCategory.equals(category, ignoreCase = true)
                FilterChip(
                    selected = selected,
                    onClick = { selectedCategory = category },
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

        // Status FilterChips
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val statusCounts = mapOf(
                ProductStatusFilter.ALL to state.products.size,
                ProductStatusFilter.ACTIVE to activeCount,
                ProductStatusFilter.OUT_OR_INACTIVE to inactiveOrOutCount
            )
            ProductStatusFilter.entries.forEach { filter ->
                val selected = selectedStatus == filter
                val count = statusCounts[filter] ?: 0
                val accent = when (filter) {
                    ProductStatusFilter.ALL -> KomiColors.Cyan
                    ProductStatusFilter.ACTIVE -> KomiColors.Secondary
                    ProductStatusFilter.OUT_OR_INACTIVE -> KomiColors.Error
                }
                FilterChip(
                    selected = selected,
                    onClick = { selectedStatus = filter },
                    label = { Text("${filter.label} ($count)") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = accent.copy(alpha = 0.2f),
                        selectedLabelColor = accent,
                        containerColor = KomiColors.Surface,
                        labelColor = KomiColors.OnSurfaceVariant
                    )
                )
            }
        }

        // Products list
        if (filteredProducts.isEmpty()) {
            KomiEmptyState(
                icon = Icons.Filled.RestaurantMenu,
                title = "Sin productos para mostrar",
                subtitle = if (state.products.isEmpty()) {
                    "Agrega tu primer plato o bebida con el botón + Nuevo Producto."
                } else {
                    "No hay productos que coincidan con la búsqueda o filtros activos."
                },
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 16.dp)
            ) {
                items(filteredProducts, key = { it.id }) { product ->
                    OwnerProductCard(
                        product = product,
                        onToggleActive = { viewModel.toggleProductAvailability(product) },
                        onEditClick = { editingProduct = product }
                    )
                }
            }
        }
    }

    if (showCreateDialog) {
        CreateProductDialog(
            categories = state.categories,
            onDismiss = { showCreateDialog = false },
            onConfirm = { title, price, categoryId, trackStock, initialStock, description ->
                viewModel.createProduct(
                    title = title,
                    price = price,
                    categoryId = categoryId,
                    trackStock = trackStock,
                    initialStock = initialStock,
                    description = description
                )
                showCreateDialog = false
            }
        )
    }

    editingProduct?.let { target ->
        EditProductDetailsDialog(
            product = target,
            onDismiss = { editingProduct = null },
            onConfirm = { newPrice, newStock, trackStock ->
                viewModel.updateProductDetails(
                    product = target,
                    newPrice = newPrice,
                    newStock = newStock,
                    trackStock = trackStock
                )
                editingProduct = null
            }
        )
    }
}

@Composable
private fun OwnerProductCard(
    product: ProductItem,
    onToggleActive: () -> Unit,
    onEditClick: () -> Unit
) {
    val stockQty = product.stock ?: 0.0
    val isOut = product.trackStock && stockQty <= 0.0
    val isLow = product.trackStock && stockQty > 0.0 && stockQty <= 5.0

    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (product.isActive) KomiColors.Surface else KomiColors.Surface.copy(alpha = 0.72f)
        ),
        border = BorderStroke(
            width = 1.dp,
            color = when {
                isOut -> KomiColors.Error.copy(alpha = 0.55f)
                isLow -> KomiColors.Primary.copy(alpha = 0.55f)
                else -> KomiColors.Outline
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
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = product.title,
                        style = MaterialTheme.typography.titleMedium,
                        color = if (product.isActive) KomiColors.OnSurface else KomiColors.OnSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )

                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        StatusPill(
                            text = product.categoryName.ifBlank { "General" },
                            color = KomiColors.Cyan
                        )

                        if (product.trackStock) {
                            val stockColor = when {
                                stockQty <= 0.0 -> KomiColors.Error
                                stockQty <= 5.0 -> KomiColors.Primary
                                else -> KomiColors.Secondary
                            }
                            val stockLabel = when {
                                stockQty <= 0.0 -> "Agotado (0)"
                                stockQty <= 5.0 -> "Stock bajo: ${formatProductStock(stockQty)}"
                                else -> "Stock: ${formatProductStock(stockQty)}"
                            }
                            StatusPill(text = stockLabel, color = stockColor)
                        }

                        if (!product.isActive) {
                            StatusPill(text = "Inactivo", color = KomiColors.OnSurfaceVariant)
                        }
                    }
                }

                Spacer(modifier = Modifier.width(8.dp))

                Switch(
                    checked = product.isActive,
                    onCheckedChange = { onToggleActive() },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = KomiColors.OnSecondary,
                        checkedTrackColor = KomiColors.Secondary,
                        uncheckedThumbColor = KomiColors.OnSurfaceVariant,
                        uncheckedTrackColor = KomiColors.SurfaceVariant,
                        uncheckedBorderColor = KomiColors.Outline
                    )
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = formatSoles(product.price),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = KomiColors.Primary
                )

                OutlinedButton(
                    onClick = onEditClick,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, KomiColors.Outline),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Edit,
                        contentDescription = null,
                        tint = KomiColors.OnSurface,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Editar",
                        style = MaterialTheme.typography.labelMedium,
                        color = KomiColors.OnSurface
                    )
                }
            }
        }
    }
}

@Composable
private fun CreateProductDialog(
    categories: List<AdminCategoryItem>,
    onDismiss: () -> Unit,
    onConfirm: (
        title: String,
        price: Double,
        categoryId: String?,
        trackStock: Boolean,
        initialStock: Double?,
        description: String
    ) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var priceText by remember { mutableStateOf("") }
    var selectedCategory by remember(categories) { mutableStateOf(categories.firstOrNull()) }
    var categoryMenuExpanded by remember { mutableStateOf(false) }
    var trackStock by remember { mutableStateOf(false) }
    var stockText by remember { mutableStateOf("20") }
    var description by remember { mutableStateOf("") }

    val parsedPrice = priceText.replace(',', '.').trim().toDoubleOrNull()
    val parsedStock = stockText.replace(',', '.').trim().toDoubleOrNull()
    val isValid = title.trim().isNotEmpty() &&
        parsedPrice != null && parsedPrice > 0.0 &&
        (!trackStock || (parsedStock != null && parsedStock >= 0.0))

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KomiColors.Surface,
        title = {
            Text(
                text = "Nuevo Producto",
                color = KomiColors.OnSurface
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Nombre del producto") },
                    placeholder = { Text("Ej. Lomo Saltado") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                    colors = ownerProductFieldColors(),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = priceText,
                    onValueChange = { priceText = it },
                    label = { Text("Precio (S/)") },
                    placeholder = { Text("0.00") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = ownerProductFieldColors(),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                // Category selector from state.categories
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = "Categoría",
                        style = MaterialTheme.typography.labelMedium,
                        color = KomiColors.OnSurfaceVariant
                    )
                    Box(modifier = Modifier.fillMaxWidth()) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = KomiColors.SurfaceVariant,
                            border = BorderStroke(1.dp, KomiColors.Outline),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable(enabled = categories.isNotEmpty()) {
                                    categoryMenuExpanded = true
                                }
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = selectedCategory?.name ?: if (categories.isEmpty()) {
                                        "General (sin categorías)"
                                    } else {
                                        "Sin categoría"
                                    },
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = KomiColors.OnSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                Icon(
                                    imageVector = Icons.Filled.ArrowDropDown,
                                    contentDescription = "Seleccionar categoría",
                                    tint = KomiColors.OnSurfaceVariant
                                )
                            }
                        }

                        DropdownMenu(
                            expanded = categoryMenuExpanded,
                            onDismissRequest = { categoryMenuExpanded = false },
                            modifier = Modifier.background(KomiColors.SurfaceVariant)
                        ) {
                            DropdownMenuItem(
                                text = { Text("Sin categoría") },
                                trailingIcon = if (selectedCategory == null) {
                                    { Icon(Icons.Filled.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                                } else null,
                                colors = MenuDefaults.itemColors(
                                    textColor = KomiColors.OnSurface,
                                    trailingIconColor = KomiColors.Primary
                                ),
                                onClick = {
                                    selectedCategory = null
                                    categoryMenuExpanded = false
                                }
                            )
                            categories.forEach { cat ->
                                val isChosen = selectedCategory?.id == cat.id
                                DropdownMenuItem(
                                    text = { Text(cat.name) },
                                    trailingIcon = if (isChosen) {
                                        { Icon(Icons.Filled.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                                    } else null,
                                    colors = MenuDefaults.itemColors(
                                        textColor = KomiColors.OnSurface,
                                        trailingIconColor = KomiColors.Primary
                                    ),
                                    onClick = {
                                        selectedCategory = cat
                                        categoryMenuExpanded = false
                                    }
                                )
                            }
                        }
                    }
                }

                // Track stock switch
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = KomiColors.SurfaceVariant,
                    border = BorderStroke(1.dp, KomiColors.Outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Controlar stock",
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = KomiColors.OnSurface
                            )
                            Text(
                                text = "Descuenta unidades y genera alertas",
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Switch(
                            checked = trackStock,
                            onCheckedChange = { trackStock = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = KomiColors.OnPrimary,
                                checkedTrackColor = KomiColors.Primary,
                                uncheckedThumbColor = KomiColors.OnSurfaceVariant,
                                uncheckedTrackColor = KomiColors.Surface,
                                uncheckedBorderColor = KomiColors.Outline
                            )
                        )
                    }
                }

                AnimatedVisibility(visible = trackStock) {
                    OutlinedTextField(
                        value = stockText,
                        onValueChange = { stockText = it },
                        label = { Text("Stock inicial") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        colors = ownerProductFieldColors(),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = { Text("Descripción (opcional)") },
                    maxLines = 2,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                    colors = ownerProductFieldColors(),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val safePrice = parsedPrice ?: return@Button
                    val safeStock = if (trackStock) (parsedStock ?: 0.0).coerceAtLeast(0.0) else null
                    onConfirm(
                        title.trim(),
                        safePrice,
                        selectedCategory?.id,
                        trackStock,
                        safeStock,
                        description.trim()
                    )
                },
                enabled = isValid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Primary,
                    contentColor = KomiColors.OnPrimary
                )
            ) {
                Text("Crear Producto", fontWeight = FontWeight.Bold)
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
private fun EditProductDetailsDialog(
    product: ProductItem,
    onDismiss: () -> Unit,
    onConfirm: (newPrice: Double, newStock: Double?, trackStock: Boolean) -> Unit
) {
    var priceText by remember(product.id) {
        mutableStateOf(String.format(Locale.US, "%.2f", product.price))
    }
    var trackStock by remember(product.id) { mutableStateOf(product.trackStock) }
    var stockText by remember(product.id) {
        mutableStateOf(formatProductStock(product.stock ?: 0.0))
    }

    val parsedPrice = priceText.replace(',', '.').trim().toDoubleOrNull()
    val parsedStock = stockText.replace(',', '.').trim().toDoubleOrNull()
    val isValid = parsedPrice != null && parsedPrice > 0.0 &&
        (!trackStock || (parsedStock != null && parsedStock >= 0.0))

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KomiColors.Surface,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = "Editar Precio y Stock",
                    color = KomiColors.OnSurface
                )
                Text(
                    text = product.title,
                    style = MaterialTheme.typography.bodySmall,
                    color = KomiColors.Primary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = priceText,
                    onValueChange = { priceText = it },
                    label = { Text("Precio (S/)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = ownerProductFieldColors(),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = KomiColors.SurfaceVariant,
                    border = BorderStroke(1.dp, KomiColors.Outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Controlar stock",
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = KomiColors.OnSurface
                            )
                            Text(
                                text = "Habilitar conteo de inventario",
                                style = MaterialTheme.typography.bodySmall,
                                color = KomiColors.OnSurfaceVariant
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Switch(
                            checked = trackStock,
                            onCheckedChange = { trackStock = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = KomiColors.OnPrimary,
                                checkedTrackColor = KomiColors.Primary,
                                uncheckedThumbColor = KomiColors.OnSurfaceVariant,
                                uncheckedTrackColor = KomiColors.Surface,
                                uncheckedBorderColor = KomiColors.Outline
                            )
                        )
                    }
                }

                AnimatedVisibility(visible = trackStock) {
                    OutlinedTextField(
                        value = stockText,
                        onValueChange = { stockText = it },
                        label = { Text("Stock actual") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        colors = ownerProductFieldColors(),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val safePrice = parsedPrice ?: return@Button
                    val safeStock = if (trackStock) (parsedStock ?: 0.0).coerceAtLeast(0.0) else null
                    onConfirm(safePrice, safeStock, trackStock)
                },
                enabled = isValid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = KomiColors.Primary,
                    contentColor = KomiColors.OnPrimary
                )
            ) {
                Text("Guardar Cambios", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = KomiColors.OnSurfaceVariant)
            }
        }
    )
}

private fun formatProductStock(stock: Double): String {
    return if (stock % 1.0 == 0.0) {
        stock.toInt().toString()
    } else {
        String.format(Locale.US, "%.1f", stock)
    }
}

@Composable
private fun ownerProductFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = KomiColors.Primary,
    unfocusedBorderColor = KomiColors.Outline,
    focusedLabelColor = KomiColors.Primary,
    unfocusedLabelColor = KomiColors.OnSurfaceVariant,
    cursorColor = KomiColors.Primary,
    focusedContainerColor = KomiColors.SurfaceVariant,
    unfocusedContainerColor = KomiColors.SurfaceVariant,
    focusedTextColor = KomiColors.OnSurface,
    unfocusedTextColor = KomiColors.OnSurface
)
