import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi, Product, Category } from '../../services/api';
import { MinimalHeader } from '../../components/MinimalHeader';

export const OwnerProductsScreen = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'active' | 'out'>('all');

  // Modal para Crear Producto
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newStock, setNewStock] = useState('');
  const [newTrackStock, setNewTrackStock] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // Modal para Editar Precio y Stock
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editTrackStock, setEditTrackStock] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const restaurantId = user?.restaurantId || '';

  const loadCatalog = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const res = await RestaurantApi.getAdminCatalog(restaurantId);
      setProducts(res.products || []);
      setCategories(res.categories || []);
    } catch (e) {
      console.warn('Error loading admin catalog:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const onRefresh = () => {
    setRefreshing(true);
    loadCatalog();
  };

  const handleToggleActive = async (item: Product) => {
    const nextState = !item.is_active;
    // Actualización optimista
    setProducts((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, is_active: nextState } : p))
    );
    try {
      await RestaurantApi.toggleProductAvailability(item.id, nextState);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'No se pudo actualizar la disponibilidad');
      loadCatalog();
    }
  };

  const handleOpenEdit = (item: Product) => {
    setEditProduct(item);
    setEditPrice(String(item.price || ''));
    setEditStock(item.stock !== null && item.stock !== undefined ? String(item.stock) : '');
    setEditTrackStock(Boolean(item.track_stock));
  };

  const handleSaveEdit = async () => {
    if (!editProduct) return;
    const numPrice = parseFloat(editPrice);
    if (isNaN(numPrice) || numPrice <= 0) {
      Alert.alert('Precio Inválido', 'Ingresa un precio mayor a 0');
      return;
    }

    const numStock = editTrackStock ? (parseInt(editStock, 10) || 0) : null;
    setSubmittingEdit(true);
    try {
      await RestaurantApi.updateProductPriceAndStock(
        editProduct.id,
        numPrice,
        numStock,
        editTrackStock
      );
      setProducts((prev) =>
        prev.map((p) =>
          p.id === editProduct.id
            ? { ...p, price: numPrice, stock: numStock, track_stock: editTrackStock }
            : p
        )
      );
      setEditProduct(null);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo actualizar el producto');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleCreateProduct = async () => {
    if (!newTitle.trim()) {
      Alert.alert('Datos Incompletos', 'Ingresa el nombre del plato o bebida');
      return;
    }
    const numPrice = parseFloat(newPrice);
    if (isNaN(numPrice) || numPrice <= 0) {
      Alert.alert('Precio Inválido', 'Ingresa un precio mayor a 0');
      return;
    }

    setSubmittingCreate(true);
    try {
      await RestaurantApi.createProduct({
        title: newTitle.trim(),
        price: numPrice,
        category: newCategory.trim() || undefined,
        stock: newTrackStock ? (parseInt(newStock, 10) || 0) : null,
        track_stock: newTrackStock,
      });
      setNewTitle('');
      setNewPrice('');
      setNewCategory('');
      setNewStock('');
      setNewTrackStock(false);
      setCreateModalVisible(false);
      loadCatalog();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo registrar el plato');
    } finally {
      setSubmittingCreate(false);
    }
  };

  const categoryChips = useMemo(() => {
    const list = [{ id: 'all', name: 'Todos' }];
    const seen = new Set(['all', 'todos']);
    categories.forEach((c) => {
      const norm = (c.name || '').trim().toLowerCase();
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        list.push({ id: c.name, name: c.name.trim() });
      }
    });
    return list;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = !q || p.title.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === 'all' ||
        p.category_name?.toLowerCase() === selectedCategory.toLowerCase() ||
        p.category_id === selectedCategory;

      const isOut = Boolean(p.track_stock && p.stock !== null && p.stock !== undefined && p.stock <= 0);
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'active' && p.is_active !== false) ||
        (stockFilter === 'out' && isOut);

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, searchQuery, selectedCategory, stockFilter]);

  const renderProduct = ({ item }: { item: Product }) => {
    const isOut = Boolean(item.track_stock && item.stock !== null && item.stock !== undefined && item.stock <= 0);
    const isUnlimited = !item.track_stock || item.stock === null || item.stock === undefined;
    const isActive = item.is_active !== false;

    return (
      <View style={[styles.card, !isActive && styles.cardInactive]}>
        <View style={styles.cardMain}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={[styles.productTitle, !isActive && styles.textInactive]}>
                {item.title}
              </Text>
              <Text style={styles.productCategory}>{item.category_name || 'General'}</Text>
            </View>

            <View style={styles.priceBadge}>
              <Text style={styles.priceText}>S/ {Number(item.price).toFixed(2)}</Text>
            </View>
          </View>

          {/* Badges de Estado y Stock */}
          <View style={styles.badgesRow}>
            {isUnlimited ? (
              <View style={styles.badgeUnlimited}>
                <Ionicons name="infinite-outline" size={12} color="#10b981" style={{ marginRight: 4 }} />
                <Text style={styles.badgeUnlimitedText}>CARTA ILIMITADA</Text>
              </View>
            ) : isOut ? (
              <View style={styles.badgeOut}>
                <Ionicons name="alert-circle" size={12} color="#ef4444" style={{ marginRight: 4 }} />
                <Text style={styles.badgeOutText}>AGOTADO (0 UNID)</Text>
              </View>
            ) : (
              <View style={styles.badgeStock}>
                <Ionicons name="cube-outline" size={12} color="#f59e0b" style={{ marginRight: 4 }} />
                <Text style={styles.badgeStockText}>{item.stock} UNIDADES</Text>
              </View>
            )}

            <View style={[styles.badgeActiveStatus, isActive ? styles.badgeOn : styles.badgeOff]}>
              <Text style={[styles.badgeActiveText, isActive ? styles.badgeOnText : styles.badgeOffText]}>
                {isActive ? 'DISPONIBLE' : 'PAUSADO'}
              </Text>
            </View>
          </View>

          {/* Botonera de Gestión Rápida */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.actionBtnEdit}
              onPress={() => handleOpenEdit(item)}
              activeOpacity={0.8}
            >
              <Ionicons name="create-outline" size={14} color="#f59e0b" style={{ marginRight: 4 }} />
              <Text style={styles.actionBtnEditText}>Editar Precio/Stock</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtnToggle, isActive ? styles.btnPause : styles.btnActivate]}
              onPress={() => handleToggleActive(item)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isActive ? 'pause-outline' : 'play-outline'}
                size={14}
                color={isActive ? '#a1a1aa' : '#10b981'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.actionBtnToggleText, isActive ? styles.btnPauseText : styles.btnActivateText]}>
                {isActive ? 'Pausar' : 'Activar'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={`${products.length} Platos en carta`}
        statusColor="#10b981"
        centerTitle="Carta y Productos"
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {/* Barra de Búsqueda y Botón Nuevo Plato */}
      <View style={styles.topBar}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={16} color="#71717a" style={{ marginRight: 6 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar plato o bebida..."
            placeholderTextColor="#71717a"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {Boolean(searchQuery) && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#a1a1aa" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.newProductBtn}
          onPress={() => setCreateModalVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={18} color="#09090b" />
          <Text style={styles.newProductBtnText}>Nuevo</Text>
        </TouchableOpacity>
      </View>

      {/* Filtro por Categorías */}
      <View style={styles.categoryBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
          {categoryChips.map((c) => (
            <TouchableOpacity
              key={c.id}
              style={[styles.catChip, selectedCategory === c.id && styles.catChipActive]}
              onPress={() => setSelectedCategory(c.id)}
            >
              <Text style={[styles.catChipText, selectedCategory === c.id && styles.catChipTextActive]}>
                {c.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Subfiltros de Estado */}
      <View style={styles.subFilterRow}>
        {(['all', 'active', 'out'] as const).map((sf) => (
          <TouchableOpacity
            key={sf}
            style={[styles.subFilterChip, stockFilter === sf && styles.subFilterChipActive]}
            onPress={() => setStockFilter(sf)}
          >
            <Text style={[styles.subFilterText, stockFilter === sf && styles.subFilterTextActive]}>
              {sf === 'all' ? 'Todos' : sf === 'active' ? 'Disponibles' : 'Agotados'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando catálogo de carta...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderProduct}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#f59e0b"
              colors={['#f59e0b']}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="restaurant-outline" size={54} color="#3f3f46" />
              <Text style={styles.emptyTitle}>Sin productos encontrados</Text>
              <Text style={styles.emptySub}>
                No se encontraron platos o bebidas para el filtro seleccionado.
              </Text>
            </View>
          }
        />
      )}

      {/* Modal Crear Nuevo Producto */}
      <Modal visible={createModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Agregar Plato o Bebida</Text>
              <TouchableOpacity onPress={() => setCreateModalVisible(false)}>
                <Ionicons name="close" size={22} color="#a1a1aa" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }}>
              <Text style={styles.inputLabel}>Nombre del Producto *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ej: Lomo Saltado Criollo"
                placeholderTextColor="#71717a"
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <Text style={styles.inputLabel}>Precio de Venta (S/) *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ej: 32.00"
                placeholderTextColor="#71717a"
                keyboardType="decimal-pad"
                value={newPrice}
                onChangeText={setNewPrice}
              />

              <Text style={styles.inputLabel}>Categoría (Opcional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ej: Platos de Fondo, Bebidas, etc."
                placeholderTextColor="#71717a"
                value={newCategory}
                onChangeText={setNewCategory}
              />

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setNewTrackStock(!newTrackStock)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={newTrackStock ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={newTrackStock ? '#f59e0b' : '#71717a'}
                />
                <Text style={styles.checkboxLabel}>Controlar stock limitado para este producto</Text>
              </TouchableOpacity>

              {newTrackStock && (
                <View style={{ marginTop: 8 }}>
                  <Text style={styles.inputLabel}>Cantidad Inicial en Stock</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Ej: 20"
                    placeholderTextColor="#71717a"
                    keyboardType="number-pad"
                    value={newStock}
                    onChangeText={setNewStock}
                  />
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalSubmitBtn, submittingCreate && styles.btnDisabled]}
              onPress={handleCreateProduct}
              disabled={submittingCreate}
              activeOpacity={0.85}
            >
              {submittingCreate ? (
                <ActivityIndicator color="#09090b" />
              ) : (
                <Text style={styles.modalSubmitText}>Guardar en Carta</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal Editar Precio y Stock */}
      <Modal visible={Boolean(editProduct)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Editar Producto</Text>
                <Text style={styles.modalSubtitle}>{editProduct?.title}</Text>
              </View>
              <TouchableOpacity onPress={() => setEditProduct(null)}>
                <Ionicons name="close" size={22} color="#a1a1aa" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Precio de Venta (S/)</Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="decimal-pad"
              value={editPrice}
              onChangeText={setEditPrice}
            />

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setEditTrackStock(!editTrackStock)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={editTrackStock ? 'checkbox' : 'square-outline'}
                size={20}
                color={editTrackStock ? '#f59e0b' : '#71717a'}
              />
              <Text style={styles.checkboxLabel}>Controlar stock (dejar desmarcado para ilimitado)</Text>
            </TouchableOpacity>

            {editTrackStock && (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.inputLabel}>Stock Disponible (Unidades)</Text>
                <TextInput
                  style={styles.modalInput}
                  keyboardType="number-pad"
                  value={editStock}
                  onChangeText={setEditStock}
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.modalSubmitBtn, submittingEdit && styles.btnDisabled]}
              onPress={handleSaveEdit}
              disabled={submittingEdit}
              activeOpacity={0.85}
            >
              {submittingEdit ? (
                <ActivityIndicator color="#09090b" />
              ) : (
                <Text style={styles.modalSubmitText}>Actualizar Producto</Text>
              )}
            </TouchableOpacity>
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
  topBar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginTop: 10,
    marginBottom: 6,
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    height: 42,
  },
  searchInput: {
    flex: 1,
    color: '#fafafa',
    fontSize: 13,
  },
  newProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f59e0b',
    paddingHorizontal: 14,
    borderRadius: 14,
    height: 42,
  },
  newProductBtnText: {
    color: '#09090b',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 2,
  },
  categoryBar: {
    paddingVertical: 6,
  },
  catScroll: {
    paddingHorizontal: 12,
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  catChipActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: '#f59e0b',
  },
  catChipText: {
    fontSize: 12,
    color: '#a1a1aa',
    fontWeight: '600',
  },
  catChipTextActive: {
    color: '#f59e0b',
    fontWeight: '800',
  },
  subFilterRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginBottom: 8,
    gap: 8,
  },
  subFilterChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  subFilterChipActive: {
    borderColor: '#a1a1aa',
    backgroundColor: '#27272a',
  },
  subFilterText: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '700',
  },
  subFilterTextActive: {
    color: '#fafafa',
  },
  listContainer: {
    padding: 12,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#121215',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  cardInactive: {
    opacity: 0.6,
    borderColor: '#3f3f46',
  },
  cardMain: {
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  productTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fafafa',
  },
  textInactive: {
    color: '#a1a1aa',
    textDecorationLine: 'line-through',
  },
  productCategory: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  priceBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  priceText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#f59e0b',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeUnlimited: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeUnlimitedText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10b981',
  },
  badgeOut: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeOutText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ef4444',
  },
  badgeStock: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeStockText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f59e0b',
  },
  badgeActiveStatus: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeOn: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  badgeOff: {
    backgroundColor: 'rgba(113, 113, 122, 0.2)',
  },
  badgeActiveText: {
    fontSize: 10,
    fontWeight: '800',
  },
  badgeOnText: {
    color: '#10b981',
  },
  badgeOffText: {
    color: '#71717a',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#1e1e24',
    marginTop: 4,
  },
  actionBtnEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  actionBtnEditText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f59e0b',
  },
  actionBtnToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  btnPause: {
    backgroundColor: '#18181b',
    borderColor: '#27272a',
  },
  btnActivate: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  actionBtnToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  btnPauseText: {
    color: '#a1a1aa',
  },
  btnActivateText: {
    color: '#10b981',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#a1a1aa',
    fontSize: 13,
    marginTop: 10,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#fafafa',
    marginTop: 14,
  },
  emptySub: {
    fontSize: 13,
    color: '#71717a',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#121215',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fafafa',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#a1a1aa',
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#d4d4d8',
    marginBottom: 6,
    marginTop: 10,
  },
  modalInput: {
    backgroundColor: '#18181b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    color: '#fafafa',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 8,
  },
  checkboxLabel: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  modalSubmitBtn: {
    backgroundColor: '#f59e0b',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  modalSubmitText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: '900',
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
