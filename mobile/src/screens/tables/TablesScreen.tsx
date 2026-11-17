import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
  Alert,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi, TableItem } from '../../services/api';
import { subscribeOps } from '../../services/realtime';
import { MinimalHeader } from '../../components/MinimalHeader';
import { BottomSheet } from '../../components/BottomSheet';
import { CheckoutModal } from '../checkout/CheckoutModal';
import { triggerStaffAlert } from '../../utils/sound';

export const TablesScreen = ({ navigation }: any) => {
  const { user } = useAuth();
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const isTablet = screenWidth >= 680;
  const numColumns = isTablet ? 3 : 2;

  const [tables, setTables] = useState<TableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'free' | 'busy'>('all');

  // Modal de opciones para mesa ocupada
  const [selectedTable, setSelectedTable] = useState<TableItem | null>(null);
  const [actionsSheetVisible, setActionsSheetVisible] = useState(false);

  // Modal de Cobro Directo
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [tableToPay, setTableToPay] = useState<TableItem | null>(null);

  // Modal de Precuenta
  const [prebillVisible, setPrebillVisible] = useState(false);

  // Banner de alerta de plato listo
  const [readyAlertBanner, setReadyAlertBanner] = useState<string | null>(null);

  const restaurantId = user?.restaurantId || '';
  const prevTablesRef = useRef<TableItem[]>([]);

  const loadTables = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const data = await RestaurantApi.getTablesWithOrders(restaurantId);
      setTables(data);
      prevTablesRef.current = data;
    } catch (e) {
      console.warn('Error loading tables:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  // 1. Suscripción Realtime unificada (WebSocket Broadcast + Postgres Changes)
  useEffect(() => {
    if (!restaurantId) return;

    const unsubscribe = subscribeOps(user?.storeSlug, restaurantId, (payload: any) => {
      loadTables();

      // Alerta instantánea si cocina despachó un pedido
      if (payload?.status === 'served' || payload?.eventType === 'order_ready') {
        const tableNum = payload.tableNumber || '?';
        triggerStaffAlert(
          'Platos Listos en Cocina',
          `Mesa #${tableNum} lista para entregar al comensal`,
          'order_ready',
          String(tableNum)
        );
        setReadyAlertBanner(`Mesa #${tableNum} lista para servir`);
        setTimeout(() => setReadyAlertBanner(null), 8000);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [restaurantId, user?.storeSlug, loadTables]);

  // 2. Polling activo secundario de respaldo (cada 3.5s) al tener la pantalla activa
  useFocusEffect(
    useCallback(() => {
      loadTables();
      const interval = setInterval(() => {
        loadTables();
      }, 3500);
      return () => clearInterval(interval);
    }, [loadTables])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadTables();
  };

  const busyCount = tables.filter((t) => t.status === 'ocupada').length;
  const freeCount = tables.filter((t) => t.status === 'libre').length;

  const filteredTables = tables.filter((t) => {
    if (filter === 'free') return t.status === 'libre';
    if (filter === 'busy') return t.status === 'ocupada';
    return true;
  });

  const contentHeight = Math.max(380, screenHeight - 210);
  const cardMinHeight = filteredTables.length <= 2 
    ? Math.max(180, Math.floor(contentHeight * 0.46))
    : filteredTables.length <= 4 
    ? Math.max(165, Math.floor(contentHeight * 0.44))
    : filteredTables.length <= 6 
    ? Math.max(140, Math.floor(contentHeight * 0.28))
    : 148;

  const handleTablePress = (table: TableItem) => {
    if (table.status === 'libre') {
      navigation.navigate('POS', {
        tableNumber: table.number,
        tableName: table.name,
        orderType: 'mesa',
      });
    } else {
      setSelectedTable(table);
      setActionsSheetVisible(true);
    }
  };

  const handleOpenAddItems = (table: TableItem) => {
    setActionsSheetVisible(false);
    navigation.navigate('POS', {
      tableNumber: table.number,
      tableName: table.name,
      orderType: 'mesa',
      existingOrderId: table.currentOrderId,
    });
  };

  const handleStartCheckout = (table: TableItem) => {
    setActionsSheetVisible(false);
    setTableToPay(table);
    setCheckoutVisible(true);
  };

  const handleShowPrebill = (table: TableItem) => {
    setSelectedTable(table);
    setActionsSheetVisible(false);
    setPrebillVisible(true);
  };

  const handleSharePrebill = async (table: TableItem) => {
    const items = table.orderItems || [];
    let text = `*PRECUENTA - ${user?.restaurantName || 'RESTORBAR'}*\n`;
    text += `*Mesa:* #${table.number}\n`;
    text += `*Mozo:* ${table.waiterName || user?.name || 'Personal'}\n`;
    text += `--------------------------------\n`;
    items.forEach((it: any) => {
      const q = it.quantity || 1;
      const p = Number(it.price || 0);
      text += `${q}x ${it.title} - S/ ${(q * p).toFixed(2)}\n`;
      if (it.notes) text += `   _(Nota: ${it.notes})_\n`;
    });
    text += `--------------------------------\n`;
    text += `*TOTAL A PAGAR: S/ ${(table.currentTotal || 0).toFixed(2)}*\n\n`;
    text += `¡Gracias por su visita!`;

    try {
      await Share.share({ message: text });
    } catch {}
  };

  const handleFreeTable = (table: TableItem) => {
    Alert.alert(
      '¿Liberar Mesa?',
      `¿Deseas marcar la Mesa #${table.number} como libre y archivar la comanda?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Liberar',
          style: 'destructive',
          onPress: async () => {
            if (table.currentOrderId) {
              try {
                await RestaurantApi.updateOrderStatus(table.currentOrderId, 'cancelled');
                loadTables();
                setActionsSheetVisible(false);
              } catch (e: any) {
                Alert.alert('Error', e.message || 'No se pudo liberar la mesa');
              }
            }
          },
        },
      ]
    );
  };

  const renderTable = ({ item }: { item: TableItem }) => {
    const isBusy = item.status === 'ocupada';
    const isReady = isBusy && item.orderStatus === 'served';
    const isPreparing = isBusy && item.orderStatus === 'preparing';

    let badgeText = 'LIBRE';
    let badgeColor = '#10b981';
    let badgeBg = 'rgba(16, 185, 129, 0.2)';

    if (isBusy) {
      if (isReady) {
        badgeText = '¡LISTO!';
        badgeColor = '#10b981';
        badgeBg = 'rgba(16, 185, 129, 0.25)';
      } else if (isPreparing) {
        badgeText = 'AL FUEGO';
        badgeColor = '#f97316';
        badgeBg = 'rgba(249, 115, 22, 0.22)';
      } else {
        badgeText = 'OCUPADA';
        badgeColor = '#f59e0b';
        badgeBg = 'rgba(245, 158, 11, 0.22)';
      }
    }

    return (
      <TouchableOpacity
        style={[
          styles.tableCard,
          { minHeight: cardMinHeight, width: isTablet ? '31.8%' : '48.5%' },
          isBusy && styles.tableBusy,
          isReady && styles.tableReady,
        ]}
        onPress={() => handleTablePress(item)}
        activeOpacity={0.8}
      >
        {/* Cabecera de la tarjeta: Número y Estado */}
        <View style={styles.tableTop}>
          <View style={[styles.numberBadge, isBusy && styles.numberBadgeBusy, isReady && styles.numberBadgeReady]}>
            <Text style={[styles.tableNumber, isBusy && { color: badgeColor }]}>
              {item.number}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
            <View style={[styles.statusIndicator, { backgroundColor: badgeColor }]} />
            <Text style={[styles.statusText, { color: badgeColor }]}>
              {badgeText}
            </Text>
          </View>
        </View>

        {/* Nombre / Zona */}
        <Text style={styles.tableName} numberOfLines={1}>
          {item.name}
        </Text>

        {/* Cuerpo informativo */}
        {isBusy ? (
          <View style={styles.busyBody}>
            <Text style={styles.busyTotal}>S/ {(item.currentTotal || 0).toFixed(2)}</Text>
            <View style={styles.busyMetaRow}>
              <Ionicons name="fast-food-outline" size={12} color="#fbbf24" style={{ marginRight: 3 }} />
              <Text style={styles.busyMetaText}>{item.itemsCount || 0} platos</Text>
              {Boolean(item.waiterName) && (
                <>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.busyMetaText} numberOfLines={1}>{item.waiterName}</Text>
                </>
              )}
            </View>

            {/* Botones de Acción Rápida en la Tarjeta */}
            <View style={styles.cardQuickActions}>
              <TouchableOpacity
                style={styles.quickPayBtn}
                onPress={() => handleStartCheckout(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="cash" size={12} color="#09090b" style={{ marginRight: 2 }} />
                <Text style={styles.quickPayText}>Cobrar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickAddBtn}
                onPress={() => handleOpenAddItems(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={13} color="#fafafa" style={{ marginRight: 2 }} />
                <Text style={styles.quickAddText}>+ Platos</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.freeBody}>
            <Text style={styles.freeSubtext}>Disponible para comanda</Text>
            <View style={styles.freeBtn}>
              <Ionicons name="add-circle" size={14} color="#10b981" style={{ marginRight: 4 }} />
              <Text style={styles.freeBtnText}>Abrir Comanda</Text>
            </View>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Banner de alerta de plato listo */}
      {Boolean(readyAlertBanner) && (
        <View style={styles.readyBanner}>
          <Ionicons name="notifications" size={18} color="#10b981" style={{ marginRight: 8 }} />
          <Text style={styles.readyBannerText}>{readyAlertBanner}</Text>
        </View>
      )}

      {/* Header ultra-minimalista: Indicador sutil de salón y estado */}
      <MinimalHeader
        statusText={`${freeCount} Libres • ${busyCount} Ocupadas`}
        statusColor={busyCount > 0 ? '#f59e0b' : '#10b981'}
        centerTitle={user?.restaurantName || 'Salón Principal'}
        rightBadge="Mesas"
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {/* Barra de Filtros Ergonómica */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterChipText, filter === 'all' && styles.filterTextActive]}>
            Todas ({tables.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filter === 'free' && styles.filterChipFreeActive]}
          onPress={() => setFilter('free')}
        >
          <View style={[styles.dot, { backgroundColor: '#10b981' }]} />
          <Text style={[styles.filterChipText, filter === 'free' && styles.filterFreeTextActive]}>
            Libres ({freeCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filter === 'busy' && styles.filterChipBusyActive]}
          onPress={() => setFilter('busy')}
        >
          <View style={[styles.dot, { backgroundColor: '#ef4444' }]} />
          <Text style={[styles.filterChipText, filter === 'busy' && styles.filterBusyTextActive]}>
            Ocupadas ({busyCount})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Grid de Mesas Equilibrado: 2 columnas uniformes */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando mapa en tiempo real...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredTables}
          keyExtractor={(item) => item.id}
          renderItem={renderTable}
          numColumns={numColumns}
          key={`grid_${numColumns}_cols`}
          columnWrapperStyle={styles.columnWrapper}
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
            <View style={styles.emptyContainer}>
              <Ionicons name="restaurant-outline" size={48} color="#52525b" />
              <Text style={styles.emptyText}>No hay mesas en esta sección</Text>
            </View>
          }
        />
      )}

      {/* ========================================================================= */}
      {/* BOTTOM SHEET: ACCIONES DE MESA OCUPADA */}
      {/* ========================================================================= */}
      {selectedTable && (
        <BottomSheet
          visible={actionsSheetVisible}
          onClose={() => setActionsSheetVisible(false)}
          title={`Mesa #${selectedTable.number}`}
          subtitle={`${selectedTable.name} • Mozo: ${selectedTable.waiterName || 'Personal'}`}
          maxHeightPercent={0.7}
        >
          <View style={styles.sheetContent}>
            {/* Monto de la comanda */}
            <View style={styles.sheetTotalBox}>
              <Text style={styles.sheetTotalLabel}>TOTAL DE LA CUENTA</Text>
              <Text style={styles.sheetTotalAmount}>S/ {(selectedTable.currentTotal || 0).toFixed(2)}</Text>
              <Text style={styles.sheetTotalPlates}>{selectedTable.itemsCount || 0} platos pedidos</Text>
            </View>

            {/* Botón 1: Cobrar Cuenta Inmediatamente */}
            <TouchableOpacity
              style={styles.sheetPrimaryBtn}
              onPress={() => handleStartCheckout(selectedTable)}
              activeOpacity={0.8}
            >
              <Ionicons name="cash" size={20} color="#09090b" style={{ marginRight: 8 }} />
              <Text style={styles.sheetPrimaryBtnText}>
                Cobrar Cuenta (S/ {(selectedTable.currentTotal || 0).toFixed(2)})
              </Text>
            </TouchableOpacity>

            {/* Botón 2: Añadir más platos a la comanda */}
            <TouchableOpacity
              style={styles.sheetSecondaryBtn}
              onPress={() => handleOpenAddItems(selectedTable)}
              activeOpacity={0.8}
            >
              <Ionicons name="add-circle-outline" size={20} color="#fafafa" style={{ marginRight: 8 }} />
              <Text style={styles.sheetSecondaryBtnText}>+ Agregar más platos a la mesa</Text>
            </TouchableOpacity>

            {/* Botón 3: Ver Precuenta */}
            <TouchableOpacity
              style={styles.sheetTertiaryBtn}
              onPress={() => handleShowPrebill(selectedTable)}
              activeOpacity={0.8}
            >
              <Ionicons name="receipt-outline" size={18} color="#f59e0b" style={{ marginRight: 8 }} />
              <Text style={styles.sheetTertiaryBtnText}>Ver Precuenta / Compartir WhatsApp</Text>
            </TouchableOpacity>

            {/* Botón 4: Liberar Mesa */}
            <TouchableOpacity
              style={styles.sheetDangerBtn}
              onPress={() => handleFreeTable(selectedTable)}
              activeOpacity={0.8}
            >
              <Ionicons name="close-circle-outline" size={16} color="#ef4444" style={{ marginRight: 6 }} />
              <Text style={styles.sheetDangerBtnText}>Liberar o Cancelar Mesa</Text>
            </TouchableOpacity>
          </View>
        </BottomSheet>
      )}

      {/* ========================================================================= */}
      {/* BOTTOM SHEET: PRECUENTA DETALLADA */}
      {/* ========================================================================= */}
      {selectedTable && (
        <BottomSheet
          visible={prebillVisible}
          onClose={() => setPrebillVisible(false)}
          title={`Precuenta • Mesa #${selectedTable.number}`}
          subtitle="Comprobante preliminar para el cliente"
          maxHeightPercent={0.85}
        >
          <View style={styles.prebillSheet}>
            <View style={styles.prebillItemsList}>
              {(selectedTable.orderItems || []).map((it: any, idx: number) => (
                <View key={idx} style={styles.prebillRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.prebillDishTitle}>{it.quantity}x {it.title}</Text>
                    {Boolean(it.notes) && <Text style={styles.prebillDishNote}>({it.notes})</Text>}
                  </View>
                  <Text style={styles.prebillDishPrice}>
                    S/ {((Number(it.price) || 0) * (Number(it.quantity) || 1)).toFixed(2)}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.prebillTotalRow}>
              <Text style={styles.prebillTotalLabel}>TOTAL A PAGAR:</Text>
              <Text style={styles.prebillTotalValue}>S/ {(selectedTable.currentTotal || 0).toFixed(2)}</Text>
            </View>

            <View style={styles.prebillActionsRow}>
              <TouchableOpacity
                style={styles.prebillShareBtn}
                onPress={() => handleSharePrebill(selectedTable)}
                activeOpacity={0.8}
              >
                <Ionicons name="logo-whatsapp" size={18} color="#22c55e" style={{ marginRight: 6 }} />
                <Text style={styles.prebillShareText}>Compartir WhatsApp</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.prebillPayBtn}
                onPress={() => {
                  setPrebillVisible(false);
                  handleStartCheckout(selectedTable);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="cash" size={18} color="#09090b" style={{ marginRight: 6 }} />
                <Text style={styles.prebillPayText}>Ir a Cobrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </BottomSheet>
      )}

      {/* ========================================================================= */}
      {/* MODAL NATIVO DE COBRO: EFECTIVO / YAPE / PLIN / TARJETA */}
      {/* ========================================================================= */}
      {tableToPay && tableToPay.currentOrderId && (
        <CheckoutModal
          visible={checkoutVisible}
          onClose={() => setCheckoutVisible(false)}
          total={tableToPay.currentTotal || 0}
          subtotal={tableToPay.currentTotal || 0}
          orderPayload={{
            order_id: tableToPay.currentOrderId,
            restaurant_id: restaurantId,
            waiter_id: user?.id || user?.uid,
            waiter_name: tableToPay.waiterName || user?.name || 'Mozo',
            table_number: tableToPay.number,
            order_type: 'mesa',
            items: (tableToPay.orderItems || []).map((it: any) => ({
              id: it.id || it.product_id,
              product_id: it.product_id || it.id,
              title: it.title,
              price: Number(it.price) || 0,
              quantity: Number(it.quantity) || 1,
              notes: it.notes,
            })),
            subtotal: tableToPay.currentTotal || 0,
            takeaway_charge: 0,
            total: tableToPay.currentTotal || 0,
          }}
          onSuccess={() => {
            loadTables();
            setCheckoutVisible(false);
            setTableToPay(null);
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  readyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderColor: '#10b981',
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 12,
  },
  readyBannerText: {
    color: '#10b981',
    fontWeight: '800',
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  filterChipActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  filterChipFreeActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
  },
  filterChipBusyActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: '#ef4444',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  filterTextActive: {
    color: '#09090b',
  },
  filterFreeTextActive: {
    color: '#10b981',
  },
  filterBusyTextActive: {
    color: '#ef4444',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  listContainer: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 24,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  tableCard: {
    backgroundColor: '#121215',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#222228',
    justifyContent: 'space-between',
  },
  tableBusy: {
    borderColor: 'rgba(245, 158, 11, 0.7)',
    backgroundColor: '#17140f',
  },
  tableReady: {
    borderColor: '#10b981',
    backgroundColor: '#0d1a15',
  },
  tableFree: {
    borderColor: '#222228',
  },
  tableTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  numberBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1c1c22',
    justifyContent: 'center',
    alignItems: 'center',
  },
  numberBadgeBusy: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
  },
  numberBadgeReady: {
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
  },
  tableNumber: {
    fontSize: 18,
    fontWeight: '900',
    color: '#fafafa',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tableName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#d4d4d8',
    marginTop: 4,
  },
  busyBody: {
    marginTop: 4,
  },
  busyTotal: {
    fontSize: 17,
    fontWeight: '900',
    color: '#fafafa',
  },
  busyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  busyMetaText: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '600',
  },
  metaDot: {
    color: '#52525b',
    marginHorizontal: 4,
  },
  cardQuickActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  quickPayBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    backgroundColor: '#10b981',
    borderRadius: 8,
  },
  quickPayText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  quickAddBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    backgroundColor: '#27272a',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  quickAddText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fafafa',
  },
  freeBody: {
    marginTop: 4,
  },
  freeSubtext: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '500',
  },
  freeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingVertical: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  freeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10b981',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  loadingText: {
    color: '#a1a1aa',
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: '#71717a',
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  },

  // Estilos del BottomSheet de Acciones
  sheetContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sheetTotalBox: {
    backgroundColor: '#121215',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  sheetTotalLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#a1a1aa',
    letterSpacing: 0.5,
  },
  sheetTotalAmount: {
    fontSize: 30,
    fontWeight: '900',
    color: '#10b981',
    marginVertical: 4,
  },
  sheetTotalPlates: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '600',
  },
  sheetPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  sheetPrimaryBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#09090b',
  },
  sheetSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27272a',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  sheetSecondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fafafa',
  },
  sheetTertiaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  sheetTertiaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f59e0b',
  },
  sheetDangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  sheetDangerBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ef4444',
  },

  // Precuenta Sheet
  prebillSheet: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  prebillItemsList: {
    maxHeight: 220,
    marginBottom: 12,
  },
  prebillRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  prebillDishTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fafafa',
  },
  prebillDishNote: {
    fontSize: 11,
    color: '#f59e0b',
    marginTop: 1,
  },
  prebillDishPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#d4d4d8',
  },
  prebillTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 2,
    borderTopColor: '#3f3f46',
    marginBottom: 16,
  },
  prebillTotalLabel: {
    fontSize: 14,
    fontWeight: '900',
    color: '#fafafa',
  },
  prebillTotalValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#10b981',
  },
  prebillActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  prebillShareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1f2937',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#22c55e',
  },
  prebillShareText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#22c55e',
  },
  prebillPayBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    paddingVertical: 12,
    borderRadius: 12,
  },
  prebillPayText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#09090b',
  },
});
