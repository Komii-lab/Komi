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
import { BottomSheet } from '../../components/BottomSheet';
import { MinimalHeader } from '../../components/MinimalHeader';

export const CashShiftScreen = () => {
  const { user } = useAuth();
  const [shift, setShift] = useState<any | null>(null);
  const [movements, setMovements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Bottom Sheets
  const [openSheetVisible, setOpenSheetVisible] = useState(false);
  const [closeSheetVisible, setCloseSheetVisible] = useState(false);
  const [movementSheetVisible, setMovementSheetVisible] = useState(false);

  // Formulario Apertura
  const [initialCash, setInitialCash] = useState('0');

  // Formulario Movimiento
  const [movType, setMovType] = useState<'egreso' | 'ingreso' | 'adelanto'>('egreso');
  const [movAmount, setMovAmount] = useState('');
  const [movDesc, setMovDesc] = useState('');

  // Formulario Cierre / Arqueo
  const [realCash, setRealCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const restaurantId = user?.restaurantId || '';

  const loadShiftData = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const activeShift = await RestaurantApi.getActiveCashShift(restaurantId);
      setShift(activeShift);
      if (activeShift) {
        const movs = await RestaurantApi.getShiftMovements(activeShift.id, restaurantId);
        setMovements(movs);
      } else {
        setMovements([]);
      }
    } catch (e) {
      console.warn('Error loading cash shift:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadShiftData();
  }, [loadShiftData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadShiftData();
  };

  // Cálculos de Balance en Tiempo Real
  const shiftMetrics = useMemo(() => {
    if (!shift) return { initial: 0, sales: 0, income: 0, expense: 0, balance: 0 };

    const initial = Number(shift.initial_amount || 0);
    const sales = Number(shift.total_sales || 0);

    let income = 0;
    let expense = 0;

    movements.forEach((m) => {
      const amt = Number(m.amount || 0);
      if (m.type === 'ingreso') {
        income += amt;
      } else if (m.type === 'egreso' || m.type === 'adelanto') {
        expense += amt;
      }
    });

    const balance = initial + sales + income - expense;

    return { initial, sales, income, expense, balance };
  }, [shift, movements]);

  const handleOpenShift = async () => {
    const cash = parseFloat(initialCash) || 0;
    setSubmitting(true);
    try {
      await RestaurantApi.openCashShift(restaurantId, user?.name || 'Cajero', cash, 0);
      setOpenSheetVisible(false);
      setInitialCash('0');
      loadShiftData();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo abrir el turno de caja.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMovement = async () => {
    const amount = parseFloat(movAmount) || 0;
    if (amount <= 0 || !movDesc.trim()) {
      Alert.alert('Datos requeridos', 'Ingresa un monto válido y una descripción.');
      return;
    }

    setSubmitting(true);
    try {
      await RestaurantApi.addCashMovement({
        shift_id: shift?.id,
        restaurant_id: restaurantId,
        type: movType,
        amount,
        description: movDesc.trim(),
        responsible: user?.name || 'Cajero',
      });
      setMovementSheetVisible(false);
      setMovAmount('');
      setMovDesc('');
      loadShiftData();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo registrar el movimiento.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async () => {
    if (!shift) return;
    const cash = parseFloat(realCash) || 0;
    setSubmitting(true);
    try {
      await RestaurantApi.closeCashShift(shift.id, cash, 0, closingNotes);
      setCloseSheetVisible(false);
      setRealCash('');
      setClosingNotes('');
      Alert.alert('Turno Cerrado', 'El arqueo y cierre se completaron exitosamente.');
      loadShiftData();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo cerrar el turno.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={shift ? 'Caja Abierta' : 'Caja Cerrada'}
        statusColor={shift ? '#10b981' : '#ef4444'}
        centerTitle="Estado de Caja"
        rightBadge={shift ? `Turno #${shift.id?.substring(0, 4)}` : undefined}
        rightIcon="refresh"
        onRightPress={onRefresh}
      />

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Cargando turno de caja...</Text>
        </View>
      ) : !shift ? (
        /* Estado: Caja Cerrada */
        <View style={styles.noShiftBox}>
          <View style={styles.lockIconCircle}>
            <Ionicons name="lock-closed" size={40} color="#71717a" />
          </View>
          <Text style={styles.noShiftTitle}>Caja Cerrada</Text>
          <Text style={styles.noShiftSubtitle}>
            No hay un turno de caja activo en este momento. Abre un turno con el fondo inicial para operar.
          </Text>

          <TouchableOpacity
            style={styles.openShiftBtn}
            onPress={() => setOpenSheetVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="key-outline" size={20} color="#09090b" style={{ marginRight: 8 }} />
            <Text style={styles.openShiftBtnText}>Abrir Turno de Caja</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* Estado: Caja Abierta */
        <FlatList
          data={movements}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#f59e0b"
              colors={['#f59e0b']}
            />
          }
          ListHeaderComponent={
            <View style={styles.shiftHeaderCard}>
              {/* Tarjeta de Balance en Tiempo Real */}
              <View style={styles.balanceDisplay}>
                <Text style={styles.balanceLabel}>BALANCE EN TIEMPO REAL</Text>
                <Text style={styles.balanceAmount}>S/ {shiftMetrics.balance.toFixed(2)}</Text>
                <Text style={styles.balanceSub}>
                  Fondo Inicial + Ventas + Ingresos - Egresos
                </Text>
              </View>

              {/* Métricas Detalladas */}
              <View style={styles.metricsGrid}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricItemLabel}>Fondo Inicial</Text>
                  <Text style={styles.metricItemValue}>S/ {shiftMetrics.initial.toFixed(2)}</Text>
                </View>

                <View style={styles.metricItem}>
                  <Text style={styles.metricItemLabel}>Ventas Totales</Text>
                  <Text style={[styles.metricItemValue, { color: '#10b981' }]}>
                    S/ {shiftMetrics.sales.toFixed(2)}
                  </Text>
                </View>

                <View style={styles.metricItem}>
                  <Text style={styles.metricItemLabel}>Ingresos Extra</Text>
                  <Text style={[styles.metricItemValue, { color: '#3b82f6' }]}>
                    S/ {shiftMetrics.income.toFixed(2)}
                  </Text>
                </View>

                <View style={styles.metricItem}>
                  <Text style={styles.metricItemLabel}>Egresos Registrados</Text>
                  <Text style={[styles.metricItemValue, { color: '#ef4444' }]}>
                    S/ {shiftMetrics.expense.toFixed(2)}
                  </Text>
                </View>
              </View>

              {/* Botones de Acción Operativa */}
              <View style={styles.actionButtonsRow}>
                <TouchableOpacity
                  style={styles.addMovBtn}
                  onPress={() => setMovementSheetVisible(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="swap-vertical" size={16} color="#f59e0b" style={{ marginRight: 6 }} />
                  <Text style={styles.addMovBtnText}>Registrar Egreso / Ingreso</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.closeShiftBtn}
                  onPress={() => setCloseSheetVisible(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="lock-closed-outline" size={16} color="#ef4444" style={{ marginRight: 6 }} />
                  <Text style={styles.closeShiftBtnText}>Arqueo / Cierre</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.movementsSectionTitle}>Movimientos Registrados</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isVenta = item.type === 'venta';
            const isIngreso = item.type === 'ingreso';
            const isEgreso = item.type === 'egreso' || item.type === 'adelanto';

            return (
              <View style={styles.movementRow}>
                <View style={styles.movementLeft}>
                  <View
                    style={[
                      styles.movIconCircle,
                      isVenta && { backgroundColor: 'rgba(16, 185, 129, 0.12)' },
                      isIngreso && { backgroundColor: 'rgba(59, 130, 246, 0.12)' },
                      isEgreso && { backgroundColor: 'rgba(239, 68, 68, 0.12)' },
                    ]}
                  >
                    <Ionicons
                      name={isVenta ? 'cart' : isIngreso ? 'arrow-down' : 'arrow-up'}
                      size={16}
                      color={isVenta ? '#10b981' : isIngreso ? '#3b82f6' : '#ef4444'}
                    />
                  </View>
                  <View>
                    <Text style={styles.movDesc}>{item.description || item.category || 'Movimiento'}</Text>
                    <Text style={styles.movTime}>
                      {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                      • {item.responsible}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.movAmount,
                    isEgreso ? { color: '#ef4444' } : { color: '#10b981' },
                  ]}
                >
                  {isEgreso ? '-' : '+'}S/ {Number(item.amount).toFixed(2)}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyMovs}>
              <Text style={styles.emptyMovsText}>Aún no hay movimientos adicionales en este turno</Text>
            </View>
          }
        />
      )}

      {/* Bottom Sheet Apertura de Caja */}
      <BottomSheet
        visible={openSheetVisible}
        onClose={() => setOpenSheetVisible(false)}
        title="Apertura de Turno de Caja"
        subtitle="Ingresa el fondo inicial contado físicamente"
      >
        <View style={styles.sheetForm}>
          <Text style={styles.fieldLabel}>Fondo Inicial en Efectivo</Text>
          <View style={styles.inputBox}>
            <Text style={styles.inputPrefix}>S/</Text>
            <TextInput
              style={styles.modalInput}
              value={initialCash}
              onChangeText={setInitialCash}
              keyboardType="decimal-pad"
              autoFocus
            />
          </View>

          <TouchableOpacity
            style={[styles.confirmSheetBtn, submitting && styles.btnDisabled]}
            onPress={handleOpenShift}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#09090b" />
            ) : (
              <Text style={styles.confirmSheetBtnText}>Abrir Turno</Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>

      {/* Bottom Sheet Registrar Movimiento (Egreso / Ingreso) */}
      <BottomSheet
        visible={movementSheetVisible}
        onClose={() => setMovementSheetVisible(false)}
        title="Registrar Movimiento de Caja"
        subtitle="Egreso para compras o ingreso de sencillo"
      >
        <View style={styles.sheetForm}>
          <View style={styles.typeSelector}>
            {(['egreso', 'ingreso', 'adelanto'] as const).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.typeOption, movType === t && styles.typeOptionActive]}
                onPress={() => setMovType(t)}
                activeOpacity={0.8}
              >
                <Text style={[styles.typeOptionText, movType === t && styles.typeOptionTextActive]}>
                  {t.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Monto</Text>
          <View style={styles.inputBox}>
            <Text style={styles.inputPrefix}>S/</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="0.00"
              placeholderTextColor="#71717a"
              value={movAmount}
              onChangeText={setMovAmount}
              keyboardType="decimal-pad"
            />
          </View>

          <Text style={styles.fieldLabel}>Motivo / Descripción</Text>
          <TextInput
            style={styles.textInputDesc}
            placeholder="Ej: Compra de hielo, limones, pago a repartidor"
            placeholderTextColor="#71717a"
            value={movDesc}
            onChangeText={setMovDesc}
          />

          <TouchableOpacity
            style={[styles.confirmSheetBtn, submitting && styles.btnDisabled]}
            onPress={handleAddMovement}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#09090b" />
            ) : (
              <Text style={styles.confirmSheetBtnText}>Registrar Movimiento</Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>

      {/* Bottom Sheet Arqueo y Cierre de Turno */}
      <BottomSheet
        visible={closeSheetVisible}
        onClose={() => setCloseSheetVisible(false)}
        title="Arqueo y Cierre de Turno"
        subtitle="Ingresa el efectivo contado físicamente en caja"
      >
        <View style={styles.sheetForm}>
          <View style={styles.balanceInfoNotice}>
            <Text style={styles.noticeLabel}>Balance Esperado según Sistema:</Text>
            <Text style={styles.noticeAmount}>S/ {shiftMetrics.balance.toFixed(2)}</Text>
          </View>

          <Text style={styles.fieldLabel}>Efectivo Físico Contado</Text>
          <View style={styles.inputBox}>
            <Text style={styles.inputPrefix}>S/</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="0.00"
              placeholderTextColor="#71717a"
              value={realCash}
              onChangeText={setRealCash}
              keyboardType="decimal-pad"
              autoFocus
            />
          </View>

          <Text style={styles.fieldLabel}>Observaciones de Cierre (Opcional)</Text>
          <TextInput
            style={styles.textInputDesc}
            placeholder="Diferencias, novedades o notas del turno"
            placeholderTextColor="#71717a"
            value={closingNotes}
            onChangeText={setClosingNotes}
          />

          <TouchableOpacity
            style={[styles.confirmSheetBtn, { backgroundColor: '#ef4444' }, submitting && styles.btnDisabled]}
            onPress={handleCloseShift}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#fafafa" />
            ) : (
              <Text style={[styles.confirmSheetBtnText, { color: '#fafafa' }]}>
                Confirmar Arqueo y Cerrar Caja
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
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
  noShiftBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  lockIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#18181b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  noShiftTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#fafafa',
  },
  noShiftSubtitle: {
    fontSize: 13,
    color: '#a1a1aa',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    marginBottom: 24,
  },
  openShiftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f59e0b',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 14,
  },
  openShiftBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  shiftHeaderCard: {
    backgroundColor: '#18181b',
    margin: 12,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  balanceDisplay: {
    backgroundColor: '#121215',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  balanceLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#a1a1aa',
    letterSpacing: 1.2,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: '#10b981',
    marginTop: 4,
  },
  balanceSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 4,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  metricItem: {
    width: '48.5%',
    backgroundColor: '#121215',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  metricItemLabel: {
    fontSize: 10,
    color: '#a1a1aa',
    fontWeight: '600',
  },
  metricItemValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fafafa',
    marginTop: 2,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  addMovBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: '#f59e0b',
    paddingVertical: 12,
    borderRadius: 12,
  },
  addMovBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#f59e0b',
  },
  closeShiftBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: '#ef4444',
    paddingVertical: 12,
    borderRadius: 12,
  },
  closeShiftBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ef4444',
  },
  movementsSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#d4d4d8',
    marginTop: 4,
  },
  movementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#18181b',
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  movementLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  movIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  movDesc: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fafafa',
  },
  movTime: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  movAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptyMovs: {
    padding: 30,
    alignItems: 'center',
  },
  emptyMovsText: {
    color: '#71717a',
    fontSize: 13,
  },
  sheetForm: {
    paddingBottom: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#d4d4d8',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  inputPrefix: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f59e0b',
    marginRight: 8,
  },
  modalInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '900',
    color: '#fafafa',
  },
  textInputDesc: {
    backgroundColor: '#121215',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    color: '#fafafa',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#27272a',
    marginBottom: 16,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  typeOption: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#27272a',
    alignItems: 'center',
  },
  typeOptionActive: {
    backgroundColor: '#f59e0b',
  },
  typeOptionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  typeOptionTextActive: {
    color: '#09090b',
  },
  confirmSheetBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f59e0b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmSheetBtnText: {
    color: '#09090b',
    fontSize: 15,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  balanceInfoNotice: {
    backgroundColor: '#121215',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  noticeLabel: {
    fontSize: 11,
    color: '#a1a1aa',
  },
  noticeAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#10b981',
    marginTop: 2,
  },
});
