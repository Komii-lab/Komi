import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TicketData,
  printTicket,
  sendTicketWhatsApp,
  shareTicketNative,
} from '../utils/ticket';

interface TicketModalProps {
  visible: boolean;
  onClose: () => void;
  ticketData: TicketData | null;
  /** Si fue abierto justo después de cobrar, llamamos onFinished al cerrar */
  onFinished?: () => void;
}

export const TicketModal: React.FC<TicketModalProps> = ({
  visible,
  onClose,
  ticketData,
  onFinished,
}) => {
  const [printing, setPrinting] = useState<boolean>(false);
  const [sharingWa, setSharingWa] = useState<boolean>(false);
  const [customPhone, setCustomPhone] = useState<string>('');
  const [showPhoneInput, setShowPhoneInput] = useState<boolean>(false);

  if (!visible || !ticketData) return null;

  const orderIdShort = (ticketData.orderId || '').replace(/^ord_/, '').slice(-8).toUpperCase() || '000001';
  const restaurantName = (ticketData.restaurantName || 'RESTORBAR').toUpperCase();
  const docTitle = (ticketData.docType || 'NOTA DE VENTA').toUpperCase();
  const location = ticketData.tableNumber
    ? `Mesa #${ticketData.tableNumber}`
    : ticketData.orderType === 'llevar'
    ? 'Para Llevar'
    : 'Salón';
  const clientName = (ticketData.customerName || 'Cliente General').trim();
  const waiterName = (ticketData.waiterName || 'Personal').trim();

  const dateObj = ticketData.createdAt ? new Date(ticketData.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = dateObj.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const totalNum = Number(ticketData.total || 0);
  const subtotalNum = ticketData.subtotal ? Number(ticketData.subtotal) : totalNum;
  const isFiscal = docTitle === 'FACTURA' || docTitle === 'BOLETA';

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
    `${ticketData.restaurantRuc || '10410018531'}|${docTitle}|${orderIdShort}|${totalNum.toFixed(2)}`
  )}`;

  const handlePrint = async () => {
    setPrinting(true);
    try {
      await printTicket(ticketData);
    } finally {
      setPrinting(false);
    }
  };

  const handleWhatsApp = async () => {
    setSharingWa(true);
    try {
      await sendTicketWhatsApp(ticketData, customPhone || undefined);
    } finally {
      setSharingWa(false);
    }
  };

  const handleShare = async () => {
    await shareTicketNative(ticketData);
  };

  const handleClose = () => {
    if (onFinished) {
      onFinished();
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalBox}>
          {/* Header Superior del Modal */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIcon}>
                <Ionicons name="receipt" size={18} color="#f59e0b" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Comprobante de Venta</Text>
                <Text style={styles.headerSub}>Ticket Térmico #{orderIdShort}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
              <Ionicons name="close" size={20} color="#a1a1aa" />
            </TouchableOpacity>
          </View>

          {/* Cuerpo Scrolleable con el Ticket Térmico Blanco Realista */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.ticketPaper}>
              {/* Encabezado del Establecimiento */}
              <View style={styles.paperHeader}>
                {Boolean(ticketData.welcomeSlogan) && (
                  <Text style={styles.sloganText}>{ticketData.welcomeSlogan}</Text>
                )}
                <Text style={styles.restaurantTitle}>{restaurantName}</Text>
                {Boolean(ticketData.restaurantRuc) && (
                  <Text style={styles.restaurantSub}>RUC: {ticketData.restaurantRuc}</Text>
                )}
                {Boolean(ticketData.restaurantAddress) && (
                  <Text style={styles.restaurantAddress}>{ticketData.restaurantAddress}</Text>
                )}
                {Boolean(ticketData.restaurantPhone) && (
                  <Text style={styles.restaurantSub}>Telf: {ticketData.restaurantPhone}</Text>
                )}
              </View>

              <View style={styles.dashedDivider} />

              {/* Título y Serie del Documento */}
              <View style={styles.docHeader}>
                <Text style={styles.docTitleText}>{docTitle}</Text>
                <Text style={styles.docCorrelativo}>#{orderIdShort}</Text>
              </View>

              <View style={styles.dashedDivider} />

              {/* Metadatos de la Venta */}
              <View style={styles.metaBlock}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Fecha:</Text>
                  <Text style={styles.metaVal}>{dateStr} {timeStr}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Ubicación:</Text>
                  <Text style={[styles.metaVal, { fontWeight: '800' }]}>{location}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Mozo:</Text>
                  <Text style={styles.metaVal}>{waiterName}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Cliente:</Text>
                  <Text style={[styles.metaVal, { fontWeight: '700' }]}>{clientName}</Text>
                </View>
                {Boolean(ticketData.customerDoc) && (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Doc:</Text>
                    <Text style={styles.metaVal}>{ticketData.customerDoc}</Text>
                  </View>
                )}
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Forma de Pago:</Text>
                  <Text style={[styles.metaVal, { fontWeight: '800', color: '#09090b' }]}>
                    {(ticketData.paymentMethod || 'Efectivo').toUpperCase()}
                  </Text>
                </View>
              </View>

              <View style={styles.dashedDivider} />

              {/* Encabezado de Columnas de Platos */}
              <View style={styles.tableHead}>
                <Text style={styles.thItem}>CANT / PLATO</Text>
                <Text style={styles.thTotal}>TOTAL</Text>
              </View>

              {/* Detalle de Artículos */}
              <View style={styles.itemsList}>
                {(ticketData.items || []).map((it, idx) => {
                  const lineTotal = ((Number(it.price) || 0) * (Number(it.quantity) || 1)).toFixed(2);
                  return (
                    <View key={idx} style={styles.itemRow}>
                      <View style={{ flex: 1, paddingRight: 6 }}>
                        <Text style={styles.itemTitle}>
                          <Text style={styles.itemQty}>{it.quantity}x </Text>
                          {it.title}
                        </Text>
                        {Boolean(it.notes) && (
                          <Text style={styles.itemNotes}>({it.notes})</Text>
                        )}
                      </View>
                      <Text style={styles.itemPrice}>S/ {lineTotal}</Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.dashedDivider} />

              {/* Totales */}
              <View style={styles.totalsBlock}>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Subtotal:</Text>
                  <Text style={styles.totalVal}>S/ {subtotalNum.toFixed(2)}</Text>
                </View>
                <View style={[styles.totalRow, styles.totalRowGrand]}>
                  <Text style={styles.grandTotalLabel}>TOTAL A PAGAR:</Text>
                  <Text style={styles.grandTotalVal}>S/ {totalNum.toFixed(2)}</Text>
                </View>

                {ticketData.cashReceived !== undefined && ticketData.cashReceived > 0 && (
                  <View style={[styles.totalRow, { marginTop: 4 }]}>
                    <Text style={styles.totalLabel}>Efectivo Recibido:</Text>
                    <Text style={styles.totalVal}>S/ {Number(ticketData.cashReceived).toFixed(2)}</Text>
                  </View>
                )}

                {ticketData.vuelto !== undefined && ticketData.vuelto > 0 && (
                  <View style={[styles.totalRow, { marginTop: 2 }]}>
                    <Text style={[styles.totalLabel, { fontWeight: '800' }]}>Vuelto a Entregar:</Text>
                    <Text style={[styles.totalVal, { fontWeight: '900', color: '#09090b' }]}>
                      S/ {Number(ticketData.vuelto).toFixed(2)}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.dashedDivider} />

              {/* Código QR Verificable */}
              <View style={styles.qrBlock}>
                <Image
                  source={{ uri: qrImageUrl }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
                <Text style={styles.hashText}>Hash: #{orderIdShort.toLowerCase()}_komi_verified</Text>
              </View>

              <View style={styles.dashedDivider} />

              {/* Pie de Página del Ticket */}
              <View style={styles.paperFooter}>
                {!isFiscal && (
                  <Text style={styles.legendText}>VÁLIDO COMO CONSTANCIA DE CONSUMO INTERNO</Text>
                )}
                <Text style={styles.thanksText}>¡GRACIAS POR SU PREFERENCIA!</Text>
              </View>
            </View>

            {/* Input Opcional de Teléfono para WhatsApp Directo */}
            {showPhoneInput ? (
              <View style={styles.phoneInputRow}>
                <Text style={styles.phonePrefix}>+51</Text>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="Número de WhatsApp (9 dígitos)"
                  placeholderTextColor="#71717a"
                  keyboardType="phone-pad"
                  value={customPhone}
                  onChangeText={setCustomPhone}
                />
                <TouchableOpacity
                  style={styles.phoneSendBtn}
                  onPress={handleWhatsApp}
                  disabled={sharingWa}
                >
                  <Ionicons name="send" size={14} color="#09090b" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.togglePhoneBtn}
                onPress={() => setShowPhoneInput(true)}
              >
                <Ionicons name="call-outline" size={13} color="#a1a1aa" style={{ marginRight: 4 }} />
                <Text style={styles.togglePhoneText}>Enviar a número de WhatsApp específico</Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          {/* Botonera Fija Inferior (Sticky Action Footer) */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.printBtn}
              onPress={handlePrint}
              disabled={printing}
              activeOpacity={0.8}
            >
              {printing ? (
                <ActivityIndicator size="small" color="#09090b" />
              ) : (
                <>
                  <Ionicons name="print" size={16} color="#09090b" style={{ marginRight: 4 }} />
                  <Text style={styles.printBtnText}>Imprimir</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.waBtn}
              onPress={handleWhatsApp}
              disabled={sharingWa}
              activeOpacity={0.8}
            >
              {sharingWa ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="logo-whatsapp" size={16} color="#ffffff" style={{ marginRight: 4 }} />
                  <Text style={styles.waBtnText}>WhatsApp</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.shareBtn}
              onPress={handleShare}
              activeOpacity={0.8}
            >
              <Ionicons name="share-social-outline" size={16} color="#fafafa" style={{ marginRight: 4 }} />
              <Text style={styles.shareBtnText}>Compartir</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.finishBtn}
              onPress={handleClose}
              activeOpacity={0.8}
            >
              <Text style={styles.finishBtnText}>Listo</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  modalBox: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '92%',
    backgroundColor: '#121215',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#27272a',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: '#1e1e24',
    backgroundColor: '#18181b',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fafafa',
  },
  headerSub: {
    fontSize: 11,
    color: '#a1a1aa',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flex: 1,
    backgroundColor: '#0c0c0f',
  },
  scrollContent: {
    padding: 16,
    alignItems: 'center',
  },
  ticketPaper: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  paperHeader: {
    alignItems: 'center',
  },
  sloganText: {
    fontSize: 10,
    fontStyle: 'italic',
    color: '#52525b',
    textAlign: 'center',
    marginBottom: 2,
  },
  restaurantTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#09090b',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  restaurantSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
    marginTop: 1,
  },
  restaurantAddress: {
    fontSize: 9,
    color: '#71717a',
    textAlign: 'center',
    marginTop: 1,
  },
  dashedDivider: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#a1a1aa',
    marginVertical: 8,
  },
  docHeader: {
    alignItems: 'center',
  },
  docTitleText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#09090b',
    letterSpacing: 0.5,
  },
  docCorrelativo: {
    fontSize: 13,
    fontWeight: '800',
    color: '#18181b',
    fontFamily: 'monospace',
    marginTop: 1,
  },
  metaBlock: {
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaKey: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
  },
  metaVal: {
    fontSize: 10,
    color: '#09090b',
  },
  tableHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: '#d4d4d8',
    paddingBottom: 3,
    marginBottom: 4,
  },
  thItem: {
    fontSize: 9,
    fontWeight: '800',
    color: '#18181b',
  },
  thTotal: {
    fontSize: 9,
    fontWeight: '800',
    color: '#18181b',
  },
  itemsList: {
    gap: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#09090b',
  },
  itemQty: {
    fontWeight: '800',
    color: '#f59e0b',
  },
  itemNotes: {
    fontSize: 9,
    fontStyle: 'italic',
    color: '#71717a',
  },
  itemPrice: {
    fontSize: 11,
    fontWeight: '700',
    color: '#09090b',
    fontFamily: 'monospace',
  },
  totalsBlock: {
    gap: 2,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 10,
    color: '#52525b',
  },
  totalVal: {
    fontSize: 10,
    fontWeight: '700',
    color: '#18181b',
    fontFamily: 'monospace',
  },
  totalRowGrand: {
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderColor: '#09090b',
  },
  grandTotalLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#09090b',
  },
  grandTotalVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
    fontFamily: 'monospace',
  },
  qrBlock: {
    alignItems: 'center',
    paddingVertical: 2,
  },
  qrImage: {
    width: 90,
    height: 90,
  },
  hashText: {
    fontSize: 7.5,
    color: '#71717a',
    fontFamily: 'monospace',
    marginTop: 2,
  },
  paperFooter: {
    alignItems: 'center',
    gap: 2,
  },
  legendText: {
    fontSize: 8,
    color: '#71717a',
    textAlign: 'center',
  },
  thanksText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    marginTop: 12,
    width: '100%',
    maxWidth: 340,
    paddingHorizontal: 10,
  },
  phonePrefix: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10b981',
    marginRight: 6,
  },
  phoneInput: {
    flex: 1,
    height: 38,
    color: '#fafafa',
    fontSize: 12,
  },
  phoneSendBtn: {
    padding: 6,
    backgroundColor: '#10b981',
    borderRadius: 8,
  },
  togglePhoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingVertical: 6,
  },
  togglePhoneText: {
    fontSize: 11,
    color: '#a1a1aa',
    textDecorationLine: 'underline',
  },
  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: '#1e1e24',
    backgroundColor: '#18181b',
    gap: 8,
  },
  printBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f59e0b',
    paddingVertical: 10,
    borderRadius: 12,
  },
  printBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
  },
  waBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    paddingVertical: 10,
    borderRadius: 12,
  },
  waBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27272a',
    paddingVertical: 10,
    borderRadius: 12,
  },
  shareBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fafafa',
  },
  finishBtn: {
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3f3f46',
    borderRadius: 12,
  },
  finishBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
});
