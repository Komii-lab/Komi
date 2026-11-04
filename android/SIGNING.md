# Compilar y firmar el APK de Komi Staff

## Camino rápido

```bash
npm run apk:build
```

Ese script:

1. Compila `release` + `debug` con Gradle.
2. Firma el release con `android/keystore.properties`.
3. Copia los binarios a `public/downloads/` (que es lo que sirve el panel Super Admin).
4. Verifica la firma con `apksigner` y muestra versión + sha256.

## Versión

Se define en `android/app/build.gradle`:

```gradle
versionCode 4      // entero que Android usa para saber si hay actualización (SIEMPRE subirlo)
versionName '1.3'  // texto visible en el panel
```

> El panel lee estos valores directamente del `build.gradle` (`lib/apk-info.ts`),
> así que no hay que actualizar nada a mano en la UI ni en la API.

## Firma (keystore)

- Archivo: `android/keystore/komi-release.jks`
- Credenciales: `android/keystore.properties` (ignorado por git, permisos `600`)

Ambos están **fuera del repositorio** a propósito: son la clave privada de la app.
**Haz un backup de esos dos archivos** en un lugar seguro (gestor de contraseñas o disco externo).
Si se pierden, los usuarios con la app instalada no podrán actualizar sin desinstalar primero.

Formato de `android/keystore.properties`:

```properties
storeFile=keystore/komi-release.jks
storePassword=********
keyAlias=komi
keyPassword=********
```

Si el archivo no existe, el release se compila **sin firmar** y el panel automáticamente
oculta el botón de descarga del release (Android no instala APK sin firma).

## Estado actual del panel

| Variante | Archivo | Firmado | Instalable |
|---|---|---|---|
| Debug (botón principal) | `komi-staff-debug.apk` | debug keystore (`~/.android/debug.keystore`) | ✅ |
| Release (botón secundario) | `komi-staff-release.apk` | `komi-release.jks` | ✅ |

`komi-staff.apk` es un alias histórico del debug, usado como fallback por la API de descarga.

## Caché

El endpoint `/api/superadmin/apk` devuelve un `hash` (sha256 corto) del APK y la UI lo usa
como `?v=<hash>`. Así, al recompilar, el link cambia y el celular/browser baja la versión
nueva en lugar de una copia cacheada.
