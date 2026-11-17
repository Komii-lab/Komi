import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { supabase } from '../../config/supabase';
import { CheckoutModal } from '../checkout/CheckoutModal';

export const ActiveOrdersScreen = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal de Cobro
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [checkoutVisible, setCheckoutVisible] = useState(false);

  const restaurantId = user?.restaurantId || '';

  const loadOrders = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const data = await RestaurantApi.getActiveOrders(restaurantId);
      setOrders(data);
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

  // Suscripción Realtime por tenant
  useEffect(() => {
    if (!restaurantId) return;

    const channel = supabase
      .channel(`realtime-active-orders-${restaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'waiter_orders',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => {
          loadOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId, loadOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const handleOpenCheckout = (order: any) => {
    setSelectedOrder(order);
    setCheckoutVisible(true);
  };

  const getStatusBadge = (status: string, paymentStatus: string) => {
    if (paymentStatus === 'paid') {
      return { label: 'PAGADA', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' };
    }
    if (status === 'preparing') {
      return { label: 'EN COCINA', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' };
    }
    if (status === 'served') {
      return { label: 'ENTREGADA', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' };
    }
    return { label: 'PENDIENTE', color: '#a1a1aa', bg: '#27272a' };
  };

  const renderOrder = ({ item }: { item: any }) => {
    const isPaid = item.payment_status === 'paid';
    const statusInfo = getStatusBadge(item.status, item.payment_status);
    const itemsList = Array.isArray(item.items) ? item.items : [];

    return (
      <View style={styles.orderCard}>
        {/* Cabecera de la Orden */}
        <View style={styles.orderHeader}>
          <View style={styles.orderIdentity}>
            <Text style={styles.orderTarget}>
              {item.order_type === 'mesa' ? `Mesa #${item.table_number || '-'}` : 'Para Llevar'}
            </Text>
            <Text style={styles.orderTime}>
              {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
            <Text style={[styles.statusText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
          </View>
        </View>

        {/* Cliente o Mozo */}
        <Text style={styles.waiterText}>
          Mozo: {item.waiter_name || 'Caja'} {item.customer_name ? `• Cliente: ${item.customer_name}` : ''}
        </Text>

        {/* Lista resumida de platos */}
        <View style={styles.itemsSummary}>
          {itemsList.map((it: any, index: number) => (
            <Text key={index} style={styles.itemLine}>
              {it.quantity}x {it.title}
            </Text>
          ))}
        </View>

        {/* Pie: Total y Botón de Cobro */}
        <View style={styles.orderFooter}>
          <View>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalAmount}>S/ {Number(item.total || 0).toFixed(2)}</Text>
          </View>

          {!isPaid && (
            <TouchableOpacity
              style={styles.payButton}
              onPress={() => handleOpenCheckout(item)}
            >
              <Ionicons name="cash" size={16} color="#09090b" style={{ marginRight: 6 }} />
              <Text style={styles.payButtonText}>Cobrar</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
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
              <Ionicons name="clipboard-outline" size={48} color="#52525b" />
              <Text style={styles.emptyText}>No hay pedidos registrados</Text>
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
            loadOrders();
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
    padding: 14,
  },
  orderCard: {
    backgroundColor: '#18181b',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  orderTarget: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fafafa',
  },
  orderTime: {
    fontSize: 12,
    color: '#71717a',
    marginLeft: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  waiterText: {
    fontSize: 12,
    color: '#a1a1aa',
    marginBottom: 10,
  },
  itemsSummary: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#27272a',
    marginBottom: 12,
  },
  itemLine: {
    fontSize: 13,
    color: '#d4d4d8',
    marginBottom: 2,
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 11,
    color: '#a1a1aa',
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#10b981',
  },
  payButton: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  payButtonText: {
    color: '#09090b',
    fontSize: 13,
    fontWeight: '800',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
  },
  emptyText: {
    color: '#71717a',
    fontSize: 14,
    marginTop: 10,
  },
});

