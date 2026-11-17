import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { MinimalHeader } from '../../components/MinimalHeader';

export const ProfileScreen = () => {
  const { user, logout, exitToSuperAdmin } = useAuth();
  const [activeSalon, setActiveSalon] = useState('Salón Principal');
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showSalonModal, setShowSalonModal] = useState(false);

  const isSuperAdmin = Boolean(user?.isSuperAdmin || user?.role === 'superadmin');
  const isImpersonating = Boolean(isSuperAdmin && user?.isImpersonating);
  const showRestaurantContext = !isSuperAdmin || isImpersonating;

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const handleSwitchSalon = () => {
    setShowSalonModal(true);
  };

  const getRoleLabel = (role?: string) => {
    if (isSuperAdmin || role === 'superadmin') {
      return isImpersonating ? 'SUPER ADMIN (EN RESTAURANTE)' : 'SUPER ADMINISTRADOR (ROOT)';
    }
    switch (role) {
      case 'owner':
        return 'DUEÑO / GERENTE';
      case 'admin':
        return 'ADMINISTRADOR';
      case 'chef':
        return 'COCINERO / CHEF';
      case 'cashier':
        return 'CAJERO / ENCARGADO';
      case 'waiter':
      case 'staff':
      default:
        return 'MOZO / SALÓN';
    }
  };

  return (
    <View style={styles.container}>
      <MinimalHeader
        statusText={
          isSuperAdmin
            ? isImpersonating
              ? 'Super Admin (En Cuenta)'
              : 'Super Admin'
            : `Rol: ${user?.role?.toUpperCase() || 'PERSONAL'}`
        }
        statusColor="#f59e0b"
        centerTitle="Perfil y Configuración"
        rightBadge={showRestaurantContext ? activeSalon : undefined}
        rightIcon={showRestaurantContext ? 'business-outline' : undefined}
        onRightPress={showRestaurantContext ? handleSwitchSalon : undefined}
      />

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.avatarCircle}>
            <Ionicons name={isSuperAdmin ? 'shield-checkmark' : 'person'} size={40} color="#f59e0b" />
          </View>

          <Text style={styles.name}>{user?.name || 'Personal'}</Text>
          <View style={styles.roleBadgeContainer}>
            <Text style={styles.roleBadge}>{getRoleLabel(user?.role)}</Text>
          </View>

          <View style={styles.infoDivider} />

          {/* Salón Activo solo aplica dentro de un restaurante */}
          {showRestaurantContext && (
            <>
              <TouchableOpacity style={styles.salonSwitchRow} onPress={handleSwitchSalon} activeOpacity={0.7}>
                <View style={styles.salonLeft}>
                  <Ionicons name="location-outline" size={18} color="#f59e0b" style={{ marginRight: 8 }} />
                  <View>
                    <Text style={styles.infoLabel}>Salón Asignado</Text>
                    <Text style={styles.salonValue}>{activeSalon}</Text>
                  </View>
                </View>
                <View style={styles.changeBadge}>
                  <Text style={styles.changeBadgeText}>Cambiar</Text>
                  <Ionicons name="chevron-forward" size={14} color="#f59e0b" />
                </View>
              </TouchableOpacity>

              <View style={styles.infoDivider} />
            </>
          )}

          {showRestaurantContext ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Restaurante</Text>
              <Text style={styles.infoValue}>{user?.restaurantName || 'Mi Restaurante'}</Text>
            </View>
          ) : (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Ámbito</Text>
              <Text style={[styles.infoValue, { color: '#f59e0b' }]}>Plataforma SaaS Global</Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>DNI / Usuario</Text>
            <Text style={styles.infoValue}>{user?.dni || '-'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Correo</Text>
            <Text style={styles.infoValue}>{user?.email || '-'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Arquitectura Móvil</Text>
            <Text style={[styles.infoValue, { color: '#10b981', fontWeight: '700' }]}>
              Navegación Táctil 100% Nativa
            </Text>
          </View>

          {user?.isSuperAdmin && user?.isImpersonating && (
            <TouchableOpacity
              style={styles.exitSuperAdminBtn}
              onPress={async () => {
                await exitToSuperAdmin();
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back-circle-outline" size={20} color="#f59e0b" style={{ marginRight: 8 }} />
              <Text style={styles.exitSuperAdminBtnText}>Volver al Panel Super Admin</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
            <Ionicons name="log-out-outline" size={20} color="#ef4444" style={{ marginRight: 8 }} />
            <Text style={styles.logoutButtonText}>Cerrar Sesión</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal de Confirmación de Cierre de Sesión (100% compatible con WebView y móvil) */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalIconCircle}>
              <Ionicons name="log-out" size={32} color="#ef4444" />
            </View>
            <Text style={styles.modalTitle}>¿Cerrar Sesión?</Text>
            <Text style={styles.modalMessage}>
              Tendrás que ingresar nuevamente tus credenciales para acceder al sistema.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowLogoutModal(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalLogoutBtn}
                onPress={async () => {
                  setShowLogoutModal(false);
                  await logout();
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.modalLogoutText}>Sí, Salir</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Selección de Salón */}
      <Modal
        visible={showSalonModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSalonModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Cambiar de Salón</Text>
            <Text style={styles.modalMessage}>Selecciona el ambiente de tu turno actual:</Text>
            {['Salón Principal', 'Terraza / Exterior', 'Barra / Bar'].map((salon) => (
              <TouchableOpacity
                key={salon}
                style={[
                  styles.salonOption,
                  activeSalon === salon && styles.salonOptionActive,
                ]}
                onPress={() => {
                  setActiveSalon(salon);
                  setShowSalonModal(false);
                }}
              >
                <Ionicons
                  name={activeSalon === salon ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color={activeSalon === salon ? '#f59e0b' : '#71717a'}
                  style={{ marginRight: 10 }}
                />
                <Text
                  style={[
                    styles.salonOptionText,
                    activeSalon === salon && styles.salonOptionTextActive,
                  ]}
                >
                  {salon}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.modalCancelBtn, { width: '100%', marginTop: 12 }]}
              onPress={() => setShowSalonModal(false)}
            >
              <Text style={styles.modalCancelText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#121215',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#27272a',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  name: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fafafa',
  },
  roleBadgeContainer: {
    marginTop: 4,
  },
  roleBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#f59e0b',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    letterSpacing: 0.8,
  },
  infoDivider: {
    width: '100%',
    height: 1,
    backgroundColor: '#27272a',
    marginVertical: 14,
  },
  salonSwitchRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#18181b',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  salonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  salonValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fafafa',
    marginTop: 2,
  },
  changeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  changeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f59e0b',
    marginRight: 2,
  },
  infoRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  infoValue: {
    fontSize: 13,
    color: '#fafafa',
    fontWeight: '600',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    height: 50,
    borderRadius: 14,
    marginTop: 16,
  },
  logoutButtonText: {
    color: '#ef4444',
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#18181b',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  modalIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fafafa',
    marginBottom: 6,
  },
  modalMessage: {
    fontSize: 13,
    color: '#a1a1aa',
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 18,
  },
  modalActions: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#27272a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  modalCancelText: {
    color: '#e4e4e7',
    fontWeight: '700',
    fontSize: 13,
  },
  modalLogoutBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  modalLogoutText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  salonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#121215',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  salonOptionActive: {
    borderColor: '#f59e0b',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  salonOptionText: {
    fontSize: 13,
    color: '#a1a1aa',
    fontWeight: '600',
  },
  salonOptionTextActive: {
    color: '#fafafa',
    fontWeight: '800',
  },
  exitSuperAdminBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#f59e0b',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    marginTop: 18,
    width: '100%',
  },
  exitSuperAdminBtnText: {
    color: '#f59e0b',
    fontSize: 14,
    fontWeight: '800',
  },
});
