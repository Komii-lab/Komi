import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi, Category, Product, OrderItem } from '../../services/api';
import { OrderSummaryModal } from './OrderSummaryModal';
import { CheckoutModal } from '../checkout/CheckoutModal';
import { MinimalHeader } from '../../components/MinimalHeader';
import { triggerStaffAlert } from '../../utils/sound';

export const POSScreen = ({ route, navigation }: any) => {
  const { user } = useAuth();
  const initialTableNumber = route?.params?.tableNumber;
  const initialOrderType = route?.params?.orderType || (initialTableNumber ? 'mesa' : 'llevar');
  const existingOrderId = route?.params?.existingOrderId;

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // Comanda existente en curso (si se abre desde una mesa ocupada)
  const [existingOrder, setExistingOrder] = useState<any | null>(null);

  // Estado del Carrito / Comanda
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [orderType, setOrderType] = useState<'mesa' | 'llevar'>(initialOrderType);
  const [tableNumber, setTableNumber] = useState<string>(initialTableNumber || '');
  const [customerName, setCustomerName] = useState<string>('');

  // Modales
  const [summaryVisible, setSummaryVisible] = useState<boolean>(false);
  const [checkoutVisible, setCheckoutVisible] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Modal de Crear Producto (Dueño / Admin)
  const [createProductModalVisible, setCreateProductModalVisible] = useState<boolean>(false);
  const [newProdTitle, setNewProdTitle] = useState<string>('');
  const [newProdPrice, setNewProdPrice] = useState<string>('');
  const [newProdCategory, setNewProdCategory] = useState<string>('');
  const [newProdStock, setNewProdStock] = useState<string>('');
  const [newProdTrackStock, setNewProdTrackStock] = useState<boolean>(false);
  const [creatingProduct, setCreatingProduct] = useState<boolean>(false);

  const role = (user?.role || '') as string;
  const isOwnerOrAdmin =
    role === 'owner' ||
    role === 'admin' ||
    role === 'superadmin' ||
    role === 'dueño' ||
    role === 'dueno';

  const restaurantId = user?.restaurantId || '';

  const loadCatalog = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const [cats, prods] = await Promise.all([
        RestaurantApi.getCategories(restaurantId),
        RestaurantApi.getProducts(restaurantId),
      ]);
      setCategories(cats);
      setProducts(prods);
    } catch (e) {
      console.warn('Error loading catalog:', e);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // Si se ingresó con existingOrderId, cargar datos de la mesa/comanda activa
  useEffect(() => {
    if (!existingOrderId) return;
    RestaurantApi.getOrder(existingOrderId)
      .then((ord) => {
        if (ord) {
          setExistingOrder(ord);
          if (ord.customer_name) setCustomerName(ord.customer_name);
          if (ord.order_type) setOrderType(ord.order_type);
          if (ord.table_number) setTableNumber(String(ord.table_number));
        }
      })
      .catch((err) => console.warn('Error loading existing order in POS:', err));
  }, [existingOrderId]);

  // Manejo de Cantidades en el Carrito
  const handleAddToCart = (product: Product) => {
    if (product.track_stock && product.stock !== null && product.stock !== undefined && product.stock <= 0) {
      Alert.alert('Sin Stock', `"${product.title}" no tiene unidades disponibles.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === product.id);
      if (existing) {
        if (
          product.track_stock &&
          product.stock !== null &&
          product.stock !== undefined &&
          existing.quantity >= product.stock
        ) {
          Alert.alert('Límite de Stock', `Máximo ${product.stock} unidades disponibles.`);
          return prev;
        }
        return prev.map((item) =>
          item.product_id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          product_id: product.id,
          title: product.title,
          price: product.price,
          quantity: 1,
          takeaway: orderType === 'llevar',
        },
      ];
    });
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCart((prev) => {
      return prev
        .map((item) => {
          if (item.product_id === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as OrderItem[];
    });
  };

  const handleUpdateNotes = (productId: string, notes: string) => {
    setCart((prev) =>
      prev.map((item) => (item.product_id === productId ? { ...item, notes } : item))
    );
  };

  // Cálculos de Totales
  const subtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  }, [cart]);

  const takeawayCharge = useMemo(() => {
    if (orderType !== 'llevar') return 0;
    return cart.reduce((acc, item) => acc + item.quantity * 0.5, 0);
  }, [orderType, cart]);

  const total = useMemo(() => subtotal + takeawayCharge, [subtotal, takeawayCharge]);

  const totalItemsCount = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.quantity, 0);
  }, [cart]);

  const existingTotal = useMemo(() => Number(existingOrder?.total) || 0, [existingOrder]);
  const grandTotal = useMemo(() => existingTotal + total, [existingTotal, total]);

  // Deduplicación estricta de Categorías para evitar chips repetidos
  const displayCategories = useMemo(() => {
    const list: Category[] = [{ id: 'all', name: 'Todos', sort_order: 0 }];
    const seenNames = new Set<string>(['all', 'todos', 'todas']);
    const seenIds = new Set<string>(['all', 'todos']);
    categories.forEach((cat) => {
      const normName = (cat.name || '').trim().toLowerCase();
      const normId = (cat.id || '').trim().toLowerCase();
      if (normName && !seenNames.has(normName) && !seenIds.has(normId)) {
        seenNames.add(normName);
        seenIds.add(normId);
        list.push({
          id: cat.id,
          name: cat.name.trim(),
          sort_order: cat.sort_order ?? list.length,
        });
      }
    });
    return list;
  }, [categories]);

  const handleCreateProduct = async () => {
    if (!newProdTitle.trim()) {
      Alert.alert('Datos Incompletos', 'Por favor ingresa el nombre del producto.');
      return;
    }
    const priceNum = parseFloat(newProdPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      Alert.alert('Precio Inválido', 'Ingresa un precio mayor a 0 (ej: 18.50).');
      return;
    }

    setCreatingProduct(true);
    try {
      await RestaurantApi.createProduct({
        title: newProdTitle.trim(),
        price: priceNum,
        category: newProdCategory.trim() || undefined,
        stock: newProdTrackStock ? (parseInt(newProdStock, 10) || 0) : null,
        track_stock: newProdTrackStock,
      });
      Alert.alert('¡Éxito!', `El producto "${newProdTitle.trim()}" ha sido añadido a la carta.`);
      setNewProdTitle('');
      setNewProdPrice('');
      setNewProdStock('');
      setNewProdTrackStock(false);
      setCreateProductModalVisible(false);
      await loadCatalog();
    } catch (e: any) {
      Alert.alert('Error al crear producto', e.message || 'No se pudo guardar el producto');
    } finally {
      setCreatingProduct(false);
    }
  };

  // Filtrado de Productos
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCategory =
        selectedCategory === 'all' ||
        p.category_id === selectedCategory ||
        p.category_name === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        p.title.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // Enviar Comanda a Cocina (nueva orden o agregando a orden existente)
  const handleSendToKitchen = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      if (existingOrderId && existingOrder) {
        // Combinar platos ya enviados con los nuevos platos agregados
        const combinedItems = [...(existingOrder.items || []), ...cart];
        const combinedSub = (Number(existingOrder.subtotal) || 0) + subtotal;
        const combinedTot = (Number(existingOrder.total) || 0) + total;

        await RestaurantApi.processSale({
          order_id: existingOrderId,
          restaurant_id: restaurantId,
          waiter_id: user?.id || user?.uid,
          waiter_name: user?.name || 'Mozo',
          table_number: orderType === 'mesa' ? tableNumber : undefined,
          order_type: orderType,
          items: combinedItems,
          subtotal: combinedSub,
          takeaway_charge: takeawayCharge,
          total: combinedTot,
          customer_name: customerName || existingOrder.customer_name,
          status: 'pending',
          payment_status: 'pending',
        });

        triggerStaffAlert(
          '¡Comanda Actualizada!',
          `Nuevos platos enviados a cocina para Mesa #${tableNumber || 'Llevar'}`,
          'new_order',
          String(tableNumber || '')
        );

        Alert.alert('¡Platos Agregados!', 'Los nuevos platos fueron enviados a cocina con éxito.');
      } else {
        await RestaurantApi.processSale({
          restaurant_id: restaurantId,
          waiter_id: user?.id || user?.uid,
          waiter_name: user?.name || 'Mozo',
          table_number: orderType === 'mesa' ? tableNumber : undefined,
          order_type: orderType,
          items: cart,
          subtotal,
          takeaway_charge: takeawayCharge,
          total,
          customer_name: customerName,
          status: 'pending',
          payment_status: 'pending',
          deduct_stock: false,
        });

        triggerStaffAlert(
          '¡Comanda Enviada!',
          `Nueva comanda enviada a cocina para Mesa #${tableNumber || 'Llevar'}`,
          'new_order',
          String(tableNumber || '')
        );

        Alert.alert('¡Comanda Enviada!', 'La orden ha sido enviada a cocina inmediatamente.');
      }

      setCart([]);
      setSummaryVisible(false);
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo enviar la orden.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenCheckout = () => {
    setSummaryVisible(false);
    setCheckoutVisible(true);
  };

  const handleCheckoutSuccess = () => {
    setCart([]);
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  return (
    <View style={styles.container}>
      {/* Header ultra minimalista */}
      <MinimalHeader
        statusText={orderType === 'mesa' ? `Mesa #${tableNumber || '-'}` : 'Para Llevar'}
        statusColor="#f59e0b"
        centerTitle="Punto de Venta"
        rightBadge={cart.length > 0 ? `${totalItemsCount} ítems` : undefined}
        rightIcon={navigation.canGoBack() ? 'arrow-back' : undefined}
        onRightPress={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />

      {/* Banner Informativo si se está agregando platos a una mesa con comanda activa */}
      {existingOrder && (
        <View style={styles.existingOrderBanner}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="time" size={14} color="#f59e0b" style={{ marginRight: 5 }} />
              <Text style={styles.existingBannerTitle}>
                Comanda Activa • Mesa #{tableNumber}
              </Text>
            </View>
            <Text style={styles.existingBannerSub}>
              Cuenta acumulada: S/ {existingTotal.toFixed(2)} ({existingOrder.items?.length || 0} platos enviados)
            </Text>
          </View>
          <TouchableOpacity
            style={styles.payExistingBannerBtn}
            onPress={() => setCheckoutVisible(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="cash" size={15} color="#09090b" style={{ marginRight: 4 }} />
            <Text style={styles.payExistingBannerText}>Cobrar</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Buscador Instantáneo Compacto */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color="#71717a" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar plato, bebida o trago..."
            placeholderTextColor="#71717a"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {Boolean(searchQuery) && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#71717a" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Chips de Categorías Desplazables Horizontalmente */}
      <View style={styles.categoriesWrapper}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={displayCategories}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            isOwnerOrAdmin ? (
              <TouchableOpacity
                style={styles.newProductChip}
                onPress={() => setCreateProductModalVisible(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={14} color="#10b981" style={{ marginRight: 2 }} />
                <Text style={styles.newProductChipText}>+ Crear</Text>
              </TouchableOpacity>
            ) : undefined
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.categoryChip,
                selectedCategory === item.id && styles.categoryChipActive,
              ]}
              onPress={() => setSelectedCategory(item.id)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.categoryChipText,
                  selectedCategory === item.id && styles.categoryTextActive,
                ]}
              >
                {item.name}
              </Text>
            </TouchableOpacity>
          )}
          contentContainerStyle={{ paddingHorizontal: 12 }}
        />
      </View>

      {/* Catálogo de Productos Táctil Grande */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          numColumns={2}
          key={'grid_prods_2_cols'}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={[styles.productsGrid, cart.length > 0 && { paddingBottom: 110 }]}
          renderItem={({ item }) => {
            const cartItem = cart.find((c) => c.product_id === item.id);
            const inCartCount = cartItem?.quantity || 0;
            const hasStock =
              !item.track_stock || item.stock === null || item.stock === undefined || item.stock > 0;

            return (
              <View style={[styles.productCard, !hasStock && styles.productCardOut]}>
                <TouchableOpacity
                  style={styles.productCardTouch}
                  onPress={() => handleAddToCart(item)}
                  activeOpacity={0.7}
                  disabled={!hasStock}
                >
                  <Text style={styles.productTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.productPrice}>S/ {item.price.toFixed(2)}</Text>
                    {item.track_stock && item.stock !== null && item.stock !== undefined && (
                      <Text style={[styles.productStock, item.stock <= 3 && styles.stockWarning]}>
                        Stock: {item.stock}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>

                {/* Control Táctil de Cantidad Rápido */}
                {inCartCount > 0 ? (
                  <View style={styles.qtyRowInline}>
                    <TouchableOpacity
                      style={styles.btnSmall}
                      onPress={() => handleUpdateQuantity(item.id, -1)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="remove" size={13} color="#fafafa" />
                    </TouchableOpacity>
                    <Text style={styles.qtyBadgeText}>{inCartCount}</Text>
                    <TouchableOpacity
                      style={styles.btnSmall}
                      onPress={() => handleAddToCart(item)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="add" size={13} color="#fafafa" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={() => handleAddToCart(item)}
                    activeOpacity={0.7}
                    disabled={!hasStock}
                  >
                    <Ionicons name="add" size={16} color="#09090b" />
                  </TouchableOpacity>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyProducts}>
              <Text style={styles.emptyProductsText}>No hay productos en esta categoría</Text>
            </View>
          }
        />
      )}

      {/* Barra Flotante Inferior Dinámica */}
      {cart.length > 0 ? (
        <View style={styles.bottomFloatingBar}>
          <TouchableOpacity
            style={styles.floatingCartSummary}
            onPress={() => setSummaryVisible(true)}
            activeOpacity={0.8}
          >
            <View style={styles.floatingBadge}>
              <Text style={styles.floatingBadgeText}>{totalItemsCount}</Text>
            </View>
            <View>
              <Text style={styles.floatingLabel}>
                {existingOrder ? `+ Nuevos (${totalItemsCount})` : 'Comanda'}
              </Text>
              <Text style={styles.floatingAmount}>
                S/ {grandTotal.toFixed(2)}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sendKitchenFastBtn}
            onPress={handleSendToKitchen}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#09090b" size="small" />
            ) : (
              <>
                <Ionicons name="flame" size={18} color="#09090b" style={{ marginRight: 6 }} />
                <Text style={styles.sendKitchenFastText}>
                  {existingOrder ? 'Enviar Nuevos' : 'Enviar a Cocina'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : existingOrder ? (
        <View style={styles.bottomFloatingBar}>
          <View style={{ flex: 1, paddingLeft: 6 }}>
            <Text style={styles.floatingLabel}>Cuenta de Mesa #{tableNumber}</Text>
            <Text style={styles.floatingAmount}>S/ {existingTotal.toFixed(2)}</Text>
          </View>
          <TouchableOpacity
            style={styles.sendKitchenFastBtn}
            onPress={() => setCheckoutVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="cash" size={18} color="#09090b" style={{ marginRight: 6 }} />
            <Text style={styles.sendKitchenFastText}>Cobrar S/ {existingTotal.toFixed(2)}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Bottom Sheet de Resumen de Comanda */}
      <OrderSummaryModal
        visible={summaryVisible}
        onClose={() => setSummaryVisible(false)}
        items={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onUpdateNotes={handleUpdateNotes}
        orderType={orderType}
        onChangeOrderType={setOrderType}
        tableNumber={tableNumber}
        customerName={customerName}
        onChangeCustomerName={setCustomerName}
        subtotal={subtotal}
        takeawayCharge={takeawayCharge}
        total={existingOrder ? grandTotal : total}
        onSendToKitchen={handleSendToKitchen}
        onOpenCheckout={handleOpenCheckout}
        submitting={submitting}
      />

      {/* Bottom Sheet de Cobro */}
      <CheckoutModal
        visible={checkoutVisible}
        onClose={() => setCheckoutVisible(false)}
        total={existingOrder ? grandTotal : total}
        subtotal={existingOrder ? (Number(existingOrder.subtotal) || 0) + subtotal : subtotal}
        takeawayCharge={takeawayCharge}
        orderPayload={{
          order_id: existingOrderId || undefined,
          restaurant_id: restaurantId,
          waiter_id: user?.id || user?.uid,
          waiter_name: user?.name || 'Mozo',
          table_number: orderType === 'mesa' ? tableNumber : undefined,
          order_type: orderType,
          items: existingOrder ? [...(existingOrder.items || []), ...cart] : cart,
          subtotal: existingOrder ? (Number(existingOrder.subtotal) || 0) + subtotal : subtotal,
          takeaway_charge: takeawayCharge,
          total: existingOrder ? grandTotal : total,
          customer_name: customerName || existingOrder?.customer_name,
        }}
        onSuccess={handleCheckoutSuccess}
      />

      {/* Modal de Crear Producto Rápido (Dueño / Administrador) */}
      <Modal
        visible={createProductModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateProductModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.createProdBox}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="fast-food-outline" size={20} color="#f59e0b" style={{ marginRight: 8 }} />
                <Text style={styles.createProdTitle}>Nuevo Plato / Producto</Text>
              </View>
              <TouchableOpacity onPress={() => setCreateProductModalVisible(false)}>
                <Ionicons name="close-circle" size={24} color="#71717a" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Nombre del Producto *</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Ej: Lomo Saltado Criollo"
              placeholderTextColor="#71717a"
              value={newProdTitle}
              onChangeText={setNewProdTitle}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Precio (S/) *</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="25.00"
                  placeholderTextColor="#71717a"
                  keyboardType="numeric"
                  value={newProdPrice}
                  onChangeText={setNewProdPrice}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Categoría</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Ej: Criollos, Bebidas"
                  placeholderTextColor="#71717a"
                  value={newProdCategory}
                  onChangeText={setNewProdCategory}
                />
              </View>
            </View>

            <View style={styles.switchRow}>
              <View>
                <Text style={styles.switchLabel}>Controlar Stock</Text>
                <Text style={styles.switchSub}>Agotar automáticamente tras ventas</Text>
              </View>
              <Switch
                value={newProdTrackStock}
                onValueChange={setNewProdTrackStock}
                thumbColor={newProdTrackStock ? '#f59e0b' : '#71717a'}
                trackColor={{ false: '#27272a', true: 'rgba(245, 158, 11, 0.4)' }}
              />
            </View>

            {newProdTrackStock && (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.inputLabel}>Stock Inicial</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Ej: 20"
                  placeholderTextColor="#71717a"
                  keyboardType="numeric"
                  value={newProdStock}
                  onChangeText={setNewProdStock}
                />
              </View>
            )}

            <View style={styles.modalButtonsRow}>
              <TouchableOpacity
                style={styles.btnCancel}
                onPress={() => setCreateProductModalVisible(false)}
                disabled={creatingProduct}
              >
                <Text style={styles.btnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnSaveProd}
                onPress={handleCreateProduct}
                disabled={creatingProduct}
              >
                {creatingProduct ? (
                  <ActivityIndicator size="small" color="#09090b" />
                ) : (
                  <Text style={styles.btnSaveProdText}>Guardar Producto</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  searchWrapper: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#09090b',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  searchInput: {
    flex: 1,
    color: '#fafafa',
    fontSize: 13,
    padding: 0,
  },
  categoriesWrapper: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: '#18181b',
    backgroundColor: '#09090b',
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#18181b',
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  newProductChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  newProductChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#10b981',
  },
  categoryChipActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  categoryTextActive: {
    color: '#09090b',
  },
  productsGrid: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 90,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  productCard: {
    width: '48.5%',
    backgroundColor: '#121215',
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#222228',
    minHeight: 64,
    justifyContent: 'space-between',
    position: 'relative',
  },
  productCardTouch: {
    flex: 1,
    paddingRight: 28,
    justifyContent: 'space-between',
  },
  productCardOut: {
    opacity: 0.35,
  },
  productTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#fafafa',
    lineHeight: 14,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
  },
  productPrice: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#10b981',
    marginRight: 4,
  },
  productStock: {
    fontSize: 9.5,
    color: '#71717a',
    fontWeight: '600',
  },
  stockWarning: {
    color: '#f59e0b',
  },
  addButton: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 25,
    height: 25,
    borderRadius: 12.5,
    backgroundColor: '#f59e0b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyRowInline: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1c1c22',
    borderRadius: 8,
    padding: 2,
    borderWidth: 1,
    borderColor: '#33333d',
  },
  btnSmall: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#27272a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fafafa',
    marginHorizontal: 5,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyProducts: {
    padding: 40,
    alignItems: 'center',
  },
  emptyProductsText: {
    color: '#71717a',
    fontSize: 14,
  },
  bottomFloatingBar: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    backgroundColor: '#18181b',
    borderRadius: 18,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#f59e0b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  },
  floatingCartSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingLeft: 4,
  },
  floatingBadge: {
    backgroundColor: '#f59e0b',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  floatingBadgeText: {
    color: '#09090b',
    fontSize: 13,
    fontWeight: '900',
  },
  floatingLabel: {
    fontSize: 10,
    color: '#a1a1aa',
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  floatingAmount: {
    fontSize: 17,
    fontWeight: '900',
    color: '#fafafa',
  },
  sendKitchenFastBtn: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sendKitchenFastText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  createProdBox: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#18181b',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  createProdTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#fafafa',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  modalInput: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#fafafa',
    fontSize: 13,
    marginBottom: 12,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 8,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fafafa',
  },
  switchSub: {
    fontSize: 11,
    color: '#71717a',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 10,
  },
  btnCancel: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#27272a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnCancelText: {
    color: '#e4e4e7',
    fontWeight: '700',
    fontSize: 13,
  },
  btnSaveProd: {
    flex: 2,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#10b981',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnSaveProdText: {
    color: '#09090b',
    fontWeight: '900',
    fontSize: 13,
  },
  existingOrderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1c170d',
    borderBottomWidth: 1,
    borderBottomColor: '#f59e0b',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  existingBannerTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#f59e0b',
  },
  existingBannerSub: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  payExistingBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  payExistingBannerText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#09090b',
  },
});
