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
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { MinimalHeader } from '../../components/MinimalHeader';

export const ChefDispatchHistoryScreen = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const restaurantId = user?.restaurantId || '';

  const loadDispatched = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const data = await RestaurantApi.getChefDispatchedOrders(restaurantId);
      setOrders(data);
    } catch (err) {
      console.warn('Error loading dispatched orders:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadDispatched();
  }, [loadDispatched]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDispatched();
  };

  const handleReturnToKitchen = async (orderId: string) => {
    Alert.alert(
      'Devolver a Cocina',
      '¿Deseas devolver esta comanda al estado Al Fuego para continuar su preparación?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, Devolver',
          style: 'destructive',
          onPress: async () => {
            setActionLoadingId(orderId);
            try {
              await RestaurantApi.updateOrderStatus(orderId, 'preparing');
              loadDispatched();
            } catch (e: any) {
              Alert.alert('Error', e.message || 'No se pudo devolver la comanda');
            } finally {
              setActionLoadingId(null);
            }
          },
        },
      ]
    );
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => {
      const tableStr = String(o.table_number || '').toLowerCase();
      const waiterStr = String(o.waiter_name || '').toLowerCase();
      const clientStr = String(o.customer_name || '').toLowerCase();
      const typeStr = o.order_type === 'mesa' ? 'mesa' : 'para llevar';
      return (
        tableStr.includes(q) ||
        waiterStr.includes(q) ||
        clientStr.includes(q) ||
        typeStr.includes(q)
      );
    });
  }, [orders, searchQuery]);

  const renderOrderItem = ({ item }: { item: any }) => {
    const isTable = item.order_type === 'mesa';
    const itemsList = Array.isArray(item.items) ? item.items : [];
    const totalItemsCount = itemsList.reduce(
      (sum: number, it: any) => sum + (Number(it.quantity) || 1),
      0
    );
    const isActing = actionLoadingId === item.id;

    const formattedTime = item.created_at
      ? new Date(item.created_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '--:--';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.headerLeft}>
            <View style={styles.badgeLocation}>
              <Ionicons
                name={isTable ? 'restaurant' : 'bag-handle'}
                size={14}
                color="#f59e0b"
                style={{ marginRight: 5 }}
              />
              <Text style={styles.badgeLocationText}>
                {isTable ? `Mesa #${item.table_number || '-'}` : 'Para Llevar'}
              </Text>
            </View>
            <Text style={styles.timeText}>{formattedTime}</Text>
          </View>

          <View style={styles.statusBadge}>
            <Ionicons
              name="checkmark-done-circle"
              size={13}
              color="#10b981"
              style={{ marginRight: 4 }}
            />
            <Text style={styles.statusText}>DESPACHADO</Text>
          </View>
        </View>

        <Text style={styles.metaText}>
          Atendido por: {item.waiter_name || 'Personal'}
          {item.customer_name ? ` • Cliente: ${item.customer_name}` : ''}
        </Text>

        {/* Lista de Platos Despachados */}
        <View style={styles.itemsBox}>
          {itemsList.map((it: any, idx: number) => (
            <View key={idx} style={styles.itemRow}>
              <View style={styles.itemBullet}>
                <Ionicons name="checkmark" size={12} color="#10b981" />
              </View>
              <Text style={styles.itemTitle}>
                <Text style={styles.itemQty}>{it.quantity}x </Text>
                {it.title}
              </Text>
              {Boolean(it.notes) && (
                <Text style={styles.itemNotes}> ({it.notes})</Text>
              )}
            </View>
          ))}
        </View>

        {/* Footer con Total de Platos y Acción de Devolución */}
        <View style={styles.cardFooter}>
          <Text style={styles.itemsCountBadge}>
            {totalItemsCount} {totalItemsCount === 1 ? 'ítem' : 'ítems'}
          </Text>

          <TouchableOpacity
            style={styles.returnBtn}
            onPress={() => handleReturnToKitchen(item.id)}
            disabled={isActing}
            activeOpacity={0.8}
          >
            {isActing ? (
              <ActivityIndicator size="small" color="#f59e0b" />
            ) : (
              <>
                <Ionicons
                  name="arrow-undo-outline"
                  size={14}
                  color="#f59e0b"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.returnBtnText}>Devolver a Cocina</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={`${orders.length} Despachos`}
        statusColor="#10b981"
        centerTitle="Historial de Despachos"
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {/* Barra de Búsqueda Rápida */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={16} color="#71717a" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por mesa, mozo o cliente..."
          placeholderTextColor="#71717a"
          value={searchQuery}
          onChangeText={setSearchQuery}
          clearButtonMode="while-editing"
        />
        {Boolean(searchQuery) && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={16} color="#a1a1aa" />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando historial de despachos...</Text>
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
              <Ionicons name="restaurant-outline" size={54} color="#3f3f46" />
              <Text style={styles.emptyTitle}>Sin despachos recientes</Text>
              <Text style={styles.emptySub}>
                Las órdenes que marques como listas en el KDS se archivarán aquí para auditoría.
              </Text>
            </View>
          }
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    height: 42,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#fafafa',
    fontSize: 13,
  },
  listContainer: {
    padding: 12,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#121215',
    borderRadius: 18,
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  badgeLocationText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f59e0b',
  },
  timeText: {
    fontSize: 11,
    color: '#71717a',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10b981',
  },
  metaText: {
    fontSize: 11,
    color: '#a1a1aa',
    marginBottom: 8,
  },
  itemsBox: {
    backgroundColor: '#18181b',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
  },
  itemBullet: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  itemTitle: {
    fontSize: 13,
    color: '#fafafa',
    fontWeight: '600',
  },
  itemQty: {
    color: '#f59e0b',
    fontWeight: '800',
  },
  itemNotes: {
    fontSize: 11,
    color: '#f59e0b',
    fontStyle: 'italic',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  itemsCountBadge: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '700',
  },
  returnBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  returnBtnText: {
    color: '#f59e0b',
    fontSize: 12,
    fontWeight: '700',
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
});
