import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Vibration,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { RestaurantApi } from '../../services/api';
import { subscribeOps } from '../../services/realtime';
import { triggerStaffAlert } from '../../utils/sound';
import { MinimalHeader } from '../../components/MinimalHeader';

type TabMode = 'all' | 'pending' | 'preparing' | 'served';

interface ChefOrdersScreenProps {
  route?: any;
  navigation?: any;
  mode?: TabMode;
}

// Clasificación de ítems que van a cocina vs despacho directo (bebidas/bar)
function isKitchenItem(item: any): boolean {
  if (item?.skip_kitchen === true) return false;
  const isDirectDispatch = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
    String(item?.title || '')
  );
  return !isDirectDispatch;
}

export const ChefOrdersScreen: React.FC<ChefOrdersScreenProps> = ({
  route,
  navigation,
  mode: propMode,
}) => {
  const { user } = useAuth();
  const initialMode: TabMode =
    propMode || route?.params?.initialMode || route?.params?.mode || 'all';

  const [activeTab, setActiveTab] = useState<TabMode>(initialMode);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [newOrderNotice, setNewOrderNotice] = useState<string | null>(null);

  const prevOrderIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true);

  // Actualizar temporizador de minutos cada 20 segundos
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 20000);
    return () => clearInterval(timer);
  }, []);

  // Carga de órdenes desde el backend
  const loadOrders = useCallback(async (isSilent = false) => {
    if (!isSilent && orders.length === 0) {
      setLoading(true);
    }

    try {
      const fetched = await RestaurantApi.getChefOrders(user?.restaurantId);
      const list = Array.isArray(fetched) ? fetched : [];

      // Detección de órdenes nuevas para disparar alerta sonora y vibración al cocinero
      if (!isFirstLoadRef.current) {
        const newlyArrived = list.filter(
          (o) =>
            !prevOrderIdsRef.current.has(o.id) &&
            (o.status === 'pending' || o.status === 'confirmed')
        );

        if (newlyArrived.length > 0 && soundEnabled) {
          const target = newlyArrived[0];
          const targetText =
            target.order_type === 'mesa'
              ? `Mesa #${target.table_number || '?'}`
              : 'Para Llevar';
          triggerStaffAlert(
            'Nueva Comanda',
            `${targetText} acaba de ingresar a cocina`,
            'new_order',
            String(target.table_number || '')
          );
          setNewOrderNotice(`Nueva Comanda: ${targetText}`);
          setTimeout(() => setNewOrderNotice(null), 6000);
        }
      }

      isFirstLoadRef.current = false;
      list.forEach((o) => prevOrderIdsRef.current.add(o.id));
      setOrders(list);
    } catch (err) {
      console.warn('Error al sincronizar comandas de cocina:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.restaurantId, soundEnabled, orders.length]);

  // Suscripción Realtime unificada (WebSocket Broadcast + Postgres Changes)
  useEffect(() => {
    if (!user?.restaurantId) return;

    const unsubscribe = subscribeOps(user?.storeSlug, user?.restaurantId, (payload: any) => {
      if (
        payload.eventType === 'order_created' ||
        payload.status === 'pending' ||
        payload.status === 'confirmed'
      ) {
        const targetText =
          payload.orderType === 'mesa' || payload.tableNumber
            ? `Mesa #${payload.tableNumber || '?'}`
            : 'Para Llevar';
        if (soundEnabled) {
          triggerStaffAlert(
            'Nueva Comanda',
            `${targetText} acaba de ingresar`,
            'new_order',
            String(payload.tableNumber || '')
          );
        }
        setNewOrderNotice(`Nueva Comanda: ${targetText}`);
        setTimeout(() => setNewOrderNotice(null), 6000);
      }
      loadOrders(true);
    });

    return () => {
      unsubscribe();
    };
  }, [user?.restaurantId, user?.storeSlug, loadOrders, soundEnabled]);

  // Auto-polling secundario de respaldo cada 3.5s cuando la pantalla está activa
  useFocusEffect(
    useCallback(() => {
      loadOrders(false);
      const interval = setInterval(() => {
        loadOrders(true);
      }, 3500);
      return () => clearInterval(interval);
    }, [loadOrders])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders(false);
  };

  // Contadores para las pestañas
  const counts = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let served = 0;

    orders.forEach((o) => {
      if (o.status === 'cancelled' || o.archived) return;
      if (o.status === 'pending' || o.status === 'confirmed') {
        pending++;
      } else if (o.status === 'preparing') {
        preparing++;
      } else if (o.status === 'served') {
        served++;
      }
    });

    return {
      all: pending + preparing + served,
      pending,
      preparing,
      served,
    };
  }, [orders]);

  // Filtrado según la pestaña activa
  const filteredOrders = useMemo(() => {
    const valid = orders.filter((o) => !o.archived && o.status !== 'cancelled');

    // Ordenar: primero los más antiguos para atender en orden de llegada (FIFO)
    const sorted = [...valid].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    if (activeTab === 'all') return sorted;
    if (activeTab === 'pending') {
      return sorted.filter((o) => o.status === 'pending' || o.status === 'confirmed');
    }
    if (activeTab === 'preparing') {
      return sorted.filter((o) => o.status === 'preparing');
    }
    if (activeTab === 'served') {
      return sorted.filter((o) => o.status === 'served');
    }
    return sorted;
  }, [orders, activeTab]);

  // Acción 1: Iniciar Cocina (pending/confirmed -> preparing)
  const handleStartPreparing = async (orderId: string) => {
    setActionLoadingId(orderId);
    Vibration.vibrate(80);

    // Actualización optimista inmediata
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'preparing' } : o))
    );

    try {
      await RestaurantApi.updateOrderStatus(orderId, 'preparing');
      loadOrders(true);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo iniciar la cocina.');
      loadOrders(false);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Acción 2: Marcar Listo / Despachar (preparing -> served)
  const handleMarkReady = async (orderId: string) => {
    setActionLoadingId(orderId);
    Vibration.vibrate([0, 150, 80, 200]);

    const targetOrder = orders.find((o) => o.id === orderId);

    // Actualización optimista inmediata
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, status: 'served', updated_at: new Date().toISOString() }
          : o
      )
    );

    try {
      await RestaurantApi.updateOrderStatus(orderId, 'served');

      // Notificar a mozos
      if (targetOrder) {
        const tableLabel =
          targetOrder.order_type === 'mesa'
            ? `Mesa #${targetOrder.table_number || '?'}`
            : 'Para Llevar';
        triggerStaffAlert(
          'Platos Listos',
          `${tableLabel} listo para recoger y servir`,
          'order_ready',
          String(targetOrder.table_number || '')
        );
      }

      loadOrders(true);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo marcar como listo.');
      loadOrders(false);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Acción 3: Archivar Comanda Entregada (served -> completed)
  const handleArchiveOrder = async (orderId: string) => {
    setActionLoadingId(orderId);
    Vibration.vibrate(50);

    // Quitar optimista
    setOrders((prev) => prev.filter((o) => o.id !== orderId));

    try {
      await RestaurantApi.updateOrderStatus(orderId, 'completed');
      loadOrders(true);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo archivar la comanda.');
      loadOrders(false);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Acción 4: Devolver al Fuego (served -> preparing)
  const handleReturnToPreparing = async (orderId: string) => {
    setActionLoadingId(orderId);
    Vibration.vibrate(60);

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'preparing' } : o))
    );

    try {
      await RestaurantApi.updateOrderStatus(orderId, 'preparing');
      loadOrders(true);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo devolver la comanda.');
      loadOrders(false);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Acción 5: Tachar plato individual listo dentro de la comanda
  const handleToggleItemReady = async (orderId: string, itemIndex: number) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    if (order.status === 'pending' || order.status === 'confirmed') {
      Alert.alert(
        'Inicia la cocina primero',
        'Presiona "Iniciar Cocina" para comenzar a preparar y marcar los platos.'
      );
      return;
    }

    const currentItems = Array.isArray(order.items) ? [...order.items] : [];
    const targetItem = currentItems[itemIndex];
    if (!targetItem) return;

    targetItem.ready = !targetItem.ready;
    Vibration.vibrate(40);

    // Actualización optimista
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, items: currentItems } : o))
    );

    try {
      await RestaurantApi.updateOrderItems(orderId, currentItems);
    } catch {
      loadOrders(false);
    }
  };

  // Acción 6: Limpiar Pantalla Masivamente
  const handleClearOrders = () => {
    Alert.alert(
      'Limpiar Pantalla de Cocina',
      '¿Deseas archivar y limpiar las comandas ya despachadas de la pantalla?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Limpiar Todo',
          style: 'destructive',
          onPress: async () => {
            setClearing(true);
            try {
              await RestaurantApi.clearChefOrders(user?.restaurantId);
              loadOrders(false);
            } catch (err: any) {
              Alert.alert('Error', err.message || 'No se pudieron limpiar las comandas.');
            } finally {
              setClearing(false);
            }
          },
        },
      ]
    );
  };

  const getStopwatchInfo = (createdAt: string) => {
    const elapsedMinutes = Math.max(
      0,
      Math.floor((now - new Date(createdAt).getTime()) / 60000)
    );
    let color = '#10b981'; // < 10 min normal
    let label = `${elapsedMinutes} min`;

    if (elapsedMinutes > 20) {
      color = '#ef4444'; // > 20 min urgente
    } else if (elapsedMinutes >= 10) {
      color = '#f59e0b'; // 10 - 20 min precaución
    }

    return { elapsedMinutes, color, label };
  };

  const renderChefCard = ({ item }: { item: any }) => {
    const stopwatch = getStopwatchInfo(item.created_at);
    const rawItems = Array.isArray(item.items) ? item.items : [];
    const kitchenItems = rawItems.filter(isKitchenItem);
    const barItems = rawItems.filter((it: any) => !isKitchenItem(it));
    const isActionLoading = actionLoadingId === item.id;

    const isNew = item.status === 'pending' || item.status === 'confirmed';
    const isPreparing = item.status === 'preparing';
    const isServed = item.status === 'served';

    let cardBorderColor = '#27272a';
    if (isServed) {
      cardBorderColor = '#10b981';
    } else if (isPreparing) {
      cardBorderColor = '#f59e0b';
    } else {
      cardBorderColor = stopwatch.color;
    }

    return (
      <View style={[styles.card, { borderColor: cardBorderColor }]}>
        {/* Cabecera de la Comanda con Cronómetro */}
        <View style={styles.cardHeader}>
          <View style={styles.headerLeft}>
            <View style={styles.targetRow}>
              <View
                style={[
                  styles.targetBadge,
                  item.order_type !== 'mesa' && styles.targetBadgeTakeaway,
                ]}
              >
                <Text style={styles.targetText}>
                  {item.order_type === 'mesa'
                    ? `MESA #${item.table_number || '-'}`
                    : 'PARA LLEVAR'}
                </Text>
              </View>

              {isNew && (
                <View style={styles.newBadge}>
                  <Ionicons name="time-outline" size={13} color="#f59e0b" style={{ marginRight: 3 }} />
                  <Text style={styles.newBadgeText}>NUEVO</Text>
                </View>
              )}

              {isPreparing && (
                <View style={styles.preparingBadge}>
                  <Ionicons name="flame" size={13} color="#f59e0b" style={{ marginRight: 3 }} />
                  <Text style={styles.preparingBadgeText}>AL FUEGO</Text>
                </View>
              )}

              {isServed && (
                <View style={styles.servedBadge}>
                  <Ionicons name="checkmark-circle" size={13} color="#10b981" style={{ marginRight: 3 }} />
                  <Text style={styles.servedBadgeText}>LISTO</Text>
                </View>
              )}
            </View>

            <Text style={styles.waiterText}>
              Mozo: <Text style={{ color: '#fafafa', fontWeight: '700' }}>{item.waiter_name || 'Personal'}</Text>
              {item.customer_name ? ` • Cliente: ${item.customer_name}` : ''}
            </Text>

            {Boolean(item.notes) && (
              <View style={styles.generalOrderNoteBadge}>
                <Ionicons name="chatbox-ellipses-outline" size={12} color="#38bdf8" style={{ marginRight: 4 }} />
                <Text style={styles.generalOrderNoteText}>Nota: {item.notes}</Text>
              </View>
            )}
          </View>

          {/* Cronómetro con código de color */}
          {!isServed ? (
            <View
              style={[
                styles.timerBadge,
                { backgroundColor: `${stopwatch.color}20`, borderColor: stopwatch.color },
              ]}
            >
              <Ionicons
                name="timer-outline"
                size={14}
                color={stopwatch.color}
                style={{ marginRight: 3 }}
              />
              <Text style={[styles.timerText, { color: stopwatch.color }]}>
                {stopwatch.label}
              </Text>
            </View>
          ) : (
            <View style={styles.servedTimeBox}>
              <Text style={styles.servedTimeText}>
                {new Date(item.updated_at || item.created_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          )}
        </View>

        {/* Lista de Platos para Cocina (con Checkbox táctil) */}
        <View style={styles.itemsListContainer}>
          <View style={styles.itemsHeaderRow}>
            <Text style={styles.itemsHeaderTitle}>
              Platos a Preparar ({kitchenItems.reduce((acc: number, it: any) => acc + (Number(it.quantity) || 1), 0)})
            </Text>
            <Text style={styles.itemsHeaderHint}>
              {isNew ? 'Inicia cocina para tachar' : isServed ? 'Preparados' : 'Toca el plato para tachar'}
            </Text>
          </View>

          {kitchenItems.map((dish: any, index: number) => {
            const isItemReady = dish.ready === true;

            return (
              <TouchableOpacity
                key={`${dish.product_id || index}_${index}`}
                style={[
                  styles.dishRow,
                  isItemReady && styles.dishRowReady,
                ]}
                onPress={() => handleToggleItemReady(item.id, rawItems.indexOf(dish))}
                activeOpacity={0.75}
              >
                {/* Checkbox táctil */}
                <View
                  style={[
                    styles.dishCheckbox,
                    isItemReady && styles.dishCheckboxReady,
                    isNew && styles.dishCheckboxDisabled,
                  ]}
                >
                  {isItemReady && (
                    <Ionicons name="checkmark" size={13} color="#09090b" />
                  )}
                </View>

                {/* Cantidad */}
                <Text style={[styles.dishQtyText, isItemReady && styles.dishQtyTextReady]}>
                  {dish.quantity}×
                </Text>

                {/* Descripción y notas */}
                <View style={styles.dishInfo}>
                  <Text
                    style={[
                      styles.dishTitle,
                      isItemReady && styles.dishTitleReady,
                    ]}
                  >
                    {dish.title}
                  </Text>
                  {Boolean(dish.notes) && (
                    <View style={styles.dishNoteBadge}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={12}
                        color="#f59e0b"
                        style={{ marginRight: 3 }}
                      />
                      <Text style={styles.dishNoteText}>Nota: {dish.notes}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}

          {/* Despacho Directo / Bebidas (Barra) */}
          {barItems.length > 0 && (
            <View style={styles.barItemsSection}>
              <View style={styles.barItemsHeader}>
                <Ionicons name="wine-outline" size={12} color="#a1a1aa" style={{ marginRight: 4 }} />
                <Text style={styles.barItemsTitle}>
                  Barra / Despacho Directo ({barItems.reduce((acc: number, it: any) => acc + (Number(it.quantity) || 1), 0)})
                </Text>
              </View>
              {barItems.map((barDish: any, bIdx: number) => (
                <View key={bIdx} style={styles.barItemRow}>
                  <Text style={styles.barItemQty}>{barDish.quantity}×</Text>
                  <Text style={styles.barItemTitle}>{barDish.title}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Botonera de Acción Táctil Directa */}
        <View style={styles.cardActionsContainer}>
          {isNew && (
            <TouchableOpacity
              style={[styles.giantButton, styles.startBtn, isActionLoading && styles.btnDisabled]}
              onPress={() => handleStartPreparing(item.id)}
              disabled={isActionLoading}
              activeOpacity={0.8}
            >
              {isActionLoading ? (
                <ActivityIndicator color="#09090b" />
              ) : (
                <View style={styles.btnInner}>
                  <Ionicons name="play" size={16} color="#09090b" style={{ marginRight: 6 }} />
                  <Text style={styles.giantButtonText}>Iniciar Cocina</Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {isPreparing && (
            <TouchableOpacity
              style={[styles.giantButton, styles.readyBtn, isActionLoading && styles.btnDisabled]}
              onPress={() => handleMarkReady(item.id)}
              disabled={isActionLoading}
              activeOpacity={0.8}
            >
              {isActionLoading ? (
                <ActivityIndicator color="#09090b" />
              ) : (
                <View style={styles.btnInner}>
                  <Ionicons
                    name="checkmark-done"
                    size={18}
                    color="#09090b"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.giantButtonText}>Marcar Listo (Despachar)</Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {isServed && (
            <View style={styles.servedFooterContainer}>
              <View style={styles.servedStatusPill}>
                <Ionicons name="checkmark-circle" size={14} color="#10b981" style={{ marginRight: 4 }} />
                <Text style={styles.servedStatusText}>Listo para Servir</Text>
              </View>

              <View style={styles.servedButtonsRow}>
                <TouchableOpacity
                  style={styles.archiveBtn}
                  onPress={() => handleArchiveOrder(item.id)}
                  disabled={isActionLoading}
                >
                  <Ionicons name="archive-outline" size={13} color="#fafafa" style={{ marginRight: 4 }} />
                  <Text style={styles.archiveBtnText}>Archivar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.revertBtn}
                  onPress={() => handleReturnToPreparing(item.id)}
                  disabled={isActionLoading}
                >
                  <Ionicons name="arrow-undo-outline" size={13} color="#f59e0b" style={{ marginRight: 4 }} />
                  <Text style={styles.revertBtnText}>Devolver al Fuego</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={`KDS Cocina • ${filteredOrders.length} comandas`}
        statusColor={counts.pending > 0 ? '#ef4444' : '#10b981'}
        centerTitle="Cocina KDS"
        rightBadge={counts.pending > 0 ? `${counts.pending} nuevos` : `${counts.preparing} al fuego`}
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {/* Barra de Acciones de Cabecera (Audio y Limpieza) */}
      <View style={styles.subHeaderBar}>
        <View style={styles.subHeaderLeft}>
          <TouchableOpacity
            style={[styles.quickToolBtn, soundEnabled && styles.quickToolBtnActive]}
            onPress={() => setSoundEnabled(!soundEnabled)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={soundEnabled ? 'volume-high' : 'volume-mute'}
              size={15}
              color={soundEnabled ? '#f59e0b' : '#71717a'}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.quickToolText, soundEnabled && styles.quickToolTextActive]}>
              {soundEnabled ? 'Timbre Activo' : 'Silencio'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.clearBtn}
          onPress={handleClearOrders}
          disabled={clearing}
          activeOpacity={0.7}
        >
          <Ionicons name="trash-outline" size={14} color="#f87171" style={{ marginRight: 4 }} />
          <Text style={styles.clearBtnText}>{clearing ? 'Limpiando...' : 'Limpiar Despachados'}</Text>
        </TouchableOpacity>
      </View>

      {/* Aviso Flotante de Nueva Comanda */}
      {Boolean(newOrderNotice) && (
        <View style={styles.alertBanner}>
          <Ionicons name="notifications" size={16} color="#09090b" style={{ marginRight: 6 }} />
          <Text style={styles.alertBannerText}>{newOrderNotice}</Text>
        </View>
      )}

      {/* 4 Pestañas Filtro (Todos / Nuevos / Al Fuego / Despachados) */}
      <View style={styles.tabBarContainer}>
        <TouchableOpacity
          style={[styles.tabChip, activeTab === 'all' && styles.tabChipActiveAll]}
          onPress={() => setActiveTab('all')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="grid-outline"
            size={14}
            color={activeTab === 'all' ? '#09090b' : '#a1a1aa'}
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.tabChipText, activeTab === 'all' && styles.tabChipTextActiveAll]}>
            Todos
          </Text>
          <View style={[styles.countBadge, activeTab === 'all' && styles.countBadgeActiveAll]}>
            <Text style={[styles.countBadgeText, activeTab === 'all' && styles.countBadgeTextActiveAll]}>
              {counts.all}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabChip, activeTab === 'pending' && styles.tabChipActivePending]}
          onPress={() => setActiveTab('pending')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="time-outline"
            size={14}
            color={activeTab === 'pending' ? '#09090b' : '#a1a1aa'}
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.tabChipText, activeTab === 'pending' && styles.tabChipTextActivePending]}>
            Nuevos
          </Text>
          {counts.pending > 0 && (
            <View style={styles.countBadgePending}>
              <Text style={styles.countBadgeTextPending}>{counts.pending}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabChip, activeTab === 'preparing' && styles.tabChipActivePreparing]}
          onPress={() => setActiveTab('preparing')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="flame"
            size={14}
            color={activeTab === 'preparing' ? '#fafafa' : '#a1a1aa'}
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.tabChipText, activeTab === 'preparing' && styles.tabChipTextActivePreparing]}>
            Al Fuego
          </Text>
          {counts.preparing > 0 && (
            <View style={styles.countBadgePreparing}>
              <Text style={styles.countBadgeTextPreparing}>{counts.preparing}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabChip, activeTab === 'served' && styles.tabChipActiveServed]}
          onPress={() => setActiveTab('served')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="checkmark-circle"
            size={14}
            color={activeTab === 'served' ? '#09090b' : '#a1a1aa'}
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.tabChipText, activeTab === 'served' && styles.tabChipTextActiveServed]}>
            Listos
          </Text>
          {counts.served > 0 && (
            <View style={styles.countBadgeServed}>
              <Text style={styles.countBadgeTextServed}>{counts.served}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Contenido Principal / Lista de Comandas */}
      {loading && orders.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Sincronizando KDS en tiempo real...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderChefCard}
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
              <Ionicons
                name="checkmark-done-circle-outline"
                size={48}
                color="#52525b"
              />
              <Text style={styles.emptyTitle}>Cocina Despejada</Text>
              <Text style={styles.emptySub}>
                {activeTab === 'pending'
                  ? 'No hay comandas nuevas en espera.'
                  : activeTab === 'preparing'
                  ? 'No hay platos al fuego en este momento.'
                  : activeTab === 'served'
                  ? 'No hay platos pendientes de entrega.'
                  : 'Todas las comandas han sido procesadas.'}
              </Text>
              <TouchableOpacity style={styles.refreshEmptyBtn} onPress={onRefresh}>
                <Ionicons name="refresh" size={15} color="#fafafa" style={{ marginRight: 6 }} />
                <Text style={styles.refreshEmptyBtnText}>Actualizar Ahora</Text>
              </TouchableOpacity>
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
  subHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#121215',
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  subHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickToolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 9,
  },
  quickToolBtnActive: {
    borderColor: 'rgba(245, 158, 11, 0.4)',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  quickToolText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  quickToolTextActive: {
    color: '#f59e0b',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 9,
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f87171',
  },
  alertBanner: {
    backgroundColor: '#f59e0b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  alertBannerText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#09090b',
  },
  tabBarContainer: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
    backgroundColor: '#09090b',
  },
  tabChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 11,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  tabChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  tabChipActiveAll: {
    backgroundColor: '#fafafa',
    borderColor: '#fafafa',
  },
  tabChipTextActiveAll: {
    color: '#09090b',
    fontWeight: '900',
  },
  countBadge: {
    marginLeft: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: '#27272a',
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#d4d4d8',
  },
  countBadgeActiveAll: {
    backgroundColor: '#09090b',
  },
  countBadgeTextActiveAll: {
    color: '#fafafa',
  },
  tabChipActivePending: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  tabChipTextActivePending: {
    color: '#09090b',
    fontWeight: '900',
  },
  countBadgePending: {
    marginLeft: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: '#ef4444',
  },
  countBadgeTextPending: {
    fontSize: 10,
    fontWeight: '900',
    color: '#ffffff',
  },
  tabChipActivePreparing: {
    backgroundColor: '#ea580c',
    borderColor: '#ea580c',
  },
  tabChipTextActivePreparing: {
    color: '#ffffff',
    fontWeight: '900',
  },
  countBadgePreparing: {
    marginLeft: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: '#ffffff',
  },
  countBadgeTextPreparing: {
    fontSize: 10,
    fontWeight: '900',
    color: '#ea580c',
  },
  tabChipActiveServed: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  tabChipTextActiveServed: {
    color: '#09090b',
    fontWeight: '900',
  },
  countBadgeServed: {
    marginLeft: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: '#09090b',
  },
  countBadgeTextServed: {
    fontSize: 10,
    fontWeight: '900',
    color: '#10b981',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#a1a1aa',
    fontWeight: '600',
  },
  listContainer: {
    padding: 10,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: '#121215',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
    paddingBottom: 8,
    marginBottom: 8,
  },
  headerLeft: {
    flex: 1,
    marginRight: 8,
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  targetBadge: {
    backgroundColor: '#27272a',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  targetBadgeTakeaway: {
    backgroundColor: '#1e3a8a',
  },
  targetText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#fafafa',
  },
  newBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  newBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f59e0b',
  },
  preparingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  preparingBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f59e0b',
  },
  servedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  servedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10b981',
  },
  waiterText: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '500',
  },
  generalOrderNoteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  generalOrderNoteText: {
    fontSize: 11,
    color: '#38bdf8',
    fontWeight: '600',
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  timerText: {
    fontSize: 11,
    fontWeight: '900',
  },
  servedTimeBox: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  servedTimeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10b981',
  },
  itemsListContainer: {
    marginBottom: 8,
  },
  itemsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  itemsHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#d4d4d8',
    textTransform: 'uppercase',
  },
  itemsHeaderHint: {
    fontSize: 10,
    color: '#71717a',
    fontWeight: '600',
  },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 8,
    borderRadius: 10,
    marginBottom: 4,
  },
  dishRowReady: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  dishCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#52525b',
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  dishCheckboxReady: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  dishCheckboxDisabled: {
    borderColor: '#3f3f46',
    backgroundColor: '#18181b',
  },
  dishQtyText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#f59e0b',
    marginRight: 8,
    fontFamily: 'monospace',
  },
  dishQtyTextReady: {
    color: '#71717a',
  },
  dishInfo: {
    flex: 1,
  },
  dishTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fafafa',
  },
  dishTitleReady: {
    color: '#71717a',
    textDecorationLine: 'line-through',
  },
  dishNoteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  dishNoteText: {
    fontSize: 10,
    color: '#fbbf24',
    fontStyle: 'italic',
  },
  barItemsSection: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#27272a',
  },
  barItemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  barItemsTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  barItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 1,
  },
  barItemQty: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '700',
    marginRight: 6,
  },
  barItemTitle: {
    fontSize: 11,
    color: '#71717a',
  },
  cardActionsContainer: {
    paddingTop: 4,
  },
  giantButton: {
    borderRadius: 12,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  startBtn: {
    backgroundColor: '#f59e0b',
  },
  readyBtn: {
    backgroundColor: '#10b981',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  giantButtonText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#09090b',
  },
  servedFooterContainer: {
    gap: 6,
  },
  servedStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    borderRadius: 10,
    paddingVertical: 6,
  },
  servedStatusText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10b981',
  },
  servedButtonsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  archiveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27272a',
    borderRadius: 8,
    paddingVertical: 6,
  },
  archiveBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fafafa',
  },
  revertBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: 8,
    paddingVertical: 6,
  },
  revertBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f59e0b',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fafafa',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  refreshEmptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#27272a',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  refreshEmptyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fafafa',
  },
});
