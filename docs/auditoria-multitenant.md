# Auditoría de aislamiento multi-tenant — Komi / Qué Bravazo

**Fecha:** 27/10/2026  
**Alcance:** esquema de Supabase + código Next.js (rutas API, servicios y componentes).  
**Método:** revisión del esquema, consultas reales a Supabase vía REST y lectura de los endpoints que leen/escriben datos por cuenta.

---

## 1. Veredicto ejecutivo

La base tiene **la intención** de ser multi-tenant (`restaurant_id` en casi todas las tablas), pero el aislamiento real es **parcial**:

- **Productos y categorías:** los datos actuales sí están separados por `restaurant_id` (360 productos, 0 vínculos cruzados), pero **varios endpoints permiten modificar/eliminar productos y categorías de otra cuenta por ID**.
- **Teléfonos de contacto:** `restaurants.phone` sí es único por cuenta y la tienda pública lo usa. Hay cuentas con ajustes incompletos, pero no se está mostrando el teléfono de Qué Bravazo por fallback.
- **Yape/Plin operativo:** **NO está aislado**. Todas las configuraciones por cuenta que existen tienen el Yape/Plin `946826535` de Qué Bravazo, y las cuentas sin configuración heredan ese mismo número por un fallback global. Es el hallazgo más grave a nivel de datos visibles al cliente/cajero.
- **Configuración (`site_settings`):** el aislamiento se hace por **sufijo en la clave** (`clave_slug`), no por `restaurant_id`. Solo **3 de 74 filas** tienen `restaurant_id`. Esto es frágil y permite fugas si una clave falta o si se escribe con el slug equivocado.
- **Órdenes:** 136 de 212 pedidos tienen `restaurant_id = NULL` (64%). Hoy parecen ser históricos de Qué Bravazo, pero el código del tenant por defecto **incluye todos los NULL**, así que cualquier dato futuro sin `restaurant_id` se le mostrará a Qué Bravazo.
- **Media, facturación, staff y clientes:** hay rutas sin filtro/validación de tenant. Son riesgos de lectura y, sobre todo, de **escritura cruzada**.

> **Aclaración importante:** `komi_saas_payment_settings` (soporte/Yape de Komi) es global **por diseño**: es la cuenta con la que los clientes pagan el SaaS. No debe ser por restaurante. Lo que sí debe ser por restaurante es `komi_payment_methods_settings_<slug>` (Yape/Plin operativo de cada negocio). Ahí está la contaminación.

---

## 2. Semáforo por área

| Área | Estado | Diagnóstico |
|---|---|---|
| Productos | 🟡 Datos OK, API débil | Todos los productos tienen `restaurant_id`; los endpoints de edición/borrado no validan dueño. |
| Categorías | 🟡 Datos OK, API débil | Todas tienen `restaurant_id`; `slug` es UNIQUE global y la edición/borrado no valida dueño. |
| Teléfono / contacto | 🟢/🟡 | `restaurants.phone` es por cuenta y la tienda lo usa. Faltan ajustes por cuenta en 2-3 negocios. |
| WhatsApp tienda | 🟢/🟡 | Sale de `komi_store_settings_<slug>` o de `restaurants.phone`; no se detectó fallback a Qué Bravazo. |
| Yape/Plin operativo | 🔴 | Todas las claves existentes apuntan a `946826535`; las cuentas sin clave usan el global de Qué Bravazo. |
| Configuración general | 🔴 | 71/74 filas de `site_settings` sin `restaurant_id`; aislamiento por sufijo de texto. |
| Órdenes | 🟡/🔴 | 136 pedidos con `restaurant_id = NULL`; el tenant por defecto los incluye a todos. |
| Clientes | 🟡 | Solo 1 cliente, bien asignado; GET/PUT/DELETE por ID no siempre validan tenant. |
| Media | 🔴 | 9 filas con `restaurant_id = NULL`; la API es global y no filtra por cuenta. |
| Facturación | 🔴 | Correlativos globales por serie y `issued_invoices` se inserta sin `restaurant_id`. |
| Staff | 🔴 | Edición/borrado por ID sin validar tenant; el superadmin (NULL) aparece en el tenant por defecto. |
| Mesas / horarios | 🟢 | Se consultan por `restaurant_id` (con NULL solo para el tenant por defecto). |
| Caja / turnos | 🟢/🟡 | Las claves son por slug; el fallback de métodos de pago sí trae el Yape global. |
| Soporte / SaaS | 🟢 | `komi_saas_payment_settings` es global por diseño. |

---

## 3. Evidencia en la base de datos

### 3.1 Conteos reales

| Tabla | Total | Con `restaurant_id` | Sin `restaurant_id` |
|---|---:|---:|---:|
| `product_mappings` | 360 | 360 | 0 |
| `categories` | 88 | 88 | 0 |
| `waiter_orders` | 212 | 76 | **136** |
| `customers` | 1 | 1 | 0 |
| `media` | 9 | 0 | **9** |
| `menu_schedules` | 3 | 3 | 0 |
| `admin_users` | 30 | 29 | **1** (superadmin) |
| `site_settings` | 74 | **3** | **71** |

Los 136 pedidos NULL corresponden casi todos a usuarios de Qué Bravazo; hay 55 con un `waiter_id` que ya no existe en `admin_users` (probablemente usuario eliminado). No se encontró evidencia de pedidos NULL de otras cuentas, pero el patrón es peligroso.

### 3.2 Yape/Plin: contaminación confirmada

Claves existentes:

| Clave | Yape | Plin |
|---|---|---|
| `komi_payment_methods_settings` (global) | `946826535` | `946826535` |
| `..._district-51` | `946826535` | `946826535` |
| `..._el-rincon-criollo` | `946826535` | `946826535` |
| `..._prueba` | `946826535` | `946826535` |
| `..._prueba-4` | `946826535` | `946826535` |

Ejemplo claro: **DISTRICT 51** tiene teléfono/WhatsApp `974569113` y Yape `974569113` en su tienda, pero su configuración de métodos de pago dice `946826535`. Si la cajera abre el POS o el modal de pago, ve el número de Qué Bravazo.

Además, **5 cuentas no tienen clave propia** (`quebravazo`, `el-bajonero`, `el-arrecife`, `prueba2`, `prueba3`). Para las 4 últimas, el endpoint de settings devuelve el valor global de Qué Bravazo:

```ts
// app/api/admin/settings/route.ts
if (key === 'komi_payment_methods_settings') {
  const { data: defaultPay } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', 'komi_payment_methods_settings')
    .maybeSingle();
  if (defaultPay?.value) {
    return { value: defaultPay.value }; // ← número de Qué Bravazo para otro tenant
  }
}
```

### 3.3 Configuración por sufijo, no por columna

De 74 filas en `site_settings`, solo 3 tienen `restaurant_id` asignado. El resto se distingue por el nombre de la clave:

- `komi_store_settings_district-51`
- `restaurant_settings_district-51`
- `komi_payment_methods_settings_district-51`
- `restaurant_sunat_settings_district-51`
- etc.

Esto funciona mientras el código construya siempre el sufijo correcto, pero:

- No hay integridad referencial ni unicidad por restaurante.
- Si una clave falta, el código puede caer en el valor global.
- Hay claves duplicadas/orfantas: `..._district-51` y `..._district51`, `komi_store_settings_quebravazo` vacío, etc.
- No se puede proteger con RLS de forma sencilla.

### 3.4 Teléfonos: lo que sí está bien

`restaurants.phone` contiene el número correcto por cuenta:

| Cuenta | Teléfono |
|---|---|
| quebravazo | `51946826535` |
| district-51 | `974569113` |
| el-arrecife | `981234567` |
| el-bajonero | `983495868` |
| el-rincon-criollo | `987654321` |
| prueba | `907326121` |
| prueba-4 | `984748999` |
| prueba2 | `999999999` |
| prueba3 | `924748999` |

La tienda pública (`KomiStorefront`) usa `tenant.phone` y luego `restaurant_settings`/`komi_store_settings` del slug. No se encontró un fallback al teléfono de Qué Bravazo para otras cuentas. El problema de contacto es más de **datos incompletos** que de fuga.

---

## 4. Hallazgos críticos

### P0-1. Yape/Plin de Qué Bravazo en todas las cuentas

**Dónde:** `app/api/admin/settings/route.ts` (fallback global), `app/api/admin/cash-shift/route.ts`, `components/waiter/POSSection.tsx`, `components/pos/ProcessPaymentModal.tsx`, `components/cashier/CashRegisterSection.tsx`.

**Impacto:** un cliente de otra cuenta puede pagar a un Yape equivocado; la caja muestra un titular/número que no corresponde. Es un problema operativo y de confianza.

**Causa raíz:** al registrar una cuenta no se crea `komi_payment_methods_settings_<slug>`; y si falta, el GET devuelve el global. Además, `komi_payment_methods_settings` está en la lista de claves de lectura pública (`PUBLIC_SETTINGS_KEYS`), así que el número equivocado se puede leer sin sesión con `?slug=<cuenta>`.

**Fix inmediato:**
1. En `settings/route.ts`, para `komi_payment_methods_settings` de un tenant no-default, **nunca** devolver el global. Devolver `null` o una configuración vacía sin teléfono.
2. En `register/route.ts`, crear `komi_payment_methods_settings_<slug>` con los métodos por defecto y `phoneOrHolder` vacío (o el teléfono del negocio si se decide).
3. Corregir los datos existentes: cada cuenta debe tener su propio número o quedar vacío hasta que lo configure.

### P0-2. Escrituras cruzadas por ID

Rutas que reciben un `id`/`ventifyId` y actualizan/borran **sin** `.eq('restaurant_id', tenantId)` ni validación previa de dueño:

- `app/api/admin/categories/[id]/route.ts` → PUT y DELETE.
- `app/api/admin/product-mappings/[ventifyId]/route.ts` → PUT y DELETE.
- `app/api/admin/media/[id]/route.ts` → PUT y DELETE.
- `app/api/admin/staff/[id]/route.ts` → PUT y DELETE.
- `app/api/admin/customers/[id]/route.ts` → PUT y DELETE (el GET solo valida si `restaurant_id` no es NULL).

**Impacto:** un administrador autenticado de una cuenta puede modificar o borrar datos de otra si conoce el UUID. No requiere ser superadmin.

**Extra:** al crear un producto (`POST /api/admin/product-mappings`), el `category_id` que llega en el body no se valida contra el tenant. Un admin podría asignar su producto a una categoría de otra cuenta. Hoy no hay vínculos cruzados (0 de 360), pero la API lo permite.

**Fix:** obtener el `restaurant_id` del registro antes de mutar y compararlo con el tenant de la sesión; además añadir `.eq('restaurant_id', tenantId)` a la consulta de update/delete. Para superadmin, permitir explícitamente. Validar que `category_id` pertenezca al mismo tenant antes de insertar/actualizar un producto.

### P0-3. El PUT de settings puede escribir en otra cuenta

En `app/api/admin/settings/route.ts`:

```ts
const explicitSlug = (
  url.searchParams.get('slug') ||
  url.searchParams.get('storeSlug') ||
  req.headers.get('x-restaurant-id') ||
  req.headers.get('x-account-id') ||
  value?.slug ||                    // ← controlado por el body
  auth.user?.storeSlug ||
  auth.user?.restaurantId ||
  ''
)
```

Luego construye `targetKey = `${key}_${targetSlug}``. Aunque `resolveTenantFromRequest` protege las rutas privadas derivando el tenant del token, **este bloque vuelve a leer slug/header/body** y no valida que coincida con el tenant del usuario. Un admin podría guardar `komi_store_settings_el-bajonero` o `restaurant_sunat_settings_otro` cambiando el slug.

**Fix:** para usuarios no-superadmin, forzar `targetSlug` al slug/id del token y rechazar cualquier slug distinto. No usar `value.slug` para autorización.

### P0-4. Media es global

`app/api/admin/media/route.ts`:

- GET público: `select ... from media where is_active = true` sin `restaurant_id`.
- POST: inserta sin `restaurant_id`.
- `[id]`: actualiza/borra por ID sin tenant.

**Datos:** las 9 filas actuales tienen `restaurant_id = NULL` (son de Qué Bravazo). La tienda solo usa media para Qué Bravazo, pero el admin de cualquier cuenta ve y puede editar la misma galería. Si una cuenta sube media, se mezcla con las demás.

**Fix:** agregar `restaurant_id` a `media`; filtrar GET por tenant (o por `?slug=`), asignar en POST, validar en PUT/DELETE y hacer backfill de las 9 filas a Qué Bravazo.

### P0-5. Facturación global

`lib/services/billing.service.ts`:

- `getNextCorrelative()` busca `invoice_series` solo por `serie`, sin `restaurant_id`.
- Inserta `issued_invoices` **sin** `restaurant_id`, aunque la columna existe.
- La tabla `invoice_series` está vacía hoy, pero el primer tenant que emita `B001` creará una serie global; el siguiente reutilizará el mismo correlativo.

**Impacto:** correlativos compartidos y comprobantes no atribuibles a una cuenta. Es un problema fiscal, no solo de privacidad.

**Fix:** pasar `restaurant_id` a `getNextCorrelative`, usar `invoice_series` con unique `(restaurant_id, serie)` y guardar `restaurant_id` en `issued_invoices`. Migrar la tabla antes de emitir el primer comprobante real.

**Además, la ruta de emisión tiene un bypass de autenticación:**

```ts
// app/api/invoices/issue/route.ts
if (auth.user && !auth.authorized) {
  return unauthorizedAdminResponse(...);
}
```

Si no hay token, `auth.user` es `undefined`, la condición no se cumple y la ruta continúa. Un usuario no autenticado puede emitir un comprobante para el tenant que indique en `?slug=`. Debe cambiarse a `if (!auth.authorized) return ...`.

### P0-6. Órdenes NULL y el tenant por defecto

En `app/api/admin/orders/route.ts` y `app/api/waiter/orders/route.ts`:

```ts
// tenant por defecto
query = query.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
```

**Datos:** 136 pedidos NULL, casi todos de Qué Bravazo. Hoy no se ve una fuga de otra cuenta, pero cualquier pedido nuevo que se inserte sin `restaurant_id` (por un fallback o por una ruta antigua) aparecerá en Qué Bravazo. Además, el filtro por nombre de mesero (`waiter_name.ilike`) puede mezclar pedidos de otras cuentas si hay nombres repetidos.

**Fix:** backfill de `restaurant_id` usando `admin_users.restaurant_id` del `waiter_id`; después prohibir NULL en `waiter_orders` y quitar el `or ... is.null` para el tenant por defecto. Para pedidos históricos sin usuario, asignarlos explícitamente a Qué Bravazo.

**Dos causas adicionales de contaminación:**

1. En `app/api/orders/route.ts`, si el primer insert falla por **cualquier** motivo, se reintenta borrando `restaurant_id`:
   ```ts
   const fallbackRecord: any = { ...orderRecord };
   delete fallbackRecord.restaurant_id;
   ```
   Eso puede crear pedidos NULL de forma silenciosa. El reintento solo debería borrar la columna si el error es específicamente por `restaurant_id`, y aun así debería registrarse como error.
2. El descuento de stock tiene un fallback por título **sin filtro de tenant**:
   ```ts
   if (!matchedProd && itemTitle) {
     const { data: titleMatched } = await supabase
       .from('product_mappings')
       .select(...)
       .ilike('title', itemTitle)
       .limit(1);
     matchedProd = titleMatched?.[0];
   }
   ```
   Si dos cuentas tienen un producto con el mismo nombre (por ejemplo “Coca Cola”), un pedido de A puede descontar stock de B. Ocurre en `app/api/orders/route.ts` y en `app/api/waiter/orders/route.ts`. El fallback debe filtrar por `restaurant_id` o eliminarse.

### P0-7. Configuración de cocina global

`product_kitchen_settings` y `category_kitchen_settings` se guardan como una sola fila global en `site_settings`. Cualquier cuenta que cambie “enviar a cocina” de un producto/categoría modifica el mapa que leen todos.

**Fix:** usar claves por tenant (`product_kitchen_settings_<slug>`, `category_kitchen_settings_<slug>`) o una tabla con `restaurant_id`.

### P0-8. Superadmin con datos de Qué Bravazo como fallback

`lib/services/superadmin.service.ts`:

```ts
const restaurantSettings = await this.getSetting<any>('restaurant_settings', {});
...
ownerEmail: owner?.email || r.email || restaurantSettings?.email || 'contacto@quebravazo.pe',
phone: r.phone || restaurantSettings?.phone || '946826535',
address: r.address || restaurantSettings?.address || 'Urb. Los Jardines de San Andrés, Pisco, Ica',
```

Si una cuenta no tiene teléfono/email/dirección, el panel de superadmin muestra los de Qué Bravazo. No es una fuga al cliente, pero contamina la gestión y puede llevar a decisiones equivocadas.

**Fix:** usar los datos de la propia cuenta; si faltan, mostrar vacío o “Sin dato”, nunca el valor de otro tenant.

### P0-9. El registro no crea métodos de pago por cuenta

`app/api/admin/register/route.ts` crea `restaurant_settings_<slug>`, `komi_store_settings_<slug>` y módulos, pero **no** `komi_payment_methods_settings_<slug>`. Eso explica por qué las cuentas nuevas caen en el fallback global.

**Fix:** añadir la creación de la configuración de pagos en el registro, con teléfonos vacíos y métodos por defecto.

### P0-10. Restricciones globales que impiden la unicidad por cuenta

En el esquema:

- `categories.slug` es `UNIQUE` global (debería ser `(restaurant_id, slug)`).
- `product_mappings.ventify_id` es `UNIQUE` global (debería ser `(restaurant_id, ventify_id)`).
- `invoice_series.serie` es `UNIQUE` global (debería ser `(restaurant_id, serie)`).
- `site_settings.key` es `UNIQUE` global (debería ser `(restaurant_id, key)`).
- `order_seq` solo tiene `day_key`, sin `restaurant_id`.

El código de categorías ya trabaja alrededor del `slug` global añadiendo prefijos, pero eso produce slugs artificiales y no escala. Las otras restricciones impedirán que dos cuentas usen el mismo identificador natural.

---

## 5. Lo que ya está bien

- `resolveTenantFromRequest` deriva el tenant del token en rutas privadas y evita que un usuario normal cambie `?slug=` para leer otro tenant. El problema es que algunas rutas **no usan el tenant resuelto** para el `where` de escritura.
- Los 360 productos y 88 categorías actuales están correctamente asignados; no hay vínculos producto→categoría cruzados.
- La tienda pública usa `restaurants.phone` y los ajustes del slug; no se detectó el teléfono de Qué Bravazo en la tienda de otra cuenta.
- Mesas, horarios y turnos de caja usan claves por slug y, en general, filtran por tenant.
- `komi_saas_payment_settings` global es correcto: es la cuenta de cobro de Komi, no la de cada restaurante.

---

## 6. Plan de remediación recomendado

### Fase 0 — antes de seguir operando (P0)

1. **Cortar el fallback de pagos:** en `settings/route.ts`, para `komi_payment_methods_settings` de un tenant no-default, devolver solo la clave del tenant o `null`; nunca el global.
2. **Sembrar pagos al registrar:** crear `komi_payment_methods_settings_<slug>` en `register/route.ts`.
3. **Corregir datos actuales:** reemplazar `946826535` por el número de cada cuenta en las 4 claves existentes; crear las 5 faltantes con datos vacíos o los del negocio.
4. **Validar dueño en todos los `[id]`:** productos, categorías, media, staff, clientes. Añadir `.eq('restaurant_id', tenantId)` en update/delete y un `GET` previo para verificar.
5. **Forzar el tenant en el PUT de settings:** ignorar `slug`, `x-restaurant-id` y `value.slug` para no-superadmin.
6. **Aislar media:** agregar `restaurant_id`, backfill a Qué Bravazo, filtrar GET y asignar en POST.
7. **Facturación:** agregar `restaurant_id` a `invoice_series` y `issued_invoices`; pasar el tenant a `getNextCorrelative`.
8. **Cerrar el bypass de `/api/invoices/issue`:** exigir `auth.authorized` siempre, no solo cuando hay `auth.user`.
9. **Órdenes NULL:** backfill desde `admin_users`; luego `NOT NULL` y quitar el `is.null` del tenant por defecto.

### Fase 1 — arquitectura (P1)

1. Migrar `site_settings` a unicidad `(restaurant_id, key)`, con `restaurant_id` obligatorio para ajustes de tenant y NULL solo para ajustes globales de plataforma.
2. Cambiar las restricciones globales:
   - `categories`: unique `(restaurant_id, slug)`.
   - `product_mappings`: unique `(restaurant_id, ventify_id)`.
   - `invoice_series`: unique `(restaurant_id, serie)`.
3. Poner `restaurant_id NOT NULL` en: `products`, `categories`, `product_mappings`, `waiter_orders`, `customers`, `media`, `menu_schedules`, `restaurant_tables`, `cash_shifts`, `cash_movements`, `issued_invoices`.
4. Estandarizar una sola fuente de verdad para pagos. Hoy hay al menos cuatro:
   - `restaurants.settings` (`yape_number`, `yape_holder`, casi vacío),
   - `komi_store_settings_<slug>` (`yapeNumber`, `yapeHolder`),
   - `komi_payment_methods_settings_<slug>` (`methods[]`),
   - `owner/yape-config` (`admin_users.yape_qr_url`, `yape_name`).
   Recomendación: `restaurants.settings` o una tabla `restaurant_payment_methods` con `restaurant_id`; el resto como caché/derivado.
5. Eliminar claves duplicadas/orfantas (`..._district51`, `komi_store_settings_quebravazo` vacío, etc.).
6. Unificar módulos por `restaurant_id` (hoy hay `komi_account_modules_<slug>` y `..._<id>`).
7. Eliminar o aislar `/api/daily-menu` (hoy es global y devuelve el menú de Qué Bravazo).

### Fase 2 — hardening (P2)

1. RLS: la app usa `createAdminClient()` (service role) en casi todas las rutas, por lo que RLS **no protege**. Si se quiere defensa en profundidad, usar un cliente con JWT del usuario o mantener el filtro obligatorio en código y agregar pruebas.
2. Tests de aislamiento: para cada endpoint con ID, probar que un admin de A recibe 403/404 al intentar leer/editar/borrar un recurso de B.
3. Auditoría de escrituras: log de `restaurant_id`, `user_id`, recurso y acción.
4. Validación de slug en PUT/GET: el slug debe resolver al tenant de la sesión, no a un parámetro libre.

---

## 7. Consultas de diagnóstico útiles

### Detectar pedidos sin tenant

```sql
select restaurant_id, count(*)
from waiter_orders
group by restaurant_id
order by count(*) desc;

select waiter_id, waiter_name, count(*)
from waiter_orders
where restaurant_id is null
group by waiter_id, waiter_name
order by count(*) desc;
```

### Backfill de pedidos NULL desde el usuario

```sql
update waiter_orders o
set restaurant_id = u.restaurant_id
from admin_users u
where o.restaurant_id is null
  and o.waiter_id = u.id
  and u.restaurant_id is not null;
```

### Detectar productos con categoría de otra cuenta

```sql
select p.id, p.title, p.restaurant_id as product_rest, c.restaurant_id as category_rest
from product_mappings p
join categories c on c.id = p.category_id
where p.restaurant_id is distinct from c.restaurant_id;
```

### Detectar claves de settings sin `restaurant_id`

```sql
select key, restaurant_id
from site_settings
where restaurant_id is null
order by key;
```

### Detectar métodos de pago con el número de Qué Bravazo

```sql
select key, value
from site_settings
where key like 'komi_payment_methods_settings%'
  and value::text like '%946826535%';
```

---

## 8. Checklist de aceptación

- [ ] Ninguna cuenta no-default recibe `komi_payment_methods_settings` global.
- [ ] Cada cuenta tiene su propia clave de pagos y su Yape/Plin correcto.
- [ ] Un admin de A no puede leer/editar/borrar productos, categorías, media, staff ni clientes de B por ID.
- [ ] El PUT de settings ignora slug/header/body para no-superadmin.
- [ ] `media` tiene `restaurant_id` y el GET filtra por tenant.
- [ ] `issued_invoices` guarda `restaurant_id` y los correlativos son por cuenta.
- [ ] `/api/invoices/issue` rechaza siempre las peticiones sin sesión válida.
- [ ] `waiter_orders.restaurant_id` ya no tiene NULL y el tenant por defecto no incluye NULL.
- [ ] El descuento de stock por título siempre filtra por `restaurant_id`.
- [ ] `site_settings` usa `(restaurant_id, key)` o un mecanismo equivalente con integridad.
- [ ] No quedan claves duplicadas/orfantas.
- [ ] Tests de aislamiento pasan para cada endpoint con ID.

---

## 9. Conclusión

**No, hoy cada cuenta no tiene garantizados sus datos únicos.** Los productos y categorías están bien separados en los datos actuales, y el teléfono público sí es por cuenta; pero **Yape/Plin está contaminado con el número de Qué Bravazo en todas las cuentas**, la configuración se aísla por sufijo de texto, y varias rutas de escritura no validan el dueño del recurso.

Lo más urgente es cortar el fallback de pagos y cerrar las escrituras cruzadas por ID. Después conviene migrar `site_settings` y las restricciones únicas a un modelo por `restaurant_id`, para que el aislamiento no dependa de que el código recuerde añadir el sufijo correcto.
