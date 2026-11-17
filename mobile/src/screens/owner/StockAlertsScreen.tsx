import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { MinimalHeader } from '../../components/MinimalHeader';

export const StockAlertsScreen = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'out' | 'low'>('all');

  const restaurantId = user?.restaurantId || '';

  const loadStockAlerts = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const data = await RestaurantApi.getStockAlerts(restaurantId);
      setAlerts(data);
    } catch (e) {
      console.warn('Error loading stock alerts:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadStockAlerts();
  }, [loadStockAlerts]);

  const onRefresh = () => {
    setRefreshing(true);
    loadStockAlerts();
  };

  const outOfStockCount = alerts.filter((a) => a.isOutOfStock).length;
  const lowStockCount = alerts.filter((a) => a.isLowStock).length;

  const filteredAlerts = alerts.filter((item) => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'out' && item.isOutOfStock) ||
      (filter === 'low' && item.isLowStock);
    const matchesSearch =
      !searchQuery.trim() ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const renderStockItem = ({ item }: { item: any }) => {
    return (
      <View
        style={[
          styles.itemCard,
          item.isOutOfStock ? styles.itemCardOut : styles.itemCardLow,
        ]}
      >
        <View style={styles.itemLeft}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: item.isOutOfStock ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)' },
            ]}
          >
            <Ionicons
              name={item.isOutOfStock ? 'alert-circle' : 'warning-outline'}
              size={20}
              color={item.isOutOfStock ? '#ef4444' : '#f59e0b'}
            />
          </View>
          <View style={styles.itemInfo}>
            <Text style={styles.itemTitle}>{item.title}</Text>
            <Text style={styles.itemPrice}>Precio Venta: S/ {Number(item.price).toFixed(2)}</Text>
          </View>
        </View>

        <View
          style={[
            styles.stockBadge,
            { backgroundColor: item.isOutOfStock ? '#ef4444' : '#f59e0b' },
          ]}
        >
          <Text style={styles.stockBadgeText}>
            {item.isOutOfStock ? '0 UNID' : `${item.stock} UNID`}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={`${outOfStockCount} Agotados • ${lowStockCount} Bajos`}
        statusColor={outOfStockCount > 0 ? '#ef4444' : '#f59e0b'}
        centerTitle="Alertas de Stock"
        rightBadge={alerts.length > 0 ? `${alerts.length} Críticos` : 'Stock OK'}
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {/* Buscador Rápido */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color="#71717a" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar insumo o producto..."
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

      {/* Filtros */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterChipText, filter === 'all' && styles.filterTextActive]}>
            Todos ({alerts.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filter === 'out' && styles.filterChipOutActive]}
          onPress={() => setFilter('out')}
        >
          <View style={[styles.dot, { backgroundColor: '#ef4444' }]} />
          <Text style={[styles.filterChipText, filter === 'out' && styles.filterOutTextActive]}>
            Agotados ({outOfStockCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filter === 'low' && styles.filterChipLowActive]}
          onPress={() => setFilter('low')}
        >
          <View style={[styles.dot, { backgroundColor: '#f59e0b' }]} />
          <Text style={[styles.filterChipText, filter === 'low' && styles.filterLowTextActive]}>
            Por Agotarse ({lowStockCount})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Analizando inventario y existencias...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAlerts}
          keyExtractor={(item) => item.id}
          renderItem={renderStockItem}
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
              <Ionicons name="cube-outline" size={54} color="#10b981" />
              <Text style={styles.emptyTitle}>¡Inventario en Buen Estado!</Text>
              <Text style={styles.emptySub}>
                No hay productos con existencias críticas o agotadas en este momento.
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
  searchWrapper: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: '#09090b',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  searchInput: {
    flex: 1,
    color: '#fafafa',
    fontSize: 13,
    padding: 0,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: '#18181b',
    backgroundColor: '#09090b',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#18181b',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  filterChipActive: {
    backgroundColor: 'rgba(250, 250, 250, 0.1)',
    borderColor: '#fafafa',
  },
  filterChipOutActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: '#ef4444',
  },
  filterChipLowActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: '#f59e0b',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  filterTextActive: {
    color: '#fafafa',
  },
  filterOutTextActive: {
    color: '#ef4444',
  },
  filterLowTextActive: {
    color: '#f59e0b',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  listContainer: {
    padding: 12,
    paddingBottom: 40,
  },
  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
  },
  itemCardOut: {
    borderColor: 'rgba(239, 68, 68, 0.4)',
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
  },
  itemCardLow: {
    borderColor: 'rgba(245, 158, 11, 0.4)',
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fafafa',
  },
  itemPrice: {
    fontSize: 12,
    color: '#a1a1aa',
    marginTop: 2,
  },
  stockBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  stockBadgeText: {
    fontSize: 12,
    fontWeight: '900',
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
    fontSize: 17,
    fontWeight: '800',
    color: '#10b981',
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
