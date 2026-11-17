import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { MinimalHeader } from '../../components/MinimalHeader';

export const SuperAdminOverviewScreen = ({ navigation }: any) => {
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setErrorMsg(null);
      const data = await RestaurantApi.getSuperAdminOverview();
      setMetrics(data);
    } catch (err: any) {
      console.warn('Error al cargar métricas de superadmin:', err);
      setErrorMsg(err?.message || 'No se pudieron cargar las métricas globales');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const formatCurrency = (val: number | string | undefined) => {
    const num = Number(val) || 0;
    return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText="Super Admin"
        statusColor="#f59e0b"
        centerTitle="Métricas Globales SaaS"
        rightIcon="refresh-outline"
        onRightPress={onRefresh}
      />

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando métricas globales...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#f59e0b"
              colors={['#f59e0b']}
            />
          }
        >
          {/* Banner de Super Administrador */}
          <View style={styles.adminBanner}>
            <View style={styles.adminAvatar}>
              <Ionicons name="shield-checkmark" size={24} color="#f59e0b" />
            </View>
            <View style={styles.adminInfo}>
              <Text style={styles.adminName}>{user?.name || 'Super Administrador'}</Text>
              <Text style={styles.adminEmail}>{user?.email || 'superadmin@komi.app'}</Text>
              <View style={styles.adminBadge}>
                <Text style={styles.adminBadgeText}>ACCESO ROOT SAAS</Text>
              </View>
            </View>
          </View>

          {/* Banner de Error si falla la carga */}
          {errorMsg ? (
            <View style={{ backgroundColor: '#7f1d1d30', borderWidth: 1, borderColor: '#ef444460', borderRadius: 12, padding: 14, marginBottom: 16 }}>
              <Text style={{ color: '#fca5a5', fontSize: 13, fontWeight: '700', marginBottom: 4 }}>
                No se pudieron cargar los datos
              </Text>
              <Text style={{ color: '#fecaca', fontSize: 12, marginBottom: 10 }}>{errorMsg}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={onRefresh}
                  style={{ backgroundColor: '#f59e0b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                >
                  <Text style={{ color: '#09090b', fontSize: 12, fontWeight: '800' }}>Reintentar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={logout}
                  style={{ backgroundColor: '#27272a', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                >
                  <Text style={{ color: '#fafafa', fontSize: 12, fontWeight: '700' }}>Reiniciar Sesión</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* Tarjetas de Métricas Principales */}
          <View style={styles.sectionHeader}>
            <Ionicons name="stats-chart-outline" size={18} color="#f59e0b" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Métricas en Tiempo Real</Text>
          </View>

          <View style={styles.grid}>
            {/* Cuentas Totales */}
            <View style={styles.card}>
              <View style={[styles.iconBox, { backgroundColor: '#1e3a8a25' }]}>
                <Ionicons name="business-outline" size={22} color="#3b82f6" />
              </View>
              <Text style={styles.cardLabel}>Cuentas SaaS</Text>
              <Text style={styles.cardValue}>{metrics?.totalAccounts ?? 0}</Text>
              <Text style={styles.cardSub}>
                {metrics?.activeSubscriptions ?? 0} suscripciones activas
              </Text>
            </View>

            {/* MRR Recurrente */}
            <View style={styles.card}>
              <View style={[styles.iconBox, { backgroundColor: '#14532d25' }]}>
                <Ionicons name="cash-outline" size={22} color="#22c55e" />
              </View>
              <Text style={styles.cardLabel}>MRR Mensual</Text>
              <Text style={[styles.cardValue, { color: '#22c55e' }]}>
                {formatCurrency(metrics?.mrr)}
              </Text>
              <Text style={styles.cardSub}>Ingreso recurrente activo</Text>
            </View>

            {/* GMV Ventas Plataforma */}
            <View style={styles.card}>
              <View style={[styles.iconBox, { backgroundColor: '#78350f25' }]}>
                <Ionicons name="trending-up-outline" size={22} color="#f59e0b" />
              </View>
              <Text style={styles.cardLabel}>GMV Facturado</Text>
              <Text style={styles.cardValue}>
                {formatCurrency(metrics?.totalProcessedSales)}
              </Text>
              <Text style={styles.cardSub}>Ventas procesadas</Text>
            </View>

            {/* Usuarios Totales */}
            <View style={styles.card}>
              <View style={[styles.iconBox, { backgroundColor: '#581c8725' }]}>
                <Ionicons name="people-outline" size={22} color="#a855f7" />
              </View>
              <Text style={styles.cardLabel}>Usuarios Totales</Text>
              <Text style={styles.cardValue}>{metrics?.totalUsers ?? 0}</Text>
              <Text style={styles.cardSub}>Mozos, chefs, dueños</Text>
            </View>
          </View>

          {/* Alerta de Pagos Pendientes si existen */}
          {Number(metrics?.pendingApprovalsCount || 0) > 0 && (
            <TouchableOpacity
              style={styles.pendingAlertCard}
              onPress={() => navigation?.navigate('SuperAdminSubscriptions')}
              activeOpacity={0.8}
            >
              <View style={styles.pendingAlertLeft}>
                <Ionicons name="alert-circle" size={24} color="#f59e0b" />
                <View style={{ marginLeft: 12 }}>
                  <Text style={styles.pendingAlertTitle}>
                    {metrics.pendingApprovalsCount} Pagos Pendientes
                  </Text>
                  <Text style={styles.pendingAlertDesc}>
                    Revisa los vouchers para aprobar suscripciones
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#71717a" />
            </TouchableOpacity>
          )}

          {/* Accesos Rápidos */}
          <View style={styles.sectionHeader}>
            <Ionicons name="apps-outline" size={18} color="#f59e0b" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Acciones Rápidas</Text>
          </View>

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => navigation?.navigate('SuperAdminAccounts')}
            activeOpacity={0.7}
          >
            <View style={styles.actionRowLeft}>
              <View style={[styles.actionIconBox, { backgroundColor: '#3b82f620' }]}>
                <Ionicons name="restaurant-outline" size={20} color="#3b82f6" />
              </View>
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={styles.actionTitle}>Gestionar Restaurantes</Text>
                <Text style={styles.actionDesc}>
                  Buscar cuentas, inspeccionar métricas y entrar como Dueño
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#71717a" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => navigation?.navigate('SuperAdminSubscriptions')}
            activeOpacity={0.7}
          >
            <View style={styles.actionRowLeft}>
              <View style={[styles.actionIconBox, { backgroundColor: '#22c55e20' }]}>
                <Ionicons name="card-outline" size={20} color="#22c55e" />
              </View>
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={styles.actionTitle}>Suscripciones y Cobranzas</Text>
                <Text style={styles.actionDesc}>
                  Planes vigentes, vencimientos y estado de facturación
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#71717a" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionRow, { borderColor: '#ef444430' }]}
            onPress={logout}
            activeOpacity={0.7}
          >
            <View style={styles.actionRowLeft}>
              <View style={[styles.actionIconBox, { backgroundColor: '#ef444420' }]}>
                <Ionicons name="log-out-outline" size={20} color="#ef4444" />
              </View>
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={[styles.actionTitle, { color: '#ef4444' }]}>Cerrar Sesión</Text>
                <Text style={styles.actionDesc}>Salir de la cuenta de Super Administrador</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#71717a" />
          </TouchableOpacity>
        </ScrollView>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  adminBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f59e0b40',
    marginBottom: 20,
  },
  adminAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f59e0b15',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f59e0b60',
  },
  adminInfo: {
    marginLeft: 14,
    flex: 1,
  },
  adminName: {
    color: '#fafafa',
    fontSize: 16,
    fontWeight: '800',
  },
  adminEmail: {
    color: '#a1a1aa',
    fontSize: 13,
    marginTop: 2,
  },
  adminBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#f59e0b25',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 6,
  },
  adminBadgeText: {
    color: '#f59e0b',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
  },
  sectionTitle: {
    color: '#fafafa',
    fontSize: 15,
    fontWeight: '800',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  card: {
    width: '48%',
    backgroundColor: '#121215',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardLabel: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '600',
  },
  cardValue: {
    color: '#fafafa',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 4,
  },
  cardSub: {
    color: '#71717a',
    fontSize: 11,
    marginTop: 4,
  },
  pendingAlertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f59e0b15',
    borderWidth: 1,
    borderColor: '#f59e0b60',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
  },
  pendingAlertLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pendingAlertTitle: {
    color: '#f59e0b',
    fontSize: 14,
    fontWeight: '800',
  },
  pendingAlertDesc: {
    color: '#d4d4d8',
    fontSize: 12,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  actionRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  actionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTitle: {
    color: '#fafafa',
    fontSize: 14,
    fontWeight: '700',
  },
  actionDesc: {
    color: '#71717a',
    fontSize: 12,
    marginTop: 2,
    paddingRight: 10,
  },
});
