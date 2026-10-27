// scripts/sanitize-payment-settings.mjs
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
};

async function run() {
  console.log('🛡️ Iniciando saneamiento de métodos de pago (Yape/Plin)...\n');

  // 1. Obtener todos los restaurantes registrados
  const resRest = await fetch(`${supabaseUrl}/rest/v1/restaurants?select=id,slug,name,phone`, { headers });
  const restaurants = await resRest.json();

  console.log(`Se encontraron ${restaurants.length} restaurantes.\n`);

  for (const r of restaurants) {
    const slug = r.slug;
    if (slug === 'quebravazo') {
      console.log(`- Qué Bravazo (tenant default): se mantiene su número oficial 946826535.`);
      continue;
    }

    const key = `komi_payment_methods_settings_${slug}`;
    const cleanPhone = (r.phone || '').replace(/\D/g, '').slice(-9) || '';

    // Obtener configuración actual si existe
    const resCur = await fetch(`${supabaseUrl}/rest/v1/site_settings?key=eq.${encodeURIComponent(key)}&select=key,value`, { headers });
    const current = await resCur.json();

    let payConfig;
    if (current && current.length > 0 && current[0].value) {
      payConfig = current[0].value;
      if (Array.isArray(payConfig.methods)) {
        payConfig.methods = payConfig.methods.map((m) => {
          if (m.id === 'yape' || m.id === 'plin') {
            // Reemplazar el número de Qué Bravazo por el teléfono propio del negocio o vacío
            return {
              ...m,
              phoneOrHolder: cleanPhone,
            };
          }
          return m;
        });
      }
    } else {
      // Si no existe, crear la configuración por defecto aislada
      payConfig = {
        methods: [
          { id: 'efectivo', name: 'Efectivo', type: 'efectivo', enabled: true, commission: 0, commissionRule: 'negocio', reportCategory: 'efectivo' },
          { id: 'yape', name: 'Yape', type: 'digital', enabled: Boolean(cleanPhone), commission: 0, phoneOrHolder: cleanPhone, commissionRule: 'negocio', reportCategory: 'digital' },
          { id: 'plin', name: 'Plin', type: 'digital', enabled: false, commission: 0, phoneOrHolder: cleanPhone, commissionRule: 'negocio', reportCategory: 'digital' },
          { id: 'transferencia', name: 'Transferencia', type: 'digital', enabled: false, commission: 0, phoneOrHolder: '', commissionRule: 'negocio', reportCategory: 'digital' },
          { id: 'tarjeta', name: 'Tarjeta / CULQI', type: 'terminal_pos', enabled: true, provider: 'Culqi', commission: 4, terminalName: 'CULQI', commissionRule: 'negocio', reportCategory: 'tarjeta' },
          { id: 'mixto', name: 'Mixto', type: 'mixto', enabled: true, commission: 0, commissionRule: 'negocio', reportCategory: 'tarjeta' },
          { id: 'creditos', name: 'Créditos', type: 'creditos', enabled: false, commission: 0, commissionRule: 'negocio', reportCategory: 'creditos' }
        ],
        allowMixed: true,
        allowFastSale: true,
        defaultMethod: 'Efectivo'
      };
    }

    let upsertRes;
    if (current && current.length > 0) {
      upsertRes = await fetch(`${supabaseUrl}/rest/v1/site_settings?key=eq.${encodeURIComponent(key)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          value: payConfig,
          restaurant_id: r.id,
        }),
      });
    } else {
      upsertRes = await fetch(`${supabaseUrl}/rest/v1/site_settings`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          key,
          value: payConfig,
          restaurant_id: r.id,
        }),
      });
    }

    if (upsertRes.ok) {
      console.log(`  ✅ ${r.name} (${slug}) -> Yape/Plin configurado con: "${cleanPhone || 'Vacío (a configurar)'}"`);
    } else {
      console.error(`  ❌ Error guardando para ${slug}:`, await upsertRes.text());
    }
  }

  console.log('\n🎉 Saneamiento de métodos de pago finalizado con éxito.');
}

run().catch(console.error);
