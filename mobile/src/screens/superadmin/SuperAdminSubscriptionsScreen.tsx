import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { MinimalHeader } from '../../components/MinimalHeader';

interface SubscriptionItem {
  id: string;
  accountId: string;
  accountName: string;
  planId: string;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  price: number;
  status: 'active' | 'expired' | 'paused' | 'canceled' | 'trial';
  startDate?: string;
  nextBillingDate?: string;
  autoRenew?: boolean;
}

export const SuperAdminSubscriptionsScreen = () => {
  const { logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'trial' | 'expired'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSubscriptions = useCallback(async () => {
    try {
      setErrorMsg(null);
      const data = await RestaurantApi.getSuperAdminSubscriptions();
      setSubscriptions(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.warn('Error al cargar suscripciones de superadmin:', err);
      setErrorMsg(err?.message || 'No se pudieron cargar las suscripciones');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  const onRefresh = () => {
    setRefreshing(true);
    loadSubscriptions();
  };

  const filteredSubs = useMemo(() => {
    return subscriptions.filter((sub) => {
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        (sub.accountName && sub.accountName.toLowerCase().includes(query)) ||
        (sub.planName && sub.planName.toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && sub.status === 'active') ||
        (statusFilter === 'trial' && sub.status === 'trial') ||
        (statusFilter === 'expired' && (sub.status === 'expired' || sub.status === 'canceled'));

      return matchesSearch && matchesStatus;
    });
  }, [subscriptions, searchQuery, statusFilter]);

  const formatCurrency = (val: number | string | undefined) => {
    const num = Number(val) || 0;
    return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Sin fecha';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return { label: 'Activa', bg: '#14532d30', text: '#22c55e', border: '#22c55e60' };
      case 'trial':
        return { label: 'Prueba', bg: '#1e3a8a30', text: '#3b82f6', border: '#3b82f660' };
      case 'expired':
      case 'canceled':
        return { label: 'Vencida', bg: '#7f1d1d30', text: '#ef4444', border: '#ef444460' };
      default:
        return { label: status, bg: '#27272a', text: '#a1a1aa', border: '#3f3f46' };
    }
  };

  const renderItem = ({ item }: { item: SubscriptionItem }) => {
    const badge = getStatusBadge(item.status);

    return (
      <View style={styles.subCard}>
        <View style={styles.cardHeader}>
          <View style={styles.titleArea}>
            <Text style={styles.accountName} numberOfLines={1}>
              {item.accountName || 'Restaurante'}
            </Text>
            <View style={styles.planBadge}>
              <Ionicons name="pricetag-outline" size={12} color="#f59e0b" style={{ marginRight: 4 }} />
              <Text style={styles.planBadgeText}>{item.planName || 'Plan Estándar'}</Text>
            </View>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: badge.bg, borderColor: badge.border },
            ]}
          >
            <Text style={[styles.statusText, { color: badge.text }]}>{badge.label}</Text>
          </View>
        </View>

        <View style={styles.detailsBox}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Monto de Cuota:</Text>
            <Text style={styles.priceValue}>
              {formatCurrency(item.price)}
              <Text style={styles.cycleText}>
                {' '}
                / {item.billingCycle === 'annual' ? 'año' : 'mes'}
              </Text>
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Próxima Renovación:</Text>
            <Text style={styles.dateValue}>{formatDate(item.nextBillingDate)}</Text>
          </View>

          {item.startDate ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Fecha de Inicio:</Text>
              <Text style={styles.subDateValue}>{formatDate(item.startDate)}</Text>
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText="Suscripciones"
        statusColor="#f59e0b"
        centerTitle={`${filteredSubs.length} planes`}
        rightIcon="refresh-outline"
        onRightPress={onRefresh}
      />

      {/* Buscador */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#71717a" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por restaurante o plan..."
            placeholderTextColor="#71717a"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#71717a" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filtros */}
      <View style={styles.chipsRow}>
        <TouchableOpacity
          style={[styles.chip, statusFilter === 'all' && styles.chipActive]}
          onPress={() => setStatusFilter('all')}
        >
          <Text style={[styles.chipText, statusFilter === 'all' && styles.chipTextActive]}>
            Todas ({subscriptions.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, statusFilter === 'active' && styles.chipActive]}
          onPress={() => setStatusFilter('active')}
        >
          <Text style={[styles.chipText, statusFilter === 'active' && styles.chipTextActive]}>
            Activas ({subscriptions.filter((s) => s.status === 'active').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, statusFilter === 'trial' && styles.chipActive]}
          onPress={() => setStatusFilter('trial')}
        >
          <Text style={[styles.chipText, statusFilter === 'trial' && styles.chipTextActive]}>
            Prueba ({subscriptions.filter((s) => s.status === 'trial').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, statusFilter === 'expired' && styles.chipActive]}
          onPress={() => setStatusFilter('expired')}
        >
          <Text style={[styles.chipText, statusFilter === 'expired' && styles.chipTextActive]}>
            Vencidas (
            {subscriptions.filter((s) => s.status === 'expired' || s.status === 'canceled').length}
            )
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando suscripciones...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredSubs}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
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
              <Ionicons name={errorMsg ? 'alert-circle-outline' : 'card-outline'} size={48} color={errorMsg ? '#ef4444' : '#3f3f46'} />
              <Text style={styles.emptyTitle}>
                {errorMsg ? 'Error al cargar suscripciones' : 'No se encontraron suscripciones'}
              </Text>
              <Text style={styles.emptySub}>
                {errorMsg || 'No hay registros con los filtros seleccionados'}
              </Text>
              {errorMsg ? (
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <TouchableOpacity
                    onPress={onRefresh}
                    style={{ backgroundColor: '#f59e0b', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 }}
                  >
                    <Text style={{ color: '#09090b', fontSize: 12, fontWeight: '800' }}>Reintentar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={logout}
                    style={{ backgroundColor: '#27272a', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 }}
                  >
                    <Text style={{ color: '#fafafa', fontSize: 12, fontWeight: '700' }}>Reiniciar Sesión</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#a1a1aa',
    fontSize: 14,
    marginTop: 12,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: '#fafafa',
    fontSize: 14,
  },
  chipsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  chipActive: {
    backgroundColor: '#f59e0b20',
    borderColor: '#f59e0b',
  },
  chipText: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#f59e0b',
    fontWeight: '800',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  subCard: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 14,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleArea: {
    flex: 1,
    marginRight: 10,
  },
  accountName: {
    color: '#fafafa',
    fontSize: 16,
    fontWeight: '800',
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f59e0b15',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  planBadgeText: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  detailsBox: {
    backgroundColor: '#18181b',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    color: '#71717a',
    fontSize: 12,
  },
  priceValue: {
    color: '#22c55e',
    fontSize: 14,
    fontWeight: '800',
  },
  cycleText: {
    color: '#71717a',
    fontSize: 11,
    fontWeight: '400',
  },
  dateValue: {
    color: '#fafafa',
    fontSize: 13,
    fontWeight: '700',
  },
  subDateValue: {
    color: '#a1a1aa',
    fontSize: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    color: '#fafafa',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySub: {
    color: '#71717a',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
});
