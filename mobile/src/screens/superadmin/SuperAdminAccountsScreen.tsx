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
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { MinimalHeader } from '../../components/MinimalHeader';

interface AccountItem {
  id: string;
  name: string;
  slug: string;
  ruc?: string;
  planName?: string;
  status: 'active' | 'suspended' | 'trial' | 'canceled';
  ownerName?: string;
  ownerEmail?: string;
  phone?: string;
  salesCount?: number;
  totalRevenue?: number;
  productsCount?: number;
}

export const SuperAdminAccountsScreen = () => {
  const { enterRestaurantAsOwner, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'trial' | 'suspended'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    try {
      setErrorMsg(null);
      const data = await RestaurantApi.getSuperAdminAccounts();
      setAccounts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.warn('Error al cargar cuentas de superadmin:', err);
      setErrorMsg(err?.message || 'No se pudieron cargar las cuentas');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAccounts();
  };

  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        (acc.name && acc.name.toLowerCase().includes(query)) ||
        (acc.slug && acc.slug.toLowerCase().includes(query)) ||
        (acc.ruc && acc.ruc.includes(query)) ||
        (acc.ownerName && acc.ownerName.toLowerCase().includes(query)) ||
        (acc.ownerEmail && acc.ownerEmail.toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && acc.status === 'active') ||
        (statusFilter === 'trial' && acc.status === 'trial') ||
        (statusFilter === 'suspended' && (acc.status === 'suspended' || acc.status === 'canceled'));

      return matchesSearch && matchesStatus;
    });
  }, [accounts, searchQuery, statusFilter]);

  const handleImpersonate = (item: AccountItem) => {
    Alert.alert(
      'Ingresar como Dueño',
      `¿Deseas acceder a la administración completa de "${item.name}"? Podrás gestionar cartas, mesas, ventas y arqueos. Podrás regresar al panel Super Admin en cualquier momento desde tu Perfil.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Ingresar',
          style: 'default',
          onPress: async () => {
            try {
              await enterRestaurantAsOwner(item.id, item.slug, item.name);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'No se pudo ingresar al restaurante');
            }
          },
        },
      ]
    );
  };

  const formatCurrency = (val: number | string | undefined) => {
    const num = Number(val) || 0;
    return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return { label: 'Activo', bg: '#14532d30', text: '#22c55e', border: '#22c55e60' };
      case 'trial':
        return { label: 'Prueba', bg: '#1e3a8a30', text: '#3b82f6', border: '#3b82f660' };
      case 'suspended':
      case 'canceled':
        return { label: 'Suspendido', bg: '#7f1d1d30', text: '#ef4444', border: '#ef444460' };
      default:
        return { label: status, bg: '#27272a', text: '#a1a1aa', border: '#3f3f46' };
    }
  };

  const renderItem = ({ item }: { item: AccountItem }) => {
    const badge = getStatusBadge(item.status);

    return (
      <View style={styles.accountCard}>
        {/* Cabecera Tarjeta */}
        <View style={styles.cardHeader}>
          <View style={styles.titleArea}>
            <Text style={styles.accountName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.accountSlug}>@{item.slug}</Text>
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

        {/* Detalles Cuenta */}
        <View style={styles.cardDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="pricetag-outline" size={14} color="#f59e0b" style={{ marginRight: 6 }} />
            <Text style={styles.detailLabel}>Plan:</Text>
            <Text style={styles.detailValue}>{item.planName || 'Plan Estándar'}</Text>
          </View>

          {item.ruc ? (
            <View style={styles.detailRow}>
              <Ionicons name="document-text-outline" size={14} color="#71717a" style={{ marginRight: 6 }} />
              <Text style={styles.detailLabel}>RUC:</Text>
              <Text style={styles.detailValue}>{item.ruc}</Text>
            </View>
          ) : null}

          {item.ownerName ? (
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color="#71717a" style={{ marginRight: 6 }} />
              <Text style={styles.detailLabel}>Dueño:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {item.ownerName} {item.ownerEmail ? `(${item.ownerEmail})` : ''}
              </Text>
            </View>
          ) : null}

          {item.phone ? (
            <View style={styles.detailRow}>
              <Ionicons name="call-outline" size={14} color="#71717a" style={{ marginRight: 6 }} />
              <Text style={styles.detailLabel}>Teléfono:</Text>
              <Text style={styles.detailValue}>{item.phone}</Text>
            </View>
          ) : null}
        </View>

        {/* Resumen Métricas */}
        <View style={styles.metricsRow}>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Total Facturado</Text>
            <Text style={[styles.metricValue, { color: '#22c55e' }]}>
              {formatCurrency(item.totalRevenue)}
            </Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Ventas</Text>
            <Text style={styles.metricValue}>{item.salesCount || 0}</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Platos</Text>
            <Text style={styles.metricValue}>{item.productsCount || 0}</Text>
          </View>
        </View>

        {/* Botón de Entrada como Dueño */}
        <TouchableOpacity
          style={styles.impersonateBtn}
          onPress={() => handleImpersonate(item)}
          activeOpacity={0.8}
        >
          <Ionicons name="enter-outline" size={18} color="#09090b" style={{ marginRight: 8 }} />
          <Text style={styles.impersonateBtnText}>Entrar como Dueño</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText="Restaurantes"
        statusColor="#f59e0b"
        centerTitle={`${filteredAccounts.length} cuentas`}
        rightIcon="refresh-outline"
        onRightPress={onRefresh}
      />

      {/* Barra de Búsqueda */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#71717a" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por restaurante, slug, RUC o email..."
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

      {/* Chips de Filtro */}
      <View style={styles.chipsRow}>
        <TouchableOpacity
          style={[styles.chip, statusFilter === 'all' && styles.chipActive]}
          onPress={() => setStatusFilter('all')}
        >
          <Text style={[styles.chipText, statusFilter === 'all' && styles.chipTextActive]}>
            Todas ({accounts.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, statusFilter === 'active' && styles.chipActive]}
          onPress={() => setStatusFilter('active')}
        >
          <Text style={[styles.chipText, statusFilter === 'active' && styles.chipTextActive]}>
            Activas ({accounts.filter((a) => a.status === 'active').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, statusFilter === 'trial' && styles.chipActive]}
          onPress={() => setStatusFilter('trial')}
        >
          <Text style={[styles.chipText, statusFilter === 'trial' && styles.chipTextActive]}>
            Prueba ({accounts.filter((a) => a.status === 'trial').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, statusFilter === 'suspended' && styles.chipActive]}
          onPress={() => setStatusFilter('suspended')}
        >
          <Text style={[styles.chipText, statusFilter === 'suspended' && styles.chipTextActive]}>
            Suspendidas (
            {accounts.filter((a) => a.status === 'suspended' || a.status === 'canceled').length}
            )
          </Text>
        </TouchableOpacity>
      </View>

      {/* Lista de Cuentas */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando cuentas registradas...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAccounts}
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
              <Ionicons name={errorMsg ? 'alert-circle-outline' : 'business-outline'} size={48} color={errorMsg ? '#ef4444' : '#3f3f46'} />
              <Text style={styles.emptyTitle}>
                {errorMsg ? 'Error al cargar cuentas' : 'No se encontraron cuentas'}
              </Text>
              <Text style={styles.emptySub}>
                {errorMsg || 'Intenta con otros términos de búsqueda o filtros'}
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
    gap: 14,
  },
  accountCard: {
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
  accountSlug: {
    color: '#71717a',
    fontSize: 12,
    marginTop: 2,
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
  cardDetails: {
    backgroundColor: '#18181b',
    borderRadius: 10,
    padding: 10,
    gap: 6,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailLabel: {
    color: '#71717a',
    fontSize: 12,
    marginRight: 6,
  },
  detailValue: {
    color: '#d4d4d8',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#18181b80',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricLabel: {
    color: '#71717a',
    fontSize: 10,
    fontWeight: '600',
  },
  metricValue: {
    color: '#fafafa',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#27272a',
  },
  impersonateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f59e0b',
    borderRadius: 10,
    paddingVertical: 12,
  },
  impersonateBtnText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: '800',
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
