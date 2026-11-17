import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { supabase } from '../../config/supabase';
import { MinimalHeader } from '../../components/MinimalHeader';

export const OwnerDashboardScreen = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState({
    totalSold: 0,
    cashInHand: 0,
    digitalSales: 0,
    averageTicket: 0,
    attendedOrdersCount: 0,
    uniqueTablesCount: 0,
  });

  const restaurantId = user?.restaurantId || '';

  const loadMetrics = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const data = await RestaurantApi.getTodaySalesMetrics(restaurantId);
      setMetrics(data);
    } catch (e) {
      console.warn('Error loading owner dashboard metrics:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  // Suscripción en tiempo real a ventas
  useEffect(() => {
    if (!restaurantId) return;

    const channel = supabase
      .channel(`realtime-owner-metrics-${restaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'waiter_orders',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => {
          loadMetrics();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId, loadMetrics]);

  const onRefresh = () => {
    setRefreshing(true);
    loadMetrics();
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText="Modo Gerencial"
        statusColor="#10b981"
        centerTitle={user?.restaurantName || 'Mi Negocio'}
        rightBadge="En Vivo"
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Calculando métricas de hoy...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.scrollContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#f59e0b"
              colors={['#f59e0b']}
            />
          }
        >
          {/* Tarjeta Principal: Total Vendido Hoy */}
          <View style={styles.heroCard}>
            <View style={styles.heroCardTop}>
              <View>
                <Text style={styles.heroLabel}>TOTAL VENDIDO HOY</Text>
                <Text style={styles.heroAmount}>S/ {metrics.totalSold.toFixed(2)}</Text>
              </View>
              <View style={styles.heroIconCircle}>
                <Ionicons name="trending-up" size={28} color="#10b981" />
              </View>
            </View>
            <Text style={styles.heroSub}>
              Cierre proyectado acumulado en base a comandas cobradas hoy.
            </Text>
          </View>

          {/* Grilla de Métricas Secundarias */}
          <View style={styles.metricsGrid}>
            {/* Efectivo en Mano */}
            <View style={styles.metricCard}>
              <View style={styles.metricCardTop}>
                <Text style={styles.metricCardTitle}>Efectivo en Mano</Text>
                <Ionicons name="cash-outline" size={18} color="#10b981" />
              </View>
              <Text style={[styles.metricValue, { color: '#10b981' }]}>
                S/ {metrics.cashInHand.toFixed(2)}
              </Text>
              <Text style={styles.metricSub}>Billetes y monedas en gaveta</Text>
            </View>

            {/* Cobros Digitales (Yape / Plin / Tarjeta) */}
            <View style={styles.metricCard}>
              <View style={styles.metricCardTop}>
                <Text style={styles.metricCardTitle}>Cobros Digitales</Text>
                <Ionicons name="phone-portrait-outline" size={18} color="#8b5cf6" />
              </View>
              <Text style={[styles.metricValue, { color: '#a78bfa' }]}>
                S/ {metrics.digitalSales.toFixed(2)}
              </Text>
              <Text style={styles.metricSub}>Yape, Plin y tarjetas</Text>
            </View>

            {/* Ticket Promedio */}
            <View style={styles.metricCard}>
              <View style={styles.metricCardTop}>
                <Text style={styles.metricCardTitle}>Ticket Promedio</Text>
                <Ionicons name="receipt-outline" size={18} color="#f59e0b" />
              </View>
              <Text style={[styles.metricValue, { color: '#fbbf24' }]}>
                S/ {metrics.averageTicket.toFixed(2)}
              </Text>
              <Text style={styles.metricSub}>Gasto promedio por orden</Text>
            </View>

            {/* Cantidad de Mesas Atendidas */}
            <View style={styles.metricCard}>
              <View style={styles.metricCardTop}>
                <Text style={styles.metricCardTitle}>Mesas / Comandas</Text>
                <Ionicons name="restaurant-outline" size={18} color="#3b82f6" />
              </View>
              <Text style={[styles.metricValue, { color: '#60a5fa' }]}>
                {metrics.attendedOrdersCount}
              </Text>
              <Text style={styles.metricSub}>
                {metrics.uniqueTablesCount} mesas distintas
              </Text>
            </View>
          </View>

          {/* Banner Informativo */}
          <View style={styles.infoBanner}>
            <Ionicons name="shield-checkmark-outline" size={20} color="#f59e0b" style={{ marginRight: 10 }} />
            <Text style={styles.infoBannerText}>
              Modo Gerencial: Vista optimizada para monitoreo del negocio sin interferir en la operación de cocina o salón.
            </Text>
          </View>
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
  content: {
    flex: 1,
  },
  scrollContainer: {
    padding: 14,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: '#121215',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  heroCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#a1a1aa',
    letterSpacing: 1.2,
  },
  heroAmount: {
    fontSize: 34,
    fontWeight: '900',
    color: '#10b981',
    marginTop: 4,
  },
  heroIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroSub: {
    fontSize: 12,
    color: '#71717a',
    lineHeight: 18,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  metricCard: {
    width: '48.5%',
    backgroundColor: '#18181b',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    justifyContent: 'space-between',
    minHeight: 110,
  },
  metricCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#d4d4d8',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '900',
    marginTop: 8,
  },
  metricSub: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 4,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#a1a1aa',
    lineHeight: 18,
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
});
