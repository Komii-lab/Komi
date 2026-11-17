import React from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/auth/LoginScreen';

// Pantallas Mozo
import { TablesScreen } from '../screens/tables/TablesScreen';
import { POSScreen } from '../screens/orders/POSScreen';
import { MyOrdersScreen } from '../screens/waiter/MyOrdersScreen';

// Pantallas Cocina
import { ChefOrdersScreen } from '../screens/chef/ChefOrdersScreen';
import { ChefDispatchHistoryScreen } from '../screens/chef/ChefDispatchHistoryScreen';

// Pantallas Dueño / Admin
import { OwnerDashboardScreen } from '../screens/owner/OwnerDashboardScreen';
import { OwnerProductsScreen } from '../screens/owner/OwnerProductsScreen';
import { StockAlertsScreen } from '../screens/owner/StockAlertsScreen';

// Pantallas Super Administrador SaaS
import { SuperAdminOverviewScreen } from '../screens/superadmin/SuperAdminOverviewScreen';
import { SuperAdminAccountsScreen } from '../screens/superadmin/SuperAdminAccountsScreen';
import { SuperAdminSubscriptionsScreen } from '../screens/superadmin/SuperAdminSubscriptionsScreen';

// Pantallas Cajero
import { AccountsReceivableScreen } from '../screens/cashier/AccountsReceivableScreen';
import { ShiftHistoryScreen } from '../screens/cashier/ShiftHistoryScreen';

// Pantallas Compartidas
import { CashShiftScreen } from '../screens/cash/CashShiftScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const darkTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#09090b',
    card: '#121215',
    text: '#fafafa',
    border: '#27272a',
    primary: '#f59e0b',
  },
};

const getCommonTabOptions = (insetsBottom: number) => ({
  headerShown: false,
  tabBarStyle: {
    backgroundColor: '#121215',
    borderTopColor: '#27272a',
    borderTopWidth: 1,
    height: 60 + Math.max(insetsBottom, 6),
    paddingBottom: Math.max(insetsBottom, 8),
    paddingTop: 6,
  },
  tabBarActiveTintColor: '#f59e0b',
  tabBarInactiveTintColor: '#71717a',
  tabBarLabelStyle: {
    fontSize: 11,
    fontWeight: '800' as const,
    marginTop: 2,
  },
});

// A. Rol: Mozo (staff / waiter) – Modo Operación Rápida
const WaiterTabs = () => {
  const insets = useSafeAreaInsets();
  const screenOptions = getCommonTabOptions(insets.bottom);

  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="WaiterTables"
        component={TablesScreen}
        options={{
          title: 'Mesas',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="WaiterPOS"
        component={POSScreen}
        options={{
          title: 'Comandar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bag-handle-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="WaiterMyOrders"
        component={MyOrdersScreen}
        options={{
          title: 'Mis Comandas',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="clipboard-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="WaiterProfile"
        component={ProfileScreen}
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

// B. Rol: Cocina (chef) – Modo KDS Táctil y Despachos
const ChefTabs = () => {
  const insets = useSafeAreaInsets();
  const screenOptions = getCommonTabOptions(insets.bottom);

  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="ChefKDS"
        component={ChefOrdersScreen}
        options={{
          title: 'KDS Cocina',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="ChefDispatches"
        component={ChefDispatchHistoryScreen}
        options={{
          title: 'Despachos',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkmark-done-circle-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="ChefStock"
        component={StockAlertsScreen}
        options={{
          title: 'Carta & Stock',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="layers-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="ChefProfile"
        component={ProfileScreen}
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

// C. Rol: Dueño / Admin (owner / admin / superadmin) – Modo Gerencial / Monitor
const OwnerTabs = () => {
  const insets = useSafeAreaInsets();
  const screenOptions = getCommonTabOptions(insets.bottom);

  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="OwnerDashboard"
        component={OwnerDashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trending-up-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="OwnerTables"
        component={TablesScreen}
        options={{
          title: 'Mesas',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="OwnerCashShift"
        component={CashShiftScreen}
        options={{
          title: 'Cajas',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="wallet-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="OwnerProducts"
        component={OwnerProductsScreen}
        options={{
          title: 'Carta',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="OwnerProfile"
        component={ProfileScreen}
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

// D. Rol: Cajero (cashier) – Modo Cobro, POS y Arqueo
const CashierTabs = () => {
  const insets = useSafeAreaInsets();
  const screenOptions = getCommonTabOptions(insets.bottom);

  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="CashierReceivable"
        component={AccountsReceivableScreen}
        options={{
          title: 'Por Cobrar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="CashierPOS"
        component={POSScreen}
        options={{
          title: 'Comandar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bag-handle-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="CashierShift"
        component={CashShiftScreen}
        options={{
          title: 'Caja',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="wallet-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="CashierHistory"
        component={ShiftHistoryScreen}
        options={{
          title: 'Historial',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bar-chart-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="CashierProfile"
        component={ProfileScreen}
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

// E. Rol: Super Administrador (superadmin) – Plataforma SaaS Multi-Tenant
const SuperAdminTabs = () => {
  const insets = useSafeAreaInsets();
  const screenOptions = getCommonTabOptions(insets.bottom);

  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="SuperAdminOverview"
        component={SuperAdminOverviewScreen}
        options={{
          title: 'Métricas',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="SuperAdminAccounts"
        component={SuperAdminAccountsScreen}
        options={{
          title: 'Restaurantes',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="business-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="SuperAdminSubscriptions"
        component={SuperAdminSubscriptionsScreen}
        options={{
          title: 'Suscripciones',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="card-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="SuperAdminProfile"
        component={ProfileScreen}
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

// Componente estable para las pestañas de navegación según rol
const MainRoleTabs = () => {
  const { user } = useAuth();
  const role = (user?.role || 'staff').toLowerCase().trim();
  const isSuper = Boolean(user?.isSuperAdmin || role === 'superadmin');

  // Si es Super Administrador y NO está inspeccionando una cuenta específica, mostrar consola SaaS
  if (isSuper && !user?.isImpersonating) {
    return <SuperAdminTabs />;
  }

  if (role === 'chef' || role === 'cocinero' || role === 'cocina') {
    return <ChefTabs />;
  }
  if (role === 'owner' || role === 'admin' || isSuper || role === 'dueño' || role === 'dueno') {
    return <OwnerTabs />;
  }
  if (role === 'cashier' || role === 'cajero') {
    return <CashierTabs />;
  }
  return <WaiterTabs />;
};

export const RootNavigator = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
      </View>
    );
  }

  return (
    <NavigationContainer theme={darkTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          headerStyle: {
            backgroundColor: '#121215',
          },
          headerTintColor: '#fafafa',
          headerTitleStyle: {
            fontWeight: '800',
          },
        }}
      >
        {!user ? (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            {/* Navegación por pestañas segregadas según rol del usuario */}
            <Stack.Screen
              name="MainRoleTabs"
              component={MainRoleTabs}
              options={{ headerShown: false }}
            />

            {/* Pantalla Stack para comanda directa al tocar una mesa */}
            <Stack.Screen
              name="POS"
              component={POSScreen}
              options={{ headerShown: false }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
