// scripts/verify-isolation.mjs
// Verification script for multi-tenant isolation remediation
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_KEY");
  process.exit(1);
}

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
};

async function main() {
  console.log("=== Multi-Tenant Verification ===");

  // 1. Verify waiter_orders null restaurant_id
  const ordersRes = await fetch(
    `${SUPABASE_URL}/rest/v1/waiter_orders?select=id&restaurant_id=is.null`,
    { headers }
  );
  const nullOrders = await ordersRes.json();
  console.log(`[P0-6] waiter_orders with restaurant_id IS NULL: ${nullOrders.length} (Expected: 0)`);

  // 2. Verify media gallery null restaurant_id
  const mediaRes = await fetch(
    `${SUPABASE_URL}/rest/v1/media?select=id&restaurant_id=is.null`,
    { headers }
  );
  const nullMedia = await mediaRes.json();
  console.log(`[P0-4] media with restaurant_id IS NULL: ${nullMedia.length} (Expected: 0)`);

  // 3. Verify payment settings in site_settings
  const settingsRes = await fetch(
    `${SUPABASE_URL}/rest/v1/site_settings?key=like.komi_payment_methods_settings_%25&select=key,restaurant_id,value`,
    { headers }
  );
  const paymentSettings = await settingsRes.json();
  console.log(`[P0-1] payment settings found: ${paymentSettings.length}`);
  
  let leaksFound = 0;
  for (const s of paymentSettings) {
    const isQB = s.key === 'komi_payment_methods_settings_quebravazo';
    const val = typeof s.value === 'string' ? JSON.parse(s.value) : s.value;
    const yapePhone = val?.yape?.phone || '';
    if (!isQB && yapePhone === '946826535') {
      console.error(`LEAK DETECTED in ${s.key}: Phone is still Qué Bravazo's 946826535!`);
      leaksFound++;
    }
    if (!s.restaurant_id) {
      console.warn(`WARNING: ${s.key} has null restaurant_id`);
    }
  }

  if (leaksFound === 0) {
    console.log("[P0-1] PASS: No payment phone leaks detected across tenant settings.");
  } else {
    console.error(`[P0-1] FAIL: ${leaksFound} leaks detected.`);
  }

  console.log("=== Verification Complete ===");
}

main().catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});
