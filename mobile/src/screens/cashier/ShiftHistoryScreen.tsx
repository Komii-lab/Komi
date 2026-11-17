import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { MinimalHeader } from '../../components/MinimalHeader';
import { TicketModal } from '../../components/TicketModal';
import { TicketData } from '../../utils/ticket';

export const ShiftHistoryScreen = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterMethod, setFilterMethod] = useState<'all' | 'efectivo' | 'yape' | 'tarjeta'>('all');
  const [selectedTicket, setSelectedTicket] = useState<TicketData | null>(null);

  const restaurantId = user?.restaurantId || '';

  const loadShiftHistory = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const activeShift = await RestaurantApi.getActiveCashShift(restaurantId);
      const paidOrders = await RestaurantApi.getShiftOrders(
        restaurantId,
        activeShift ? activeShift.opened_at : undefined
      );
      setOrders(paidOrders);
    } catch (e) {
      console.warn('Error loading shift history:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadShiftHistory();
  }, [loadShiftHistory]);

  const onRefresh = () => {
    setRefreshing(true);
    loadShiftHistory();
  };

  const totals = useMemo(() => {
    let total = 0;
    let efectivo = 0;
    let digital = 0;

    orders.forEach((o) => {
      const amt = Number(o.total || 0);
      total += amt;
      const pm = (o.payment_method || '').toLowerCase();
      if (pm === 'efectivo') {
        efectivo += amt;
      } else {
        digital += amt;
      }
    });

    return { total, efectivo, digital };
  }, [orders]);

  const filteredOrders = orders.filter((o) => {
    if (filterMethod === 'all') return true;
    const pm = (o.payment_method || '').toLowerCase();
    if (filterMethod === 'yape') return pm === 'yape' || pm === 'plin';
    return pm === filterMethod;
  });

  const getMethodBadge = (method: string) => {
    const pm = (method || '').toLowerCase();
    if (pm === 'efectivo') {
      return {
        label: 'EFECTIVO',
        color: '#10b981',
        isOfficial: false,
        icon: 'cash-outline' as const,
      };
    }
    if (pm === 'yape') {
      return {
        label: 'YAPE',
        color: '#8b5cf6',
        isOfficial: true,
        logo: require('../../assets/images/icono-yape.png'),
      };
    }
    if (pm === 'plin') {
      return {
        label: 'PLIN',
        color: '#00D0B7',
        isOfficial: true,
        logo: require('../../assets/images/icono-plin.png'),
      };
    }
    return {
      label: 'TARJETA',
      color: '#f59e0b',
      isOfficial: false,
      icon: 'card-outline' as const,
    };
  };

  const renderOrderItem = ({ item }: { item: any }) => {
    const badge = getMethodBadge(item.payment_method);
    const itemsList = Array.isArray(item.items) ? item.items : [];

    return (
      <View style={styles.orderCard}>
        <View style={styles.cardHeader}>
          <View style={styles.targetInfo}>
            <Text style={styles.targetTitle}>
              {item.order_type === 'mesa' ? `Mesa #${item.table_number || '-'}` : 'Para Llevar'}
            </Text>
            <Text style={styles.orderTime}>
              {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>

          <View style={[styles.methodBadge, { borderColor: badge.color }]}>
            {badge.isOfficial ? (
              <Image
                source={badge.logo}
                style={{ width: 14, height: 14, marginRight: 5 }}
                resizeMode="contain"
              />
            ) : (
              <Ionicons name={badge.icon!} size={14} color={badge.color} style={{ marginRight: 4 }} />
            )}
            <Text style={[styles.methodText, { color: badge.color }]}>{badge.label}</Text>
          </View>
        </View>

        <Text style={styles.waiterText}>
          Cobrado por: {item.waiter_name || 'Cajero'}{' '}
          {item.customer_name ? `• Cliente: ${item.customer_name}` : ''}
        </Text>

        <View style={styles.itemsSummary}>
          <Text style={styles.itemsSummaryText} numberOfLines={1}>
            {itemsList.map((it: any) => `${it.quantity}x ${it.title}`).join(', ')}
          </Text>
        </View>

        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.receiptId}>Ticket #{String(item.id).substring(0, 8)}</Text>
            <Text style={styles.totalAmount}>S/ {Number(item.total || 0).toFixed(2)}</Text>
          </View>

          <TouchableOpacity
            style={styles.viewTicketBtn}
            onPress={() => {
              const itemsList = Array.isArray(item.items) ? item.items : [];
              const t: TicketData = {
                orderId: String(item.id),
                restaurantName: user?.restaurantName || 'QUEBRAVAZO! RESTOBAR',
                restaurantRuc: '10410018531',
                tableNumber: item.table_number,
                orderType: item.order_type || 'mesa',
                waiterName: item.waiter_name || 'Personal',
                customerName: item.customer_name || 'Cliente General',
                customerDoc: item.customer_doc,
                docType: item.invoice_type || 'NOTA DE VENTA',
                paymentMethod: (item.payment_method || 'efectivo').toUpperCase(),
                createdAt: item.created_at || new Date().toISOString(),
                items: itemsList.map((it: any) => ({
                  title: it.title,
                  price: Number(it.price) || 0,
                  quantity: Number(it.quantity) || 1,
                  notes: it.notes,
                })),
                subtotal: Number(item.subtotal || item.total || 0),
                total: Number(item.total || 0),
                cashReceived: Number(item.cash_received || item.total || 0),
                vuelto: Number(item.change_amount || 0),
              };
              setSelectedTicket(t);
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="receipt-outline" size={14} color="#f59e0b" style={{ marginRight: 4 }} />
            <Text style={styles.viewTicketBtnText}>Ver Ticket</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={`${orders.length} Ventas registradas`}
        statusColor="#10b981"
        centerTitle="Historial del Turno"
        rightBadge={`S/ ${totals.total.toFixed(2)}`}
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {/* Resumen del Turno */}
      <View style={styles.summaryBar}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Total Turno</Text>
          <Text style={[styles.summaryAmount, { color: '#10b981' }]}>
            S/ {totals.total.toFixed(2)}
          </Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Efectivo</Text>
          <Text style={styles.summaryAmount}>S/ {totals.efectivo.toFixed(2)}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Digital / Yape</Text>
          <Text style={styles.summaryAmount}>S/ {totals.digital.toFixed(2)}</Text>
        </View>
      </View>

      {/* Filtro por Método de Pago */}
      <View style={styles.filterRow}>
        {(['all', 'efectivo', 'yape', 'tarjeta'] as const).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.filterChip, filterMethod === m && styles.filterChipActive]}
            onPress={() => setFilterMethod(m)}
          >
            <Text
              style={[styles.filterChipText, filterMethod === m && styles.filterChipTextActive]}
            >
              {m === 'all' ? 'Todos' : m.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando historial de ventas...</Text>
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
              <Ionicons name="receipt-outline" size={54} color="#52525b" />
              <Text style={styles.emptyTitle}>Sin ventas en este turno</Text>
              <Text style={styles.emptySub}>
                Las ventas cobradas durante el turno activo se listarán aquí para arqueo.
              </Text>
            </View>
          }
        />
      )}

      {selectedTicket && (
        <TicketModal
          visible={Boolean(selectedTicket)}
          ticketData={selectedTicket}
          onClose={() => setSelectedTicket(null)}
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
  summaryBar: {
    flexDirection: 'row',
    backgroundColor: '#121215',
    margin: 12,
    marginBottom: 8,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    color: '#a1a1aa',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  summaryAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: '#fafafa',
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#27272a',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  filterChipActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: '#f59e0b',
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  filterChipTextActive: {
    color: '#f59e0b',
  },
  listContainer: {
    padding: 12,
    paddingBottom: 40,
  },
  orderCard: {
    backgroundColor: '#18181b',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  targetInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  targetTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fafafa',
  },
  orderTime: {
    fontSize: 11,
    color: '#71717a',
    marginLeft: 8,
  },
  methodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: '#121215',
  },
  methodText: {
    fontSize: 10,
    fontWeight: '800',
  },
  waiterText: {
    fontSize: 11,
    color: '#a1a1aa',
    marginBottom: 6,
  },
  itemsSummary: {
    paddingVertical: 6,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#27272a',
    marginBottom: 8,
  },
  itemsSummaryText: {
    fontSize: 12,
    color: '#d4d4d8',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptId: {
    fontSize: 11,
    color: '#71717a',
  },
  totalAmount: {
    fontSize: 17,
    fontWeight: '900',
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
  viewTicketBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  viewTicketBtnText: {
    color: '#f59e0b',
    fontSize: 12,
    fontWeight: '800',
  },
});
