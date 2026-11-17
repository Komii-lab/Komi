import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { subscribeOps } from '../../services/realtime';
import { MinimalHeader } from '../../components/MinimalHeader';
import { CheckoutModal } from '../checkout/CheckoutModal';
import { triggerStaffAlert } from '../../utils/sound';
import { TicketModal } from '../../components/TicketModal';
import { TicketData } from '../../utils/ticket';

type StatusFilter = 'all' | 'pending' | 'preparing' | 'served' | 'paid';
type DateFilter = 'today' | 'yesterday' | 'all';
type ScopeFilter = 'mine' | 'all';

export const MyOrdersScreen = ({ navigation }: any) => {
  const { user } = useAuth();
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Cobro, Ticket y Alerta
  const [checkoutVisible, setCheckoutVisible] = useState<boolean>(false);
  const [selectedOrderToPay, setSelectedOrderToPay] = useState<any | null>(null);
  const [readyAlertBanner, setReadyAlertBanner] = useState<{ table: string; msg: string } | null>(null);
  const [ticketDataToView, setTicketDataToView] = useState<TicketData | null>(null);

  // Filtros activos
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('today');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('mine');

  const restaurantId = user?.restaurantId || '';
  const waiterId = user?.id || user?.uid || '';

  const loadOrders = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const orders = await RestaurantApi.getAllOrders(restaurantId, 150);
      setAllOrders(orders);
    } catch (e) {
      console.warn('Error loading orders:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // 1. Suscripción Realtime unificada (WebSocket Broadcast + Postgres Changes)
  useEffect(() => {
    if (!restaurantId) return;

    const unsubscribe = subscribeOps(user?.storeSlug, restaurantId, (payload: any) => {
      if (payload?.status === 'served' || payload?.eventType === 'order_ready') {
        const tbl = payload.tableNumber || 'Salón';
        triggerStaffAlert(
          'Plato Listo',
          `Mesa #${tbl} lista para servir`,
          'order_ready',
          String(tbl)
        );
        setReadyAlertBanner({
          table: String(tbl),
          msg: `Mesa #${tbl} lista para servir. Retirar de cocina.`,
        });
        setTimeout(() => setReadyAlertBanner(null), 8000);
      }
      loadOrders();
    });

    return () => {
      unsubscribe();
    };
  }, [restaurantId, user?.storeSlug, loadOrders]);

  // 2. Polling activo secundario de respaldo (cada 3.5s) al tener la pantalla activa
  useFocusEffect(
    useCallback(() => {
      loadOrders();
      const interval = setInterval(() => {
        loadOrders();
      }, 3500);
      return () => clearInterval(interval);
    }, [loadOrders])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  // Filtrado compuesto
  const filteredOrders = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    return allOrders.filter((ord: any) => {
      if (ord.status === 'cancelled') return false;

      // 1. Filtro por Mozo / Salón
      if (scopeFilter === 'mine') {
        const matchesWaiter =
          Boolean(waiterId) &&
          (ord.waiter_id === waiterId ||
            (ord.waiter_name && user?.name && ord.waiter_name.trim().toLowerCase() === user.name.trim().toLowerCase()));
        if (!matchesWaiter && ord.waiter_id) return false;
      }

      // 2. Filtro por Fecha
      const ordDate = ord.created_at ? new Date(ord.created_at) : new Date();
      if (dateFilter === 'today') {
        if (ordDate < today) return false;
      } else if (dateFilter === 'yesterday') {
        if (ordDate < yesterday || ordDate >= today) return false;
      }

      // 3. Filtro por Estado
      if (statusFilter === 'pending') {
        return ord.status === 'pending' && ord.payment_status !== 'paid';
      }
      if (statusFilter === 'preparing') {
        return ord.status === 'preparing' && ord.payment_status !== 'paid';
      }
      if (statusFilter === 'served') {
        return ord.status === 'served' && ord.payment_status !== 'paid';
      }
      if (statusFilter === 'paid') {
        return ord.payment_status === 'paid';
      }

      return true;
    });
  }, [allOrders, scopeFilter, dateFilter, statusFilter, waiterId, user?.name]);

  // Contadores para chips
  const counts = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const scoped = allOrders.filter((ord: any) => {
      if (ord.status === 'cancelled') return false;
      if (scopeFilter === 'mine') {
        const matchesWaiter =
          Boolean(waiterId) &&
          (ord.waiter_id === waiterId ||
            (ord.waiter_name && user?.name && ord.waiter_name.trim().toLowerCase() === user.name.trim().toLowerCase()));
        if (!matchesWaiter && ord.waiter_id) return false;
      }
      return true;
    });

    return {
      all: scoped.length,
      pending: scoped.filter((o) => o.status === 'pending' && o.payment_status !== 'paid').length,
      preparing: scoped.filter((o) => o.status === 'preparing' && o.payment_status !== 'paid').length,
      served: scoped.filter((o) => o.status === 'served' && o.payment_status !== 'paid').length,
      paid: scoped.filter((o) => o.payment_status === 'paid').length,
    };
  }, [allOrders, scopeFilter, waiterId, user?.name]);

  const handlePrintBluetoothPrebill = async (order: any) => {
    const itemsList = Array.isArray(order.items) ? order.items : [];
    const textPrebill = `--- PRECUENTA ---\n${user?.restaurantName || 'RESTORBAR'}\nMesa: ${
      order.table_number || 'Llevar'
    }\nMozo: ${order.waiter_name || user?.name || 'Personal'}\nFecha: ${new Date(
      order.created_at || Date.now()
    ).toLocaleTimeString()}\n\n${itemsList
      .map((it: any) => `${it.quantity}x ${it.title} - S/ ${((Number(it.price) || 0) * (Number(it.quantity) || 1)).toFixed(2)}`)
      .join('\n')}\n\nTOTAL: S/ ${Number(order.total || 0).toFixed(2)}\n¡Gracias por su preferencia!`;

    Alert.alert(
      'Precuenta Bluetooth / Ticket',
      `Imprimir precuenta de Mesa ${order.table_number || 'Llevar'} por S/ ${Number(order.total || 0).toFixed(2)}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Compartir / Enviar',
          onPress: async () => {
            try {
              await Share.share({ message: textPrebill });
            } catch {}
          },
        },
      ]
    );
  };

  const handleAddMoreItems = (order: any) => {
    navigation.navigate('POS', {
      tableNumber: order.table_number,
      tableName: order.table_number ? `Mesa ${order.table_number}` : 'Para Llevar',
      orderType: order.order_type || 'mesa',
      existingOrderId: order.id,
    });
  };

  const handleOpenTicket = (order: any) => {
    const tData: TicketData = {
      orderId: String(order.id),
      restaurantName: user?.restaurantName || 'QUEBRAVAZO! RESTOBAR',
      restaurantRuc: '10410018531',
      tableNumber: order.table_number,
      orderType: order.order_type || 'mesa',
      waiterName: order.waiter_name || user?.name || 'Personal',
      customerName: order.customer_name || 'Cliente General',
      customerDoc: order.customer_doc || undefined,
      docType: order.doc_type || 'NOTA DE VENTA',
      paymentMethod: (order.payment_method || 'EFECTIVO').toUpperCase(),
      createdAt: order.created_at,
      items: (Array.isArray(order.items) ? order.items : []).map((it: any) => ({
        title: it.title,
        price: Number(it.price) || 0,
        quantity: Number(it.quantity) || 1,
        notes: it.notes,
      })),
      subtotal: Number(order.subtotal || order.total || 0),
      total: Number(order.total || 0),
      cashReceived: Number(order.cash_received || order.total || 0),
      vuelto: Number(order.vuelto || 0),
    };
    setTicketDataToView(tData);
  };

  const formatOrderTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const renderOrderItem = ({ item }: { item: any }) => {
    const isPaid = item.payment_status === 'paid';
    const isReady = item.status === 'served' && !isPaid;
    const isPreparing = item.status === 'preparing' && !isPaid;
    const isPending = item.status === 'pending' && !isPaid;
    const itemsList = Array.isArray(item.items) ? item.items : [];

    return (
      <View style={[styles.orderCard, isReady && styles.orderCardReady, isPaid && styles.orderCardPaid]}>
        {/* Cabecera de la Comanda */}
        <View style={styles.cardHeader}>
          <View style={styles.headerLeft}>
            <View style={styles.tableBadge}>
              <Ionicons
                name={item.order_type === 'mesa' ? 'restaurant' : 'bag-handle'}
                size={14}
                color="#f59e0b"
                style={{ marginRight: 5 }}
              />
              <Text style={styles.tableText}>
                {item.order_type === 'mesa' ? `Mesa #${item.table_number || '-'}` : 'Para Llevar'}
              </Text>
            </View>
            <Text style={styles.orderTimeText}>{formatOrderTime(item.created_at)}</Text>
          </View>

          {/* Badge de Estado */}
          <View
            style={[
              styles.statusPill,
              isPaid
                ? styles.statusPaid
                : isReady
                ? styles.statusReady
                : isPreparing
                ? styles.statusPreparing
                : styles.statusPending,
            ]}
          >
            <Ionicons
              name={
                isPaid
                  ? 'checkmark-done-circle'
                  : isReady
                  ? 'checkmark-circle'
                  : isPreparing
                  ? 'flame'
                  : 'time-outline'
              }
              size={13}
              color={
                isPaid
                  ? '#38bdf8'
                  : isReady
                  ? '#10b981'
                  : isPreparing
                  ? '#f59e0b'
                  : '#a1a1aa'
              }
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.statusPillText,
                {
                  color: isPaid
                    ? '#38bdf8'
                    : isReady
                    ? '#10b981'
                    : isPreparing
                    ? '#f59e0b'
                    : '#a1a1aa',
                },
              ]}
            >
              {isPaid
                ? 'COBRADO'
                : isReady
                ? '¡LISTO PARA SERVIR!'
                : isPreparing
                ? 'EN COCINA'
                : 'EN ESPERA'}
            </Text>
          </View>
        </View>

        {/* Metadatos: Mozo y Cliente */}
        <View style={styles.metaRow}>
          <Text style={styles.metaText}>
            Mozo: <Text style={styles.metaHighlight}>{item.waiter_name || 'Personal'}</Text>
          </Text>
          {Boolean(item.customer_name) && (
            <Text style={styles.metaText}>
              • Cliente: <Text style={styles.metaHighlight}>{item.customer_name}</Text>
            </Text>
          )}
        </View>

        {/* Lista de Platos Compacta */}
        <View style={styles.itemsBlock}>
          {itemsList.map((it: any, idx: number) => (
            <View key={idx} style={styles.itemRow}>
              <View style={styles.itemLeft}>
                <Text style={styles.itemQty}>{it.quantity}x</Text>
                <Text style={styles.itemTitle} numberOfLines={1}>{it.title}</Text>
                {Boolean(it.notes) && <Text style={styles.itemNote}>({it.notes})</Text>}
              </View>
              <Text style={styles.itemPrice}>
                S/ {((Number(it.price) || 0) * (Number(it.quantity) || 1)).toFixed(2)}
              </Text>
            </View>
          ))}
        </View>

        {/* Pie: Total y Botones de Acción */}
        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.totalLabel}>{isPaid ? 'Monto Cobrado' : 'Cuenta Actual'}</Text>
            <Text style={[styles.totalAmount, isPaid && { color: '#38bdf8' }]}>
              S/ {Number(item.total || 0).toFixed(2)}
            </Text>
          </View>

          <View style={styles.actionsRow}>
            {/* Botón para añadir más platos a esta mesa si no está cobrada */}
            {!isPaid && (
              <TouchableOpacity
                style={styles.addItemsBtn}
                onPress={() => handleAddMoreItems(item)}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={15} color="#fafafa" style={{ marginRight: 3 }} />
                <Text style={styles.addItemsBtnText}>+ Platos</Text>
              </TouchableOpacity>
            )}

            {/* Botón de Cobro Directo */}
            {!isPaid && (
              <TouchableOpacity
                style={styles.payBtn}
                onPress={() => {
                  setSelectedOrderToPay(item);
                  setCheckoutVisible(true);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="card" size={14} color="#09090b" style={{ marginRight: 4 }} />
                <Text style={styles.payBtnText}>Cobrar</Text>
              </TouchableOpacity>
            )}

            {/* Botón de Ver Ticket si ya fue cobrado */}
            {isPaid && (
              <TouchableOpacity
                style={styles.viewTicketBtn}
                onPress={() => handleOpenTicket(item)}
                activeOpacity={0.8}
              >
                <Ionicons name="receipt" size={14} color="#09090b" style={{ marginRight: 4 }} />
                <Text style={styles.viewTicketBtnText}>Ver Ticket</Text>
              </TouchableOpacity>
            )}

            {/* Botón de Precuenta Bluetooth */}
            <TouchableOpacity
              style={styles.printBtn}
              onPress={() => handlePrintBluetoothPrebill(item)}
              activeOpacity={0.8}
            >
              <Ionicons name="receipt-outline" size={15} color="#09090b" style={{ marginRight: 4 }} />
              <Text style={styles.printBtnText}>Precuenta</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={`${filteredOrders.length} Comandas`}
        statusColor={counts.served > 0 ? '#10b981' : '#f59e0b'}
        centerTitle="Mis Comandas"
        rightBadge={counts.served > 0 ? `${counts.served} listas` : undefined}
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {/* Banner de Aviso en Vivo si un plato está listo */}
      {readyAlertBanner && (
        <TouchableOpacity
          style={styles.readyBanner}
          onPress={() => setReadyAlertBanner(null)}
          activeOpacity={0.9}
        >
          <Ionicons name="notifications" size={16} color="#10b981" style={{ marginRight: 8 }} />
          <Text style={styles.readyBannerText}>{readyAlertBanner.msg}</Text>
          <Ionicons name="close" size={16} color="#a1a1aa" style={{ marginLeft: 'auto' }} />
        </TouchableOpacity>
      )}

      {/* Barra de Filtros 1: Estado Operativo */}
      <View style={styles.filtersWrapper}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[
            { key: 'all', label: `Todas (${counts.all})` },
            { key: 'pending', label: `En Espera (${counts.pending})` },
            { key: 'preparing', label: `En Cocina (${counts.preparing})` },
            { key: 'served', label: `Listas (${counts.served})` },
            { key: 'paid', label: `Cobradas (${counts.paid})` },
          ]}
          keyExtractor={(it) => it.key}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.statusChip,
                statusFilter === item.key && styles.statusChipActive,
              ]}
              onPress={() => setStatusFilter(item.key as StatusFilter)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.statusChipText,
                  statusFilter === item.key && styles.statusChipTextActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}
        />
      </View>

      {/* Barra de Filtros 2: Fecha y Alcance (Mis Comandas vs Salón) */}
      <View style={styles.subFiltersRow}>
        {/* Toggle Alcance */}
        <View style={styles.scopeToggle}>
          <TouchableOpacity
            style={[styles.scopeBtn, scopeFilter === 'mine' && styles.scopeBtnActive]}
            onPress={() => setScopeFilter('mine')}
          >
            <Text style={[styles.scopeText, scopeFilter === 'mine' && styles.scopeTextActive]}>
              Solo Mías
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.scopeBtn, scopeFilter === 'all' && styles.scopeBtnActive]}
            onPress={() => setScopeFilter('all')}
          >
            <Text style={[styles.scopeText, scopeFilter === 'all' && styles.scopeTextActive]}>
              Todo el Salón
            </Text>
          </TouchableOpacity>
        </View>

        {/* Toggle Fecha */}
        <View style={styles.dateRow}>
          <TouchableOpacity
            style={[styles.dateChip, dateFilter === 'today' && styles.dateChipActive]}
            onPress={() => setDateFilter('today')}
          >
            <Text style={[styles.dateChipText, dateFilter === 'today' && styles.dateChipTextActive]}>
              Hoy
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dateChip, dateFilter === 'yesterday' && styles.dateChipActive]}
            onPress={() => setDateFilter('yesterday')}
          >
            <Text style={[styles.dateChipText, dateFilter === 'yesterday' && styles.dateChipTextActive]}>
              Ayer
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dateChip, dateFilter === 'all' && styles.dateChipActive]}
            onPress={() => setDateFilter('all')}
          >
            <Text style={[styles.dateChipText, dateFilter === 'all' && styles.dateChipTextActive]}>
              Historial
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Lista de Comandas */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Sincronizando comandas...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderOrderItem}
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
              <Ionicons name="clipboard-outline" size={44} color="#52525b" />
              <Text style={styles.emptyTitle}>
                {statusFilter === 'all'
                  ? 'No hay comandas registradas'
                  : 'Sin comandas en este estado'}
              </Text>
              <Text style={styles.emptySub}>
                {dateFilter === 'today'
                  ? 'No hay comandas para el turno de hoy con los filtros seleccionados.'
                  : 'No se encontraron pedidos en este periodo.'}
              </Text>
              {(statusFilter !== 'all' || dateFilter !== 'today' || scopeFilter !== 'all') && (
                <TouchableOpacity
                  style={styles.resetFiltersBtn}
                  onPress={() => {
                    setStatusFilter('all');
                    setDateFilter('today');
                    setScopeFilter('all');
                  }}
                >
                  <Text style={styles.resetFiltersBtnText}>Restablecer filtros</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}
      {/* Modal de Cobro Rápido */}
      {selectedOrderToPay && (
        <CheckoutModal
          visible={checkoutVisible}
          onClose={() => {
            setCheckoutVisible(false);
            setSelectedOrderToPay(null);
          }}
          total={Number(selectedOrderToPay.total || 0)}
          subtotal={Number(selectedOrderToPay.subtotal || selectedOrderToPay.total || 0)}
          orderPayload={{
            order_id: selectedOrderToPay.id,
            restaurant_id: restaurantId,
            waiter_id: selectedOrderToPay.waiter_id || user?.id || user?.uid,
            waiter_name: selectedOrderToPay.waiter_name || user?.name || 'Mozo',
            table_number: selectedOrderToPay.table_number,
            order_type: selectedOrderToPay.order_type || 'mesa',
            items: (Array.isArray(selectedOrderToPay.items) ? selectedOrderToPay.items : []).map((it: any) => ({
              id: it.id || it.product_id,
              product_id: it.product_id || it.id,
              title: it.title,
              price: Number(it.price) || 0,
              quantity: Number(it.quantity) || 1,
              notes: it.notes,
            })),
            subtotal: Number(selectedOrderToPay.subtotal || selectedOrderToPay.total || 0),
            takeaway_charge: Number(selectedOrderToPay.takeaway_charge || 0),
            total: Number(selectedOrderToPay.total || 0),
          }}
          onSuccess={() => {
            loadOrders();
            setCheckoutVisible(false);
            setSelectedOrderToPay(null);
          }}
        />
      )}

      {/* Modal de Comprobante / Ticket Térmico Reutilizable */}
      {ticketDataToView && (
        <TicketModal
          visible={Boolean(ticketDataToView)}
          ticketData={ticketDataToView}
          onClose={() => setTicketDataToView(null)}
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
  filtersWrapper: {
    backgroundColor: '#09090b',
    borderBottomWidth: 1,
    borderColor: '#18181b',
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#18181b',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  statusChipActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  statusChipTextActive: {
    color: '#09090b',
  },
  subFiltersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#0c0c0f',
    borderBottomWidth: 1,
    borderColor: '#18181b',
  },
  scopeToggle: {
    flexDirection: 'row',
    backgroundColor: '#18181b',
    borderRadius: 8,
    padding: 2,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  scopeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  scopeBtnActive: {
    backgroundColor: '#27272a',
  },
  scopeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
  },
  scopeTextActive: {
    color: '#fafafa',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 4,
  },
  dateChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  dateChipActive: {
    backgroundColor: 'rgba(250, 250, 250, 0.12)',
    borderColor: '#fafafa',
  },
  dateChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
  },
  dateChipTextActive: {
    color: '#fafafa',
  },
  listContainer: {
    padding: 12,
    paddingBottom: 40,
  },
  orderCard: {
    backgroundColor: '#121215',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#222228',
  },
  orderCardReady: {
    borderColor: '#10b981',
    backgroundColor: 'rgba(16, 185, 129, 0.04)',
  },
  orderCardPaid: {
    borderColor: '#222228',
    opacity: 0.85,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1c1c22',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tableText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fafafa',
  },
  orderTimeText: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '600',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPending: {
    backgroundColor: '#1c1c22',
  },
  statusPreparing: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  statusReady: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  statusPaid: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: '#71717a',
  },
  metaHighlight: {
    color: '#a1a1aa',
    fontWeight: '600',
  },
  itemsBlock: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#1c1c22',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  itemQty: {
    fontSize: 12,
    fontWeight: '800',
    color: '#f59e0b',
    marginRight: 6,
    width: 20,
  },
  itemTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#d4d4d8',
    flex: 1,
  },
  itemNote: {
    fontSize: 11,
    color: '#a1a1aa',
    fontStyle: 'italic',
    marginLeft: 4,
  },
  itemPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#1c1c22',
  },
  totalLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#71717a',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '900',
    color: '#10b981',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addItemsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#27272a',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  addItemsBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fafafa',
  },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f59e0b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  printBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10b981',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  payBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  viewTicketBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f59e0b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewTicketBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  readyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderBottomWidth: 1,
    borderColor: '#10b981',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  readyBannerText: {
    color: '#10b981',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  centerBox: {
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
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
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
  resetFiltersBtn: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: '#18181b',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  resetFiltersBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#f59e0b',
  },
});
