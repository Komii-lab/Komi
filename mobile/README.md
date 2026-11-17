# Komi Staff - App Móvil Nativa (React Native + Expo)

Cliente móvil 100% nativo para mozos, personal y caja de restaurantes Komi Restorbar.

## Arquitectura y Características
- **Framework:** React Native + Expo SDK 52 (TypeScript).
- **Sin WebView ni Capacitor:** Componentes nativos puros (`View`, `FlatList`, `Modal`, `TextInput`, `TouchableOpacity`).
- **Lógica de Cobros y Stock:** Invoca directamente la función RPC transaccional `process_order_sale` de Supabase con bloqueo pesimista `FOR UPDATE` de fila.
- **Módulo de Caja Normalizado:** Gestión de turnos y movimientos contra las tablas `cash_shifts` y `cash_movements`.
- **Aislamiento Multitenant en Realtime:** Suscripciones de WebSocket a `waiter_orders` filtradas con `restaurant_id=eq.${tenantId}`.

## Estructura de la Aplicación
```
mobile/
├── src/
│   ├── config/
│   │   └── supabase.ts          # Cliente Supabase configurado con AsyncStorage y Realtime
│   ├── context/
│   │   └── AuthContext.tsx      # Sesión, rol, restaurante_id y permisos
│   ├── navigation/
│   │   └── RootNavigator.tsx    # Navegación por pestañas (Mesas, POS, Pedidos, Caja, Perfil)
│   ├── screens/
│   │   ├── auth/LoginScreen.tsx             # Login nativo con DNI o correo
│   │   ├── tables/TablesScreen.tsx          # Mapa de mesas con actualización en tiempo real
│   │   ├── orders/POSScreen.tsx             # Toma de comandas y catálogo de platos
│   │   ├── orders/OrderSummaryModal.tsx     # Resumen de comanda y envío a cocina
│   │   ├── orders/ActiveOrdersScreen.tsx    # Seguimiento de comandas activas
│   │   ├── checkout/CheckoutModal.tsx       # Cobro nativo e invocación RPC process_order_sale
│   │   ├── cash/CashShiftScreen.tsx         # Apertura, cierre y movimientos de caja
│   │   └── profile/ProfileScreen.tsx        # Perfil y cierre de sesión
│   └── services/
│       └── api.ts               # Capa de datos RestaurantApi
├── App.tsx                      # Componente raíz con AuthProvider y SafeAreaProvider
├── app.json                     # Configuración de paquete app.komi.staff
└── package.json
```

## Cómo Ejecutar en Desarrollo

Desde el directorio raíz del proyecto:
```bash
npm run mobile:start
```
O directamente dentro de `mobile/`:
```bash
cd mobile
npx expo start
```

### Probar en un teléfono físico:
1. Instala la app **Expo Go** desde Google Play Store en el teléfono.
2. Escanea el código QR que aparece en la terminal.
3. La aplicación se abrirá instantáneamente en el teléfono con recarga en vivo (Fast Refresh).

## Cómo Generar el APK Instalable (Producción / Pruebas)

Puedes generar el APK nativo independiente con EAS Build (gratis):
```bash
npm install -g eas-cli
cd mobile
eas build -p android --profile preview
```
Esto generará el archivo `.apk` descargable e instalable directamente en cualquier dispositivo Android sin necesidad de Expo Go ni emuladores.

