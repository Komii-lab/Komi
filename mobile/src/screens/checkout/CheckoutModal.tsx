import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RestaurantApi, OrderSalePayload } from '../../services/api';
import { BottomSheet } from '../../components/BottomSheet';
import { TicketModal } from '../../components/TicketModal';
import { TicketData } from '../../utils/ticket';
import { useAuth } from '../../context/AuthContext';

interface CheckoutModalProps {
  visible: boolean;
  onClose: () => void;
  total: number;
  subtotal?: number;
  takeawayCharge?: number;
  orderPayload: Omit<OrderSalePayload, 'payment_status' | 'payment_method' | 'status'>;
  onSuccess: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  visible,
  onClose,
  total,
  subtotal,
  orderPayload,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState<'efectivo' | 'yape' | 'plin' | 'tarjeta'>('efectivo');
  const [docType, setDocType] = useState<'NOTA DE VENTA' | 'BOLETA' | 'FACTURA'>('NOTA DE VENTA');
  const [customerDoc, setCustomerDoc] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(orderPayload.customer_name || '');
  const [cashGiven, setCashGiven] = useState<string>(total.toFixed(2));
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [completedTicket, setCompletedTicket] = useState<TicketData | null>(null);

  const numGiven = parseFloat(cashGiven) || 0;
  const change = Math.max(0, numGiven - total);

  const handleQuickCash = (amount: number) => {
    setCashGiven(amount.toFixed(2));
  };

  const handleConfirmPayment = async () => {
    if (paymentMethod === 'efectivo' && numGiven < total) {
      Alert.alert('Monto insuficiente', 'El monto recibido no puede ser menor al total.');
      return;
    }

    setSubmitting(true);
    try {
      const fullPayload: OrderSalePayload = {
        ...orderPayload,
        customer_name: customerName.trim() || orderPayload.customer_name || 'Cliente General',
        payment_status: 'paid',
        payment_method: paymentMethod,
        status: 'served',
        deduct_stock: true,
      };

      const res: any = await RestaurantApi.processSale(fullPayload);
      const finalOrderId = String(res?.data?.id || res?.id || orderPayload.order_id || Date.now());

      const ticket: TicketData = {
        orderId: finalOrderId,
        restaurantName: user?.restaurantName || 'QUEBRAVAZO! RESTOBAR',
        restaurantRuc: '10410018531',
        tableNumber: orderPayload.table_number,
        orderType: orderPayload.order_type || 'mesa',
        waiterName: orderPayload.waiter_name || user?.name || 'Personal',
        customerName: customerName.trim() || orderPayload.customer_name || 'Cliente General',
        customerDoc: customerDoc.trim() || undefined,
        docType: docType,
        paymentMethod: paymentMethod.toUpperCase(),
        createdAt: new Date().toISOString(),
        items: (orderPayload.items || []).map((it: any) => ({
          title: it.title,
          price: Number(it.price) || 0,
          quantity: Number(it.quantity) || 1,
          notes: it.notes,
        })),
        subtotal: subtotal || total,
        total: total,
        cashReceived: paymentMethod === 'efectivo' ? numGiven : total,
        vuelto: paymentMethod === 'efectivo' ? change : 0,
      };

      // Abre directamente el comprobante térmico con opciones de impresión y WhatsApp
      setCompletedTicket(ticket);
    } catch (err: any) {
      Alert.alert('Error al cobrar', err.message || 'No se pudo completar la transacción.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <BottomSheet
        visible={visible && !completedTicket}
        onClose={onClose}
        title="Procesar Cobro"
        subtitle={orderPayload.table_number ? `Mesa #${orderPayload.table_number}` : 'Venta Directa'}
        maxHeightPercent={0.9}
      >
        <View style={styles.container}>
          {/* Total a Pagar Destacado */}
          <View style={styles.totalDisplay}>
            <Text style={styles.totalDisplayLabel}>TOTAL A COBRAR</Text>
            <Text style={styles.totalDisplayAmount}>S/ {total.toFixed(2)}</Text>
          </View>

          {/* Tipo de Comprobante (Idéntico a la Web) */}
          <Text style={styles.sectionLabel}>Tipo de Comprobante</Text>
          <View style={styles.docTypeRow}>
            {(['NOTA DE VENTA', 'BOLETA', 'FACTURA'] as const).map((type) => (
              <TouchableOpacity
                key={type}
                style={[styles.docTypeChip, docType === type && styles.docTypeChipActive]}
                onPress={() => setDocType(type)}
                activeOpacity={0.8}
              >
                <Text style={[styles.docTypeChipText, docType === type && styles.docTypeChipTextActive]}>
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Campos opcionales si es Boleta o Factura */}
          {(docType === 'BOLETA' || docType === 'FACTURA') && (
            <View style={styles.clientDocBox}>
              <TextInput
                style={styles.clientDocInput}
                placeholder={docType === 'FACTURA' ? 'RUC del Cliente (11 dígitos)' : 'DNI del Cliente (8 dígitos)'}
                placeholderTextColor="#71717a"
                value={customerDoc}
                onChangeText={setCustomerDoc}
                keyboardType="numeric"
              />
              <TextInput
                style={[styles.clientDocInput, { marginTop: 6 }]}
                placeholder={docType === 'FACTURA' ? 'Razón Social' : 'Nombre del Cliente'}
                placeholderTextColor="#71717a"
                value={customerName}
                onChangeText={setCustomerName}
              />
            </View>
          )}

          {/* Métodos de Pago Nativos */}
          <Text style={styles.sectionLabel}>Método de Pago</Text>
          <View style={styles.methodsGrid}>
            <TouchableOpacity
              style={[styles.methodCard, paymentMethod === 'efectivo' && styles.methodCardActive]}
              onPress={() => setPaymentMethod('efectivo')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="cash-outline"
                size={22}
                color={paymentMethod === 'efectivo' ? '#10b981' : '#71717a'}
              />
              <Text style={[styles.methodText, paymentMethod === 'efectivo' && styles.methodTextActive]}>
                Efectivo
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.methodCard, paymentMethod === 'yape' && styles.methodCardYapeActive]}
              onPress={() => setPaymentMethod('yape')}
              activeOpacity={0.8}
            >
              <View style={[styles.officialLogoBadge, { backgroundColor: '#742284' }]}>
                <Image
                  source={require('../../assets/images/icono-yape.png')}
                  style={styles.officialPaymentIcon}
                  resizeMode="contain"
                />
              </View>
              <Text style={[styles.methodText, paymentMethod === 'yape' && styles.methodTextYapeActive]}>
                Yape
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.methodCard, paymentMethod === 'plin' && styles.methodCardPlinActive]}
              onPress={() => setPaymentMethod('plin')}
              activeOpacity={0.8}
            >
              <View style={[styles.officialLogoBadge, { backgroundColor: '#00D0B7' }]}>
                <Image
                  source={require('../../assets/images/icono-plin.png')}
                  style={styles.officialPaymentIcon}
                  resizeMode="contain"
                />
              </View>
              <Text style={[styles.methodText, paymentMethod === 'plin' && styles.methodTextPlinActive]}>
                Plin
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.methodCard, paymentMethod === 'tarjeta' && styles.methodCardTarjetaActive]}
              onPress={() => setPaymentMethod('tarjeta')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="card-outline"
                size={22}
                color={paymentMethod === 'tarjeta' ? '#f59e0b' : '#71717a'}
              />
              <Text style={[styles.methodText, paymentMethod === 'tarjeta' && styles.methodTextTarjetaActive]}>
                Tarjeta
              </Text>
            </TouchableOpacity>
          </View>

          {/* Información y Confirmación de Método Digital */}
          {paymentMethod === 'yape' && (
            <View style={styles.digitalInfoBoxYape}>
              <View style={styles.digitalInfoRow}>
                <Image
                  source={require('../../assets/images/icono-yape.png')}
                  style={styles.digitalInfoLogo}
                  resizeMode="contain"
                />
                <View style={styles.digitalInfoTextContainer}>
                  <Text style={styles.digitalInfoTitleYape}>Cobro con Yape Oficial</Text>
                  <Text style={styles.digitalInfoSubtitle}>Verifique la notificación o constancia en el teléfono</Text>
                </View>
              </View>
            </View>
          )}

          {paymentMethod === 'plin' && (
            <View style={styles.digitalInfoBoxPlin}>
              <View style={styles.digitalInfoRow}>
                <Image
                  source={require('../../assets/images/icono-plin.png')}
                  style={styles.digitalInfoLogo}
                  resizeMode="contain"
                />
                <View style={styles.digitalInfoTextContainer}>
                  <Text style={styles.digitalInfoTitlePlin}>Cobro con Plin Oficial</Text>
                  <Text style={styles.digitalInfoSubtitle}>Verifique la notificación o constancia en el teléfono</Text>
                </View>
              </View>
            </View>
          )}

          {paymentMethod === 'tarjeta' && (
            <View style={styles.cardInfoBox}>
              <View style={styles.digitalInfoRow}>
                <Ionicons name="card" size={24} color="#f59e0b" />
                <View style={styles.digitalInfoTextContainer}>
                  <Text style={styles.cardInfoTitle}>Pago con Tarjeta / POS</Text>
                  <Text style={styles.digitalInfoSubtitle}>Procese la tarjeta en el terminal inalámbrico o POS</Text>
                </View>
              </View>
            </View>
          )}

          {/* Sección de Efectivo con teclado numérico nativo y atajos */}
          {paymentMethod === 'efectivo' && (
            <View style={styles.cashSection}>
              <View style={styles.quickCashRow}>
                <TouchableOpacity
                  style={styles.quickCashBtn}
                  onPress={() => handleQuickCash(total)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.quickCashText}>Exacto</Text>
                </TouchableOpacity>

                {[20, 50, 100].map((billete) => (
                  <TouchableOpacity
                    key={billete}
                    style={styles.quickCashBtn}
                    onPress={() => handleQuickCash(billete)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.quickCashText}>S/ {billete}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.cashCalculationRow}>
                <View style={styles.calcBox}>
                  <Text style={styles.calcLabel}>Monto Recibido</Text>
                  <TextInput
                    style={styles.calcInput}
                    value={cashGiven}
                    onChangeText={setCashGiven}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                  />
                </View>

                <View style={[styles.calcBox, styles.calcBoxVuelto]}>
                  <Text style={styles.calcLabel}>Vuelto a Entregar</Text>
                  <Text style={styles.vueltoAmount}>S/ {change.toFixed(2)}</Text>
                </View>
              </View>
            </View>
          )}

          {/* Botón Gigante de Confirmación de Pago */}
          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.btnDisabled]}
            onPress={handleConfirmPayment}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#09090b" />
            ) : (
              <View style={styles.btnContent}>
                <Ionicons name="checkmark-circle" size={20} color="#09090b" style={{ marginRight: 8 }} />
                <Text style={styles.submitButtonText}>Confirmar y Emitir Ticket</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>

      {/* Modal del Comprobante / Ticket Térmico con Impresión y WhatsApp */}
      {completedTicket && (
        <TicketModal
          visible={Boolean(completedTicket)}
          ticketData={completedTicket}
          onFinished={() => {
            setCompletedTicket(null);
            onSuccess();
            onClose();
          }}
          onClose={() => {
            setCompletedTicket(null);
            onSuccess();
            onClose();
          }}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingBottom: 4,
  },
  totalDisplay: {
    backgroundColor: '#121215',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  totalDisplayLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#a1a1aa',
    letterSpacing: 1.2,
  },
  totalDisplayAmount: {
    fontSize: 28,
    fontWeight: '900',
    color: '#10b981',
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#d4d4d8',
    marginBottom: 8,
  },
  methodsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  methodCard: {
    flex: 1,
    backgroundColor: '#121215',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#27272a',
  },
  methodCardActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: '#10b981',
  },
  methodCardYapeActive: {
    backgroundColor: 'rgba(116, 34, 132, 0.18)',
    borderColor: '#8b5cf6',
  },
  methodCardPlinActive: {
    backgroundColor: 'rgba(0, 208, 183, 0.15)',
    borderColor: '#00D0B7',
  },
  methodCardTarjetaActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: '#f59e0b',
  },
  officialLogoBadge: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  officialPaymentIcon: {
    width: 20,
    height: 20,
  },
  methodText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
    marginTop: 4,
  },
  methodTextActive: {
    color: '#10b981',
    fontWeight: '800',
  },
  methodTextYapeActive: {
    color: '#c084fc',
    fontWeight: '800',
  },
  methodTextPlinActive: {
    color: '#22d3ee',
    fontWeight: '800',
  },
  methodTextTarjetaActive: {
    color: '#fbbf24',
    fontWeight: '800',
  },
  digitalInfoBoxYape: {
    backgroundColor: 'rgba(116, 34, 132, 0.12)',
    borderColor: 'rgba(139, 92, 246, 0.35)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  digitalInfoBoxPlin: {
    backgroundColor: 'rgba(0, 208, 183, 0.1)',
    borderColor: 'rgba(0, 208, 183, 0.35)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  cardInfoBox: {
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  digitalInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  digitalInfoLogo: {
    width: 30,
    height: 30,
    borderRadius: 6,
  },
  digitalInfoTextContainer: {
    marginLeft: 10,
    flex: 1,
  },
  digitalInfoTitleYape: {
    fontSize: 13,
    fontWeight: '800',
    color: '#c084fc',
  },
  digitalInfoTitlePlin: {
    fontSize: 13,
    fontWeight: '800',
    color: '#22d3ee',
  },
  cardInfoTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f59e0b',
  },
  digitalInfoSubtitle: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 1,
  },
  cashSection: {
    marginBottom: 14,
  },
  quickCashRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  quickCashBtn: {
    flex: 1,
    backgroundColor: '#27272a',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  quickCashText: {
    color: '#fafafa',
    fontSize: 12,
    fontWeight: '700',
  },
  cashCalculationRow: {
    flexDirection: 'row',
    gap: 10,
  },
  calcBox: {
    flex: 1,
    backgroundColor: '#121215',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  calcBoxVuelto: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  calcLabel: {
    fontSize: 10,
    color: '#a1a1aa',
    fontWeight: '600',
    marginBottom: 2,
  },
  calcInput: {
    fontSize: 18,
    fontWeight: '900',
    color: '#fafafa',
    padding: 0,
  },
  vueltoAmount: {
    fontSize: 18,
    fontWeight: '900',
    color: '#10b981',
  },
  submitButton: {
    backgroundColor: '#10b981',
    height: 50,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  docTypeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  docTypeChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTypeChipActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: '#f59e0b',
  },
  docTypeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  docTypeChipTextActive: {
    color: '#f59e0b',
    fontWeight: '800',
  },
  clientDocBox: {
    backgroundColor: '#121215',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 8,
    marginBottom: 12,
  },
  clientDocInput: {
    backgroundColor: '#18181b',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: '#fafafa',
    fontSize: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
});
