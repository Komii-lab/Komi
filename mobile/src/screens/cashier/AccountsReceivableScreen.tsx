import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { subscribeOps } from '../../services/realtime';
import { CheckoutModal } from '../checkout/CheckoutModal';
import { MinimalHeader } from '../../components/MinimalHeader';

export const AccountsReceivableScreen = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal de Cobro (Bottom Sheet)
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [checkoutVisible, setCheckoutVisible] = useState(false);

  const restaurantId = user?.restaurantId || '';

  const loadUnpaidOrders = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const allOrders = await RestaurantApi.getActiveOrders(restaurantId);
      const unpaid = allOrders.filter(
        (o: any) => o.payment_status === 'pending' && o.status !== 'cancelled'
      );
      setOrders(unpaid);
    } catch (e) {
      console.warn('Error loading accounts receivable:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadUnpaidOrders();
  }, [loadUnpaidOrders]);

  // 1. Suscripción Realtime unificada (WebSocket Broadcast + Postgres Changes)
  useEffect(() => {
    if (!restaurantId) return;

    const unsubscribe = subscribeOps(user?.storeSlug, restaurantId, () => {
      loadUnpaidOrders();
    });

    return () => {
      unsubscribe();
    };
  }, [restaurantId, user?.storeSlug, loadUnpaidOrders]);

  // 2. Polling activo secundario de respaldo (cada 3.5s) al tener la pantalla activa
  useFocusEffect(
    useCallback(() => {
      loadUnpaidOrders();
      const interval = setInterval(() => {
        loadUnpaidOrders();
      }, 3500);
      return () => clearInterval(interval);
    }, [loadUnpaidOrders])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadUnpaidOrders();
  };

  const handleOpenCheckout = (order: any) => {
    setSelectedOrder(order);
    setCheckoutVisible(true);
  };

  const totalReceivable = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);

  const renderOrder = ({ item }: { item: any }) => {
    const itemsList = Array.isArray(item.items) ? item.items : [];

    return (
      <View style={styles.orderCard}>
        <View style={styles.cardTop}>
          <View style={styles.targetBadge}>
            <Ionicons
              name={item.order_type === 'mesa' ? 'restaurant' : 'bag-handle'}
              size={16}
              color="#f59e0b"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.targetText}>
              {item.order_type === 'mesa' ? `Mesa #${item.table_number || '-'}` : 'Para Llevar'}
            </Text>
          </View>

          <View style={styles.timeBadge}>
            <Text style={styles.timeText}>
              {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        </View>

        <Text style={styles.waiterText}>
          Mozo: {item.waiter_name || 'Personal'} {item.customer_name ? `• Cliente: ${item.customer_name}` : ''}
        </Text>

        {/* Resumen de Ítems */}
        <View style={styles.itemsSummary}>
          {itemsList.map((it: any, index: number) => (
            <Text key={index} style={styles.itemLine}>
              {it.quantity}x {it.title} (S/ {(it.price * it.quantity).toFixed(2)})
            </Text>
          ))}
        </View>

        {/* Total y Botón de Cobro Inmediato */}
        <View style={styles.cardBottom}>
          <View>
            <Text style={styles.totalLabel}>Monto a Cobrar</Text>
            <Text style={styles.totalAmount}>S/ {Number(item.total || 0).toFixed(2)}</Text>
          </View>

          <TouchableOpacity
            style={styles.chargeBtn}
            onPress={() => handleOpenCheckout(item)}
            activeOpacity={0.8}
          >
            <Ionicons name="cash-outline" size={18} color="#09090b" style={{ marginRight: 6 }} />
            <Text style={styles.chargeBtnText}>Cobrar Ahora</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={`${orders.length} Cuentas pendientes`}
        statusColor="#f59e0b"
        centerTitle="Cuentas por Cobrar"
        rightBadge={`S/ ${totalReceivable.toFixed(2)}`}
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando cuentas por cobrar...</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderOrder}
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
              <Ionicons name="checkmark-circle-outline" size={54} color="#10b981" />
              <Text style={styles.emptyTitle}>¡Todo Cobrado!</Text>
              <Text style={styles.emptySub}>
                No hay mesas ni pedidos pendientes de cobro en este momento.
              </Text>
            </View>
          }
        />
      )}

      {selectedOrder && (
        <CheckoutModal
          visible={checkoutVisible}
          onClose={() => setCheckoutVisible(false)}
          total={Number(selectedOrder.total) || 0}
          subtotal={Number(selectedOrder.subtotal) || 0}
          takeawayCharge={Number(selectedOrder.takeaway_charge) || 0}
          orderPayload={{
            order_id: selectedOrder.id,
            restaurant_id: restaurantId,
            waiter_id: selectedOrder.waiter_id,
            waiter_name: selectedOrder.waiter_name,
            table_number: selectedOrder.table_number,
            order_type: selectedOrder.order_type,
            items: selectedOrder.items,
            subtotal: Number(selectedOrder.subtotal) || 0,
            takeaway_charge: Number(selectedOrder.takeaway_charge) || 0,
            total: Number(selectedOrder.total) || 0,
            customer_name: selectedOrder.customer_name,
          }}
          onSuccess={() => {
            loadUnpaidOrders();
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
  listContainer: {
    padding: 12,
    paddingBottom: 40,
  },
  orderCard: {
    backgroundColor: '#121215',
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#27272a',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  targetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  targetText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fafafa',
  },
  timeBadge: {
    backgroundColor: '#18181b',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timeText: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '600',
  },
  waiterText: {
    fontSize: 12,
    color: '#a1a1aa',
    marginBottom: 8,
  },
  itemsSummary: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#1e1e24',
    marginBottom: 10,
  },
  itemLine: {
    fontSize: 12,
    color: '#d4d4d8',
    marginBottom: 2,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 10,
    color: '#a1a1aa',
    textTransform: 'uppercase',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#10b981',
  },
  chargeBtn: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  chargeBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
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
    fontSize: 18,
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
});
