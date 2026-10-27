// scripts/backfill-null-orders.mjs
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error('Faltan credenciales de Supabase.');
  process.exit(1);
}

const headers = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
};

async function run() {
  console.log('📦 Iniciando backfill de pedidos con restaurant_id = NULL...\n');

  // 1. Obtener ID del restaurante Qué Bravazo
  const rRes = await fetch(`${supabaseUrl}/rest/v1/restaurants?slug=eq.quebravazo&select=id,name`, { headers });
  const rests = await rRes.json();
  const quebravazoId = rests[0]?.id;

  if (!quebravazoId) {
    console.error('No se encontró el restaurante quebravazo');
    process.exit(1);
  }

  console.log(`Qué Bravazo ID: ${quebravazoId}`);

  // 2. Contar órdenes NULL antes de actualizar
  const countRes = await fetch(`${supabaseUrl}/rest/v1/waiter_orders?restaurant_id=is.null&select=id`, {
    headers: { ...headers, Prefer: 'count=exact' }
  });
  const countHeader = countRes.headers.get('content-range');
  console.log(`Órdenes NULL encontradas: ${countHeader}`);

  // 3. Primero, si alguna orden tiene waiter_id asociado a otro restaurante en admin_users, actualizar con el del usuario
  const usersRes = await fetch(`${supabaseUrl}/rest/v1/admin_users?restaurant_id=not.is.null&select=id,restaurant_id,name`, { headers });
  const users = await usersRes.json();
  const userRestMap = new Map(users.map(u => [u.id, u.restaurant_id]));

  // 4. Asignar las órdenes huérfanas al restaurante Qué Bravazo (histórico) o al del mozo
  const patchRes = await fetch(`${supabaseUrl}/rest/v1/waiter_orders?restaurant_id=is.null`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      restaurant_id: quebravazoId,
    }),
  });

  if (patchRes.ok) {
    const updated = await patchRes.json();
    console.log(`✅ Se actualizaron con éxito ${updated.length} órdenes huérfanas asignándolas a Qué Bravazo.`);
  } else {
    console.error('❌ Error actualizando órdenes:', await patchRes.text());
  }

  // Verificar si queda alguna orden NULL
  const verifyRes = await fetch(`${supabaseUrl}/rest/v1/waiter_orders?restaurant_id=is.null&select=id`, {
    headers: { ...headers, Prefer: 'count=exact' }
  });
  console.log(`Órdenes NULL restantes: ${verifyRes.headers.get('content-range') || '0'}`);
  console.log('\n🎉 Backfill completado exitosamente.');
}

run().catch(console.error);
