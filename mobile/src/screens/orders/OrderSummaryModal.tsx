import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OrderItem } from '../../services/api';
import { BottomSheet } from '../../components/BottomSheet';

interface OrderSummaryModalProps {
  visible: boolean;
  onClose: () => void;
  items: OrderItem[];
  onUpdateQuantity: (productId: string, delta: number) => void;
  onUpdateNotes?: (productId: string, notes: string) => void;
  orderType: 'mesa' | 'llevar';
  onChangeOrderType: (type: 'mesa' | 'llevar') => void;
  tableNumber?: string;
  customerName: string;
  onChangeCustomerName: (name: string) => void;
  takeawayCharge: number;
  subtotal: number;
  total: number;
  onSendToKitchen: () => void;
  onOpenCheckout: () => void;
  submitting: boolean;
}

export const OrderSummaryModal: React.FC<OrderSummaryModalProps> = ({
  visible,
  onClose,
  items,
  onUpdateQuantity,
  onUpdateNotes,
  orderType,
  onChangeOrderType,
  tableNumber,
  customerName,
  onChangeCustomerName,
  takeawayCharge,
  subtotal,
  total,
  onSendToKitchen,
  onOpenCheckout,
  submitting,
}) => {
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [tempNotes, setTempNotes] = useState<string>('');

  const handleOpenNotes = (item: OrderItem) => {
    setEditingNotesId(item.product_id);
    setTempNotes(item.notes || '');
  };

  const handleSaveNotes = (productId: string) => {
    if (onUpdateNotes) {
      onUpdateNotes(productId, tempNotes.trim());
    }
    setEditingNotesId(null);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Desglose de Comanda"
      subtitle={orderType === 'mesa' ? `Mesa #${tableNumber || '-'}` : 'Pedido Para Llevar'}
      maxHeightPercent={0.92}
    >
      <View style={styles.container}>
        {/* Selector de Tipo de Pedido */}
        <View style={styles.typeSelectorRow}>
          <TouchableOpacity
            style={[styles.typeButton, orderType === 'mesa' && styles.typeButtonActive]}
            onPress={() => onChangeOrderType('mesa')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="restaurant-outline"
              size={16}
              color={orderType === 'mesa' ? '#09090b' : '#a1a1aa'}
            />
            <Text style={[styles.typeButtonText, orderType === 'mesa' && styles.typeTextActive]}>
              En Mesa {tableNumber ? `#${tableNumber}` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.typeButton, orderType === 'llevar' && styles.typeButtonActive]}
            onPress={() => onChangeOrderType('llevar')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="bag-handle-outline"
              size={16}
              color={orderType === 'llevar' ? '#09090b' : '#a1a1aa'}
            />
            <Text style={[styles.typeButtonText, orderType === 'llevar' && styles.typeTextActive]}>
              Para Llevar
            </Text>
          </TouchableOpacity>
        </View>

        {/* Nombre de Cliente */}
        <View style={styles.customerInputRow}>
          <Ionicons name="person-outline" size={16} color="#71717a" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.customerInput}
            placeholder="Nombre de cliente (opcional)"
            placeholderTextColor="#71717a"
            value={customerName}
            onChangeText={onChangeCustomerName}
          />
        </View>

        {/* Lista de Ítems de la Comanda */}
        <FlatList
          data={items}
          keyExtractor={(item) => item.product_id}
          style={styles.itemsList}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const isEditingThisNote = editingNotesId === item.product_id;

            return (
              <View style={styles.itemRow}>
                <View style={styles.itemMainRow}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    <Text style={styles.itemPrice}>S/ {item.price.toFixed(2)} c/u</Text>

                    {Boolean(item.notes) && !isEditingThisNote && (
                      <TouchableOpacity
                        onPress={() => handleOpenNotes(item)}
                        style={styles.noteBadge}
                      >
                        <Ionicons name="chatbubble-ellipses-outline" size={12} color="#f59e0b" />
                        <Text style={styles.noteText}>{item.notes}</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.quantityControls}>
                    <TouchableOpacity
                      onPress={() => onUpdateQuantity(item.product_id, -1)}
                      style={styles.qtyButton}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="remove" size={16} color="#fafafa" />
                    </TouchableOpacity>

                    <Text style={styles.qtyText}>{item.quantity}</Text>

                    <TouchableOpacity
                      onPress={() => onUpdateQuantity(item.product_id, 1)}
                      style={styles.qtyButton}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="add" size={16} color="#fafafa" />
                    </TouchableOpacity>

                    <Text style={styles.itemSubtotal}>
                      S/ {(item.price * item.quantity).toFixed(2)}
                    </Text>
                  </View>
                </View>

                {/* Botón rápido para agregar o editar nota de cocina */}
                {!item.notes && !isEditingThisNote && (
                  <TouchableOpacity
                    style={styles.addNoteBtn}
                    onPress={() => handleOpenNotes(item)}
                  >
                    <Ionicons name="pencil-outline" size={12} color="#71717a" />
                    <Text style={styles.addNoteText}>+ Agregar nota de cocina (sin cebolla, etc.)</Text>
                  </TouchableOpacity>
                )}

                {/* Editor inline de notas */}
                {isEditingThisNote && (
                  <View style={styles.notesEditorRow}>
                    <TextInput
                      style={styles.notesInput}
                      placeholder="Ej: Bien cocido, sin hielo, término medio"
                      placeholderTextColor="#71717a"
                      value={tempNotes}
                      onChangeText={setTempNotes}
                      autoFocus
                    />
                    <TouchableOpacity
                      style={styles.saveNoteBtn}
                      onPress={() => handleSaveNotes(item.product_id)}
                    >
                      <Text style={styles.saveNoteText}>Listo</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCart}>
              <Text style={styles.emptyCartText}>No hay productos en la comanda</Text>
            </View>
          }
        />

        {/* Resumen de Totales y Botones de Acción */}
        <View style={styles.footer}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalValue}>S/ {subtotal.toFixed(2)}</Text>
          </View>

          {takeawayCharge > 0 && (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Cargo por envases</Text>
              <Text style={styles.totalValue}>S/ {takeawayCharge.toFixed(2)}</Text>
            </View>
          )}

          <View style={[styles.totalRow, styles.totalRowHighlight]}>
            <Text style={styles.mainTotalLabel}>Total</Text>
            <Text style={styles.mainTotalValue}>S/ {total.toFixed(2)}</Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.kitchenButton, (items.length === 0 || submitting) && styles.disabledBtn]}
              onPress={onSendToKitchen}
              disabled={items.length === 0 || submitting}
              activeOpacity={0.8}
            >
              {submitting ? (
                <ActivityIndicator color="#f59e0b" size="small" />
              ) : (
                <>
                  <Ionicons name="flame" size={18} color="#f59e0b" style={{ marginRight: 6 }} />
                  <Text style={styles.kitchenButtonText}>Enviar a Cocina</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.checkoutButton, (items.length === 0 || submitting) && styles.disabledBtn]}
              onPress={onOpenCheckout}
              disabled={items.length === 0 || submitting}
              activeOpacity={0.8}
            >
              <Ionicons name="cash-outline" size={18} color="#09090b" style={{ marginRight: 6 }} />
              <Text style={styles.checkoutButtonText}>Cobrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  container: {
    maxHeight: 560,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    backgroundColor: '#121215',
    borderRadius: 12,
    padding: 4,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  typeButtonActive: {
    backgroundColor: '#f59e0b',
  },
  typeButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
    marginLeft: 6,
  },
  typeTextActive: {
    color: '#09090b',
  },
  customerInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: '#27272a',
    marginBottom: 10,
  },
  customerInput: {
    flex: 1,
    color: '#fafafa',
    fontSize: 13,
  },
  itemsList: {
    maxHeight: 250,
  },
  itemRow: {
    backgroundColor: '#121215',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  itemMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemInfo: {
    flex: 1,
    marginRight: 8,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fafafa',
  },
  itemPrice: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  noteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  noteText: {
    fontSize: 10,
    color: '#f59e0b',
    marginLeft: 4,
    fontStyle: 'italic',
  },
  addNoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderColor: '#1e1e24',
  },
  addNoteText: {
    fontSize: 11,
    color: '#71717a',
    marginLeft: 4,
  },
  notesEditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  notesInput: {
    flex: 1,
    backgroundColor: '#18181b',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
    color: '#fafafa',
    fontSize: 12,
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  saveNoteBtn: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveNoteText: {
    color: '#09090b',
    fontSize: 12,
    fontWeight: '800',
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qtyButton: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#27272a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fafafa',
    marginHorizontal: 8,
    minWidth: 14,
    textAlign: 'center',
  },
  itemSubtotal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#10b981',
    marginLeft: 8,
    minWidth: 54,
    textAlign: 'right',
  },
  emptyCart: {
    padding: 30,
    alignItems: 'center',
  },
  emptyCartText: {
    color: '#71717a',
    fontSize: 13,
  },
  footer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#27272a',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  totalLabel: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  totalValue: {
    fontSize: 12,
    color: '#fafafa',
  },
  totalRowHighlight: {
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#27272a',
    marginBottom: 12,
  },
  mainTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fafafa',
  },
  mainTotalValue: {
    fontSize: 19,
    fontWeight: '900',
    color: '#10b981',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kitchenButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: '#f59e0b',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  kitchenButtonText: {
    color: '#f59e0b',
    fontSize: 14,
    fontWeight: '800',
  },
  checkoutButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#10b981',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkoutButtonText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.5,
  },
});
