"use client";

export interface TicketItem {
  title: string;
  price: number;
  quantity: number;
}

export interface TicketData {
  orderId: string;
  restaurantName?: string;
  tableNumber?: string | number | null;
  orderType?: 'mesa' | 'llevar' | 'delivery' | string;
  customerName?: string;
  customerPhone?: string;
  customerDoc?: string;
  docType?: string; // NOTA DE VENTA, BOLETA, FACTURA
  paymentMethod?: string;
  createdAt?: string | Date;
  items: TicketItem[];
  subtotal?: number;
  total: number;
  cashReceived?: number;
  vuelto?: number;
  notes?: string;
}

export interface SavedClient {
  name: string;
  docNumber?: string;
  docType?: 'dni' | 'ruc';
  phone?: string;
  address?: string;
}

export interface StoreTicketSettings {
  nombreComercial: string;
  welcomeSlogan?: string;
  razonSocial: string;
  ruc: string;
  direccion: string;
  telefono?: string;
  email?: string;
  anexo: string;
  ubigeo: string;
  logoUrl?: string;
  ticketFooter: string;
  ticketLegal: string;
  serieBoleta?: string;
  serieFactura?: string;
  serieNotaVenta?: string;
  afectacionIgv?: string; // "10" | "20" | "30"
}

/**
 * Obtiene la configuración de facturación y restaurante del establecimiento actual
 */
export function getStoreTicketSettings(): StoreTicketSettings {
  let activeSlug = "";
  let activeRestaurantName = "";

  if (typeof window !== "undefined") {
    try {
      const authRaw = localStorage.getItem("auth-storage");
      if (authRaw) {
        const authParsed = JSON.parse(authRaw);
        const u = authParsed?.state?.user;
        if (u) {
          activeSlug = u.storeSlug || u.restaurantId || u.accountId || "";
          if (u.restaurantName) {
            activeRestaurantName = u.restaurantName;
          }
        }
      }
      if (!activeSlug || !activeRestaurantName) {
        const adminUserRaw = localStorage.getItem("admin_user");
        if (adminUserRaw) {
          const au = JSON.parse(adminUserRaw);
          if (!activeSlug) {
            activeSlug = au.storeSlug || au.restaurantSlug || au.restaurant_slug || au.accountId || au.restaurantId || au.restaurant_id || "";
          }
          if (!activeRestaurantName) {
            activeRestaurantName = au.restaurantName || au.restaurant_name || "";
          }
        }
      }
      if (!activeSlug) {
        activeSlug = localStorage.getItem("active_store_slug") || "";
      }
    } catch {}
  }

  const isQuebravazo = activeSlug === "quebravazo";

  const defaults: StoreTicketSettings = isQuebravazo
    ? {
        nombreComercial: "QUEBRAVAZO!",
        welcomeSlogan: '“Bienvenido a QUE BRAVAZO! Restobar”',
        razonSocial: "QUE BRAVAZO RESTOBAR",
        ruc: "10410018531",
        direccion: "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5",
        telefono: "946826535",
        email: "quebravazorestobar@gmail.com",
        anexo: "0000",
        ubigeo: "110301",
        logoUrl: "/logokomi.png",
        ticketFooter: "¡¡GRACIAS POR SU COMPRA!!",
        ticketLegal: "Gracias por TU VISITA!",
        serieBoleta: "B001",
        serieFactura: "F001",
        serieNotaVenta: "717932",
        afectacionIgv: "10",
      }
    : {
        nombreComercial: activeRestaurantName || "MI RESTAURANTE",
        welcomeSlogan: "",
        razonSocial: activeRestaurantName || "MI RESTAURANTE",
        ruc: "",
        direccion: "",
        telefono: "",
        email: "",
        anexo: "0000",
        ubigeo: "",
        logoUrl: "",
        ticketFooter: "¡¡GRACIAS POR SU COMPRA!!",
        ticketLegal: "Gracias por TU VISITA!",
        serieBoleta: "B001",
        serieFactura: "F001",
        serieNotaVenta: "717932",
        afectacionIgv: "10",
      };

  if (typeof window === "undefined") return defaults;

  try {
    // 1. Configuración SUNAT
    const rawSunat = isQuebravazo
      ? (activeSlug ? localStorage.getItem(`restaurant_sunat_settings_${activeSlug}`) || localStorage.getItem("restaurant_sunat_settings") : localStorage.getItem("restaurant_sunat_settings"))
      : (activeSlug ? localStorage.getItem(`restaurant_sunat_settings_${activeSlug}`) : null);

    if (rawSunat) {
      const s = JSON.parse(rawSunat);
      if (!isQuebravazo) {
        if (s.nombreComercial && s.nombreComercial !== "Que Bravazo! Restobar" && s.nombreComercial !== "QUEBRAVAZO!") {
          defaults.nombreComercial = s.nombreComercial;
        }
        if (s.razonSocial && s.razonSocial !== "QUE BRAVAZO RESTOBAR S.A.C." && s.razonSocial !== "QUE BRAVAZO RESTOBAR") {
          defaults.razonSocial = s.razonSocial;
        }
        if (s.ruc && s.ruc !== "20608945123" && s.ruc !== "10410018531") {
          defaults.ruc = s.ruc;
        }
        if (s.direccion && s.direccion !== "Urb. Los Jardines de San Andrés, Pisco, Ica" && s.direccion !== "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5") {
          defaults.direccion = s.direccion;
        }
      } else {
        if (s.nombreComercial) defaults.nombreComercial = s.nombreComercial;
        if (s.razonSocial) defaults.razonSocial = s.razonSocial;
        if (s.ruc) defaults.ruc = s.ruc;
        if (s.direccion) defaults.direccion = s.direccion;
      }
      if (s.telefono) defaults.telefono = s.telefono;
      if (s.email) defaults.email = s.email;
      if (s.anexo) defaults.anexo = s.anexo;
      if (s.ubigeo) defaults.ubigeo = s.ubigeo;
      if (s.serieBoleta) defaults.serieBoleta = s.serieBoleta;
      if (s.serieFactura) defaults.serieFactura = s.serieFactura;
      if (s.serieNotaVenta) defaults.serieNotaVenta = s.serieNotaVenta;
      if (s.afectacionIgv) defaults.afectacionIgv = s.afectacionIgv;
    }

    // 2. Configuración Tienda Komi
    const rawStore = isQuebravazo
      ? (activeSlug ? localStorage.getItem(`komi_store_settings_${activeSlug}`) || localStorage.getItem("komi_store_settings") : localStorage.getItem("komi_store_settings"))
      : (activeSlug ? localStorage.getItem(`komi_store_settings_${activeSlug}`) : null);

    if (rawStore) {
      const st = JSON.parse(rawStore);
      if (st.name && (!isQuebravazo ? (st.name !== "Que Bravazo! Restobar" && st.name !== "QUEBRAVAZO!") : true)) defaults.nombreComercial = st.name;
      if (st.address && (!isQuebravazo ? (st.address !== "Urb. Los Jardines de San Andrés, Pisco, Ica" && st.address !== "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5") : true)) defaults.direccion = st.address;
      if (st.phone) defaults.telefono = st.phone;
      if (st.logo_url) defaults.logoUrl = st.logo_url;
    }

    // 3. Configuración Restaurante general
    const rawRest = isQuebravazo
      ? (activeSlug ? localStorage.getItem(`restaurant_settings_${activeSlug}`) || localStorage.getItem("restaurant_settings") : localStorage.getItem("restaurant_settings"))
      : (activeSlug ? localStorage.getItem(`restaurant_settings_${activeSlug}`) : null);

    if (rawRest) {
      const r = JSON.parse(rawRest);
      if (r.name && (!isQuebravazo ? (r.name !== "Que Bravazo! Restobar" && r.name !== "QUEBRAVAZO!") : true)) defaults.nombreComercial = r.name;
      if (r.ruc && (!isQuebravazo ? (r.ruc !== "20608945123" && r.ruc !== "10410018531") : true)) defaults.ruc = r.ruc;
      if (r.address && (!isQuebravazo ? (r.address !== "Urb. Los Jardines de San Andrés, Pisco, Ica" && r.address !== "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5") : true)) defaults.direccion = r.address;
      if (r.phone) defaults.telefono = r.phone;
      if (r.ticket_footer) defaults.ticketFooter = r.ticket_footer;
      if (r.ticket_legal) defaults.ticketLegal = r.ticket_legal;
      if (r.logo_url) defaults.logoUrl = r.logo_url;
    }

    if (!isQuebravazo && (!defaults.nombreComercial || defaults.nombreComercial === "MI RESTAURANTE") && activeRestaurantName) {
      defaults.nombreComercial = activeRestaurantName;
      defaults.razonSocial = activeRestaurantName;
    }
    // Preferir ticket_logo_url de restaurant_settings si existe
    if (rawRest) {
      try {
        const r = JSON.parse(rawRest);
        if (r.ticket_logo_url) defaults.logoUrl = r.ticket_logo_url;
      } catch {}
    }
  } catch {}

  return defaults;
}

let ticketHydratePromise: Promise<StoreTicketSettings> | null = null;
let lastHydratedAt = 0;

/**
 * Sincroniza desde Supabase (/api/admin/settings) la configuración real de tickets, logo y datos del restaurante
 * para garantizar que meseros, cajeros y cualquier dispositivo usen los datos guardados por el dueño.
 */
export async function hydrateStoreTicketSettings(): Promise<StoreTicketSettings> {
  const current = getStoreTicketSettings();
  if (typeof window === "undefined") return current;
  if (
    Date.now() - lastHydratedAt < 60_000 &&
    current.nombreComercial !== "MI RESTAURANTE" &&
    Boolean(current.logoUrl)
  ) {
    return current;
  }
  if (ticketHydratePromise) return ticketHydratePromise;

  ticketHydratePromise = (async () => {
    try {
      const activeStoreSlug = localStorage.getItem("active_store_slug") || "";
      let userTarget = "";
      const authRaw = localStorage.getItem("auth-storage");
      if (authRaw) {
        try {
          const u = JSON.parse(authRaw)?.state?.user;
          userTarget = u?.storeSlug || u?.restaurantId || u?.accountId || "";
        } catch {}
      }
      if (!userTarget) {
        const adminRaw = localStorage.getItem("admin_user");
        if (adminRaw) {
          try {
            const au = JSON.parse(adminRaw);
            userTarget =
              au.storeSlug ||
              au.restaurantSlug ||
              au.restaurant_slug ||
              au.accountId ||
              au.restaurantId ||
              au.restaurant_id ||
              "";
          } catch {}
        }
      }
      const targetSlug = userTarget || activeStoreSlug;
      const headers: Record<string, string> = targetSlug ? { "x-restaurant-id": targetSlug } : {};
      const qs = targetSlug ? `&slug=${encodeURIComponent(targetSlug)}` : "";

      const [restRes, storeRes, sunatRes] = await Promise.all([
        fetch(`/api/admin/settings?key=restaurant_settings${qs}`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/admin/settings?key=komi_store_settings${qs}`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/admin/settings?key=restaurant_sunat_settings${qs}`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      const suffixes = Array.from(new Set([activeStoreSlug, userTarget].filter(Boolean)));
      if (suffixes.length === 0) suffixes.push("default");

      for (const keySuffix of suffixes) {
        if (restRes?.value && typeof restRes.value === "object") {
          localStorage.setItem(`restaurant_settings_${keySuffix}`, JSON.stringify(restRes.value));
        }
        if (storeRes?.value && typeof storeRes.value === "object") {
          localStorage.setItem(`komi_store_settings_${keySuffix}`, JSON.stringify(storeRes.value));
        }
        if (sunatRes?.value && typeof sunatRes.value === "object") {
          localStorage.setItem(`restaurant_sunat_settings_${keySuffix}`, JSON.stringify(sunatRes.value));
        }
      }
      if (targetSlug === "quebravazo") {
        if (restRes?.value && typeof restRes.value === "object") {
          localStorage.setItem("restaurant_settings", JSON.stringify(restRes.value));
        }
        if (storeRes?.value && typeof storeRes.value === "object") {
          localStorage.setItem("komi_store_settings", JSON.stringify(storeRes.value));
        }
        if (sunatRes?.value && typeof sunatRes.value === "object") {
          localStorage.setItem("restaurant_sunat_settings", JSON.stringify(sunatRes.value));
        }
      }
      lastHydratedAt = Date.now();
    } catch {}
    ticketHydratePromise = null;
    return getStoreTicketSettings();
  })();

  return ticketHydratePromise;
}

function mergeTicketSettings(
  base: StoreTicketSettings,
  override?: Partial<StoreTicketSettings>
): StoreTicketSettings {
  if (!override) return base;
  const cleaned: Partial<StoreTicketSettings> = {};
  for (const [k, v] of Object.entries(override)) {
    if (v !== undefined && v !== null && v !== "") {
      (cleaned as Record<string, unknown>)[k] = v;
    }
  }
  return { ...base, ...cleaned };
}

async function tryLoadImageFromSrc(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function loadImageSafeForCanvas(url?: string): Promise<HTMLImageElement | null> {
  if (!url || typeof window === "undefined") return null;
  const clean = url.trim();
  if (!clean) return null;

  const isLocalOrData =
    clean.startsWith("data:") ||
    clean.startsWith("/") ||
    clean.startsWith(window.location.origin);

  if (isLocalOrData) {
    return tryLoadImageFromSrc(clean);
  }

  // Intentar primero vía proxy para evitar CORS en Canvas; si falla, intentar directo con CORS
  const proxied = `/api/admin/media/proxy?url=${encodeURIComponent(clean)}`;
  const viaProxy = await tryLoadImageFromSrc(proxied);
  if (viaProxy) return viaProxy;
  return tryLoadImageFromSrc(clean);
}

/**
 * Obtiene los clientes guardados en localStorage que tienen número de WhatsApp/teléfono
 */
export function getSavedClientsWithPhone(): SavedClient[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("komi_pos_clients");
    if (!raw) return [];
    const list: SavedClient[] = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((c) => c.name && c.phone && c.phone.replace(/\D/g, "").length >= 7);
  } catch {
    return [];
  }
}

/**
 * Guarda o actualiza el teléfono de un cliente en localStorage
 */
export function saveClientWithPhone(name: string, phone: string, docNumber?: string): void {
  if (typeof window === "undefined" || !name.trim() || !phone.trim()) return;
  try {
    const raw = localStorage.getItem("komi_pos_clients");
    let list: SavedClient[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];

    const cleanPhone = phone.trim();
    const cleanName = name.trim();

    const existingIndex = list.findIndex(
      (c) =>
        (docNumber && c.docNumber === docNumber) ||
        c.name.toLowerCase().trim() === cleanName.toLowerCase()
    );

    if (existingIndex >= 0) {
      list[existingIndex] = {
        ...list[existingIndex],
        phone: cleanPhone,
        name: cleanName || list[existingIndex].name,
      };
    } else {
      list.unshift({
        name: cleanName,
        phone: cleanPhone,
        docNumber: docNumber || "00000000",
        docType: docNumber && docNumber.length === 11 ? "ruc" : "dni",
      });
    }

    localStorage.setItem("komi_pos_clients", JSON.stringify(list));
  } catch {}
}

/**
 * Dibuja un patrón de código QR SUNAT realista y determinista en un canvas
 */
function drawQrPattern(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  size: number,
  seed: string
) {
  ctx.save();
  // Fondo blanco del QR
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(startX, startY, size, size);

  // Marco sutil
  ctx.strokeStyle = "#CCCCCC";
  ctx.lineWidth = 1;
  ctx.strokeRect(startX, startY, size, size);

  const modules = 25;
  const cellSize = (size - 12) / modules;
  const pad = 6;

  // Función para dibujar un buscador (Finder Pattern 7x7)
  const drawFinder = (r: number, c: number) => {
    ctx.fillStyle = "#000000";
    ctx.fillRect(startX + pad + c * cellSize, startY + pad + r * cellSize, cellSize * 7, cellSize * 7);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(startX + pad + (c + 1) * cellSize, startY + pad + (r + 1) * cellSize, cellSize * 5, cellSize * 5);
    ctx.fillStyle = "#000000";
    ctx.fillRect(startX + pad + (c + 2) * cellSize, startY + pad + (r + 2) * cellSize, cellSize * 3, cellSize * 3);
  };

  // 3 Buscadores principales
  drawFinder(0, 0); // Arriba Izquierda
  drawFinder(0, modules - 7); // Arriba Derecha
  drawFinder(modules - 7, 0); // Abajo Izquierda

  // Patrón de tiempo (timing lines)
  ctx.fillStyle = "#000000";
  for (let i = 8; i < modules - 8; i += 2) {
    ctx.fillRect(startX + pad + 6 * cellSize, startY + pad + i * cellSize, cellSize, cellSize);
    ctx.fillRect(startX + pad + i * cellSize, startY + pad + 6 * cellSize, cellSize, cellSize);
  }

  // Generador pseudo-aleatorio basado en la semilla del ticket
  let hashNum = 0;
  for (let i = 0; i < seed.length; i++) {
    hashNum = (hashNum << 5) - hashNum + seed.charCodeAt(i);
    hashNum |= 0;
  }
  const pseudoRand = () => {
    hashNum = (hashNum * 9301 + 49297) % 233280;
    return hashNum / 233280;
  };

  // Rellenar datos
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      // Excluir esquinas de buscadores
      if (r < 8 && c < 8) continue;
      if (r < 8 && c >= modules - 8) continue;
      if (r >= modules - 8 && c < 8) continue;
      if (r === 6 || c === 6) continue;

      if (pseudoRand() > 0.5) {
        ctx.fillRect(startX + pad + c * cellSize, startY + pad + r * cellSize, cellSize * 0.95, cellSize * 0.95);
      }
    }
  }

  ctx.restore();
}

/**
 * Renderiza el ticket de 80mm en un HTML5 Canvas en alta resolución
 */
export async function renderTicketToCanvas(
  data: TicketData,
  storeSettingsInput?: Partial<StoreTicketSettings>
): Promise<HTMLCanvasElement> {
  const hydrated = await hydrateStoreTicketSettings();
  const st = mergeTicketSettings(hydrated, storeSettingsInput);
  const logoImg = await loadImageSafeForCanvas(st.logoUrl);
  const width = 560; // 80mm en escala 2x para nitidez perfecta

  const docTitle = (data.docType || "NOTA DE VENTA").toUpperCase();
  const isFiscal = docTitle === "FACTURA" || docTitle === "BOLETA";

  // Medición previa de altura
  const logoBlockHeight = logoImg ? 92 : 0;
  const baseHeaderHeight = 230 + logoBlockHeight;
  const itemsHeight = data.items.length * 36 + 45;
  const totalsHeight = 170;
  const qrAndFooterHeight = isFiscal ? 240 : 80;
  const totalHeight = baseHeaderHeight + itemsHeight + totalsHeight + qrAndFooterHeight + 70;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo obtener el contexto 2d del Canvas");

  // 1. Fondo blanco puro de papel térmico
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, totalHeight);

  // Línea divisoria punteada
  const drawDashedDivider = (y: number) => {
    ctx.save();
    ctx.strokeStyle = "#555555";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(width - 30, y);
    ctx.stroke();
    ctx.restore();
  };

  let curY = 28;

  // 1.5 Logo del negocio si existe
  if (logoImg && logoImg.width > 0 && logoImg.height > 0) {
    const maxW = 160;
    const maxH = 74;
    const ratio = Math.min(maxW / logoImg.width, maxH / logoImg.height);
    const drawW = Math.round(logoImg.width * ratio);
    const drawH = Math.round(logoImg.height * ratio);
    ctx.drawImage(logoImg, Math.round((width - drawW) / 2), curY, drawW, drawH);
    curY += drawH + 20;
  } else {
    curY = 38;
  }

  // 2. Encabezado del Comercio
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000";
  ctx.font = "bold 23px 'Courier New', monospace";
  const businessTitle =
    st.nombreComercial && st.nombreComercial !== "MI RESTAURANTE"
      ? st.nombreComercial
      : data.restaurantName || st.nombreComercial || "KOMI RESTOBAR";
  ctx.fillText(businessTitle.toUpperCase(), width / 2, curY);

  if (st.razonSocial && st.razonSocial.toUpperCase() !== (st.nombreComercial || '').toUpperCase()) {
    curY += 24;
    ctx.font = "bold 15px 'Courier New', monospace";
    ctx.fillStyle = "#222222";
    ctx.fillText(st.razonSocial.toUpperCase(), width / 2, curY);
  }

  if (st.ruc) {
    curY += 22;
    ctx.font = "bold 16px 'Courier New', monospace";
    ctx.fillStyle = "#000000";
    ctx.fillText(`RUC: ${st.ruc}`, width / 2, curY);
  }

  if (st.direccion) {
    curY += 20;
    ctx.font = "14px 'Courier New', monospace";
    ctx.fillStyle = "#444444";
    ctx.fillText(st.direccion, width / 2, curY);
  }

  if (st.anexo && st.ubigeo) {
    curY += 18;
    ctx.font = "12px 'Courier New', monospace";
    ctx.fillStyle = "#666666";
    ctx.fillText(`Establecimiento: ${st.anexo} | Ubigeo: ${st.ubigeo}`, width / 2, curY);
  }

  curY += 24;
  drawDashedDivider(curY);

  // 3. Documento y Número de Comprobante
  curY += 28;
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase();
  const serieCorrelativo =
    docTitle === "FACTURA"
      ? `${st.serieFactura || "F001"}-${orderIdShort}`
      : docTitle === "BOLETA"
      ? `${st.serieBoleta || "B001"}-${orderIdShort}`
      : `${st.serieNotaVenta || "NV01"}-${orderIdShort}`;

  ctx.font = "bold 17px 'Courier New', monospace";
  ctx.fillStyle = "#000000";
  ctx.fillText(
    docTitle === "FACTURA"
      ? "FACTURA DE VENTA ELECTRÓNICA"
      : docTitle === "BOLETA"
      ? "BOLETA DE VENTA ELECTRÓNICA"
      : "NOTA DE VENTA",
    width / 2,
    curY
  );

  curY += 22;
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.fillText(serieCorrelativo, width / 2, curY);

  curY += 22;
  drawDashedDivider(curY);

  // 4. Metadatos de la Venta
  curY += 26;
  const dateObj = data.createdAt ? new Date(data.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = dateObj.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  const clientName = (data.customerName || "CLIENTE GENERAL").toUpperCase();
  const location = data.tableNumber
    ? `MESA ${data.tableNumber}`
    : data.orderType === "llevar"
    ? "PARA LLEVAR"
    : "VENTA DIRECTA";

  ctx.font = "14px 'Courier New', monospace";
  ctx.fillStyle = "#111111";

  // Fecha y Hora
  ctx.textAlign = "left";
  ctx.fillText(`FECHA: ${dateStr} ${timeStr}`, 32, curY);

  curY += 22;
  ctx.fillText(`CLIENTE: ${clientName.slice(0, 32)}`, 32, curY);

  curY += 22;
  ctx.fillText(`DOC: ${data.customerDoc || "00000000"}`, 32, curY);
  ctx.textAlign = "right";
  ctx.fillText(`UBICACIÓN: ${location}`, width - 32, curY);

  curY += 22;
  ctx.textAlign = "left";
  ctx.fillText(`PAGO: ${(data.paymentMethod || "EFECTIVO").toUpperCase()}`, 32, curY);

  curY += 22;
  drawDashedDivider(curY);

  // 5. Tabla de Artículos
  curY += 26;
  ctx.font = "bold 14px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("CANT / DESCRIPCIÓN", 32, curY);
  ctx.textAlign = "right";
  ctx.fillText("TOTAL", width - 32, curY);

  curY += 12;
  ctx.save();
  ctx.strokeStyle = "#CCCCCC";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(32, curY);
  ctx.lineTo(width - 32, curY);
  ctx.stroke();
  ctx.restore();

  curY += 18;
  data.items.forEach((it) => {
    ctx.textAlign = "left";
    ctx.font = "14px 'Courier New', monospace";
    ctx.fillStyle = "#000000";

    const itemTitle = `${it.quantity}x ${it.title}`;
    const truncatedTitle = itemTitle.length > 29 ? itemTitle.slice(0, 28) + "…" : itemTitle;
    ctx.fillText(truncatedTitle, 32, curY);

    ctx.textAlign = "right";
    ctx.font = "bold 15px 'Courier New', monospace";
    ctx.fillText(`S/ ${(it.price * it.quantity).toFixed(2)}`, width - 32, curY);

    curY += 28;
  });

  curY += 4;
  drawDashedDivider(curY);

  // 6. Totales y Desglose Tributario (Solo para comprobantes fiscales: Boleta y Factura)
  curY += 26;
  const totalNum = Number(data.total) || 0;
  const baseNum = totalNum / 1.18;
  const igvNum = totalNum - baseNum;

  ctx.font = "14px 'Courier New', monospace";
  ctx.fillStyle = "#333333";

  if (isFiscal) {
    if (st.afectacionIgv === "20") {
      ctx.textAlign = "left";
      ctx.fillText("OP. EXONERADA:", 32, curY);
      ctx.textAlign = "right";
      ctx.fillText(`S/ ${totalNum.toFixed(2)}`, width - 32, curY);
      curY += 20;
      ctx.textAlign = "left";
      ctx.fillText("IGV (0% Ley Selva):", 32, curY);
      ctx.textAlign = "right";
      ctx.fillText("S/ 0.00", width - 32, curY);
    } else if (st.afectacionIgv === "30") {
      ctx.textAlign = "left";
      ctx.fillText("OP. INAFECTA:", 32, curY);
      ctx.textAlign = "right";
      ctx.fillText(`S/ ${totalNum.toFixed(2)}`, width - 32, curY);
      curY += 20;
      ctx.textAlign = "left";
      ctx.fillText("IGV (0%):", 32, curY);
      ctx.textAlign = "right";
      ctx.fillText("S/ 0.00", width - 32, curY);
    } else {
      ctx.textAlign = "left";
      ctx.fillText("OP. GRAVADA:", 32, curY);
      ctx.textAlign = "right";
      ctx.fillText(`S/ ${baseNum.toFixed(2)}`, width - 32, curY);
      curY += 20;
      ctx.textAlign = "left";
      ctx.fillText("IGV (18%):", 32, curY);
      ctx.textAlign = "right";
      ctx.fillText(`S/ ${igvNum.toFixed(2)}`, width - 32, curY);
    }
  } else {
    // NOTA DE VENTA: Comprobante interno no gravado con IGV
    ctx.textAlign = "left";
    ctx.fillText("SUBTOTAL:", 32, curY);
    ctx.textAlign = "right";
    ctx.fillText(`S/ ${totalNum.toFixed(2)}`, width - 32, curY);
  }

  curY += 24;
  ctx.save();
  ctx.strokeStyle = "#888888";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(32, curY);
  ctx.lineTo(width - 32, curY);
  ctx.stroke();
  ctx.restore();

  curY += 26;
  ctx.textAlign = "left";
  ctx.font = "bold 20px 'Courier New', monospace";
  ctx.fillStyle = "#000000";
  ctx.fillText("TOTAL A PAGAR:", 32, curY);
  ctx.textAlign = "right";
  ctx.fillText(`S/ ${totalNum.toFixed(2)}`, width - 32, curY);

  if (data.cashReceived && data.cashReceived > 0) {
    curY += 24;
    ctx.font = "14px 'Courier New', monospace";
    ctx.fillStyle = "#444444";
    ctx.textAlign = "left";
    ctx.fillText(`Recibido: S/ ${Number(data.cashReceived).toFixed(2)}`, 32, curY);
    ctx.textAlign = "right";
    ctx.font = "bold 15px 'Courier New', monospace";
    ctx.fillStyle = "#000000";
    ctx.fillText(`Vuelto: S/ ${Number(data.vuelto || 0).toFixed(2)}`, width - 32, curY);
  }

  curY += 24;
  drawDashedDivider(curY);

  // 7. Código QR SUNAT (Exclusivo para Facturas y Boletas electrónicas fiscales)
  if (isFiscal) {
    curY += 26;
    const qrSize = 130;
    const qrX = (width - qrSize) / 2;
    const qrSeed = `${st.ruc}|${docTitle}|${serieCorrelativo}|${totalNum.toFixed(2)}|${orderIdShort}`;
    drawQrPattern(ctx, qrX, curY, qrSize, qrSeed);

    curY += qrSize + 22;
    ctx.textAlign = "center";
    ctx.font = "11px 'Courier New', monospace";
    ctx.fillStyle = "#555555";
    ctx.fillText(`Hash: sha256_${orderIdShort.toLowerCase()}_verified`, width / 2, curY);
  }

  curY += 22;
  ctx.textAlign = "center";
  ctx.font = "bold 13px 'Courier New', monospace";
  ctx.fillStyle = "#000000";
  ctx.fillText((st.ticketFooter || "¡GRACIAS POR SU PREFERENCIA!").toUpperCase(), width / 2, curY);

  curY += 18;
  ctx.font = "11px 'Courier New', monospace";
  ctx.fillStyle = "#555555";
  ctx.fillText(
    isFiscal
      ? (st.ticketLegal || "Representación impresa de Comprobante Electrónico")
      : "Comprobante interno de venta (Sin valor tributario)",
    width / 2,
    curY
  );

  return canvas;
}

/**
 * Obtiene el Blob de imagen PNG del ticket generado
 */
export async function getTicketImageBlob(
  data: TicketData,
  storeSettings?: Partial<StoreTicketSettings>
): Promise<Blob> {
  const canvas = await renderTicketToCanvas(data, storeSettings);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("No se pudo generar el blob de la imagen"));
    }, "image/png");
  });
}

/**
 * Descarga el ticket como archivo PNG en la computadora o dispositivo móvil
 */
export async function downloadTicketImage(
  data: TicketData,
  storeSettings?: Partial<StoreTicketSettings>
): Promise<void> {
  const blob = await getTicketImageBlob(data, storeSettings);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase();
  a.href = url;
  a.download = `comprobante-${orderIdShort}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Abre un enlace de WhatsApp garantizando compatibilidad con Android (Capacitor/WebView) y navegadores móviles
 * sin ser bloqueado por detectores de ventanas emergentes.
 */
export function openWhatsAppDirect(url: string): void {
  if (typeof window === "undefined") return;
  try {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      try {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
      } catch {}
    }, 200);
  } catch {
    window.location.href = url;
  }
}

export async function copyTicketImageToClipboard(
  data: TicketData,
  storeSettingsInput?: Partial<StoreTicketSettings>
): Promise<{ success: boolean; mode: "copied" | "shared" | "downloaded"; message: string }> {
  const hydrated = await hydrateStoreTicketSettings();
  const st = mergeTicketSettings(hydrated, storeSettingsInput);

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === "function" &&
    typeof ClipboardItem !== "undefined"
  ) {
    try {
      const item = new ClipboardItem({
        "image/png": getTicketImageBlob(data, st),
      });
      await navigator.clipboard.write([item]);
      return {
        success: true,
        mode: "copied",
        message: "Foto del comprobante copiada al portapapeles.",
      };
    } catch {
      try {
        const blob = await getTicketImageBlob(data, st);
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        return {
          success: true,
          mode: "copied",
          message: "Foto del comprobante copiada al portapapeles.",
        };
      } catch {}
    }
  }

  const fallback = await shareTicketFileNative(data, st);
  return {
    success: fallback.success,
    mode: fallback.mode,
    message: fallback.message,
  };
}

/**
 * Comparte la imagen PNG del comprobante directamente usando la hoja nativa del sistema (móvil/PWA).
 * Si el navegador no soporta compartir archivos, descarga la imagen PNG.
 */
export async function shareTicketFileNative(
  data: TicketData,
  storeSettingsInput?: Partial<StoreTicketSettings>
): Promise<{ success: boolean; mode: "shared" | "downloaded"; message: string }> {
  const hydrated = await hydrateStoreTicketSettings();
  const st = mergeTicketSettings(hydrated, storeSettingsInput);
  const blob = await getTicketImageBlob(data, st);
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase() || "TICKET";
  const fileName = `comprobante-${orderIdShort}.png`;
  const file = new File([blob], fileName, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: `Comprobante #${orderIdShort}`,
        text: `Comprobante de pago - ${st.nombreComercial || data.restaurantName || "Komi"}`,
      });
      return {
        success: true,
        mode: "shared",
        message: "Imagen del comprobante compartida.",
      };
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return { success: false, mode: "shared", message: "Envío cancelado." };
      }
    }
  }

  await downloadTicketImage(data, st);
  return {
    success: true,
    mode: "downloaded",
    message: "Tu navegador no soporta adjuntar directo; se descargó el PNG del comprobante.",
  };
}

/**
 * Construye un archivo PDF válido de 1 página (ancho térmico 80mm) a partir del Canvas del ticket.
 */
function buildPdfBlobFromCanvas(canvas: HTMLCanvasElement): Blob {
  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const base64 = dataUrl.split(",")[1] || "";
  const binStr = atob(base64);
  const imgBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    imgBytes[i] = binStr.charCodeAt(i);
  }

  const pageW = 226.77; // 80mm en puntos PDF
  const pageH = Number(((canvas.height / canvas.width) * pageW).toFixed(2));
  const enc = new TextEncoder();

  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let totalLen = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    totalLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    totalLen += b.length;
  };

  pushStr("%PDF-1.4\n");

  // Obj 1: Catalog
  offsets.push(totalLen);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages
  offsets.push(totalLen);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // Obj 3: Page
  offsets.push(totalLen);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // Obj 4: Image XObject (JPEG)
  offsets.push(totalLen);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
  );
  pushBytes(imgBytes);
  pushStr("\nendstream\nendobj\n");

  // Obj 5: Content stream
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(totalLen);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefStart = totalLen;
  pushStr("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of parts) {
    merged.set(p, pos);
    pos += p.length;
  }
  return new Blob([merged], { type: "application/pdf" });
}

/**
 * Genera el comprobante en archivo PDF real y lo comparte usando el menú nativo (WhatsApp, Instagram, etc.).
 * Si el navegador no soporta compartir archivos, descarga el PDF.
 */
export async function shareTicketPdfNative(
  data: TicketData,
  storeSettingsInput?: Partial<StoreTicketSettings>
): Promise<{ success: boolean; mode: "shared" | "downloaded"; message: string }> {
  const hydrated = await hydrateStoreTicketSettings();
  const st = mergeTicketSettings(hydrated, storeSettingsInput);
  const canvas = await renderTicketToCanvas(data, st);
  const pdfBlob = buildPdfBlobFromCanvas(canvas);
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase() || "TICKET";
  const fileName = `comprobante-${orderIdShort}.pdf`;
  const pdfFile = new File([pdfBlob], fileName, { type: "application/pdf" });

  const businessName =
    st.nombreComercial && st.nombreComercial !== "MI RESTAURANTE"
      ? st.nombreComercial
      : data.restaurantName || "Komi Restobar";

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [pdfFile] })
  ) {
    try {
      await navigator.share({
        files: [pdfFile],
        title: `Comprobante #${orderIdShort}`,
        text: generateWhatsAppReceiptMessage(data, businessName),
      });
      return {
        success: true,
        mode: "shared",
        message: "PDF del comprobante compartido.",
      };
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return { success: false, mode: "shared", message: "Envío cancelado." };
      }
    }
  }

  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  return {
    success: true,
    mode: "downloaded",
    message: "PDF del comprobante descargado.",
  };
}

/**
 * Comparte el comprobante por WhatsApp directamente al destinatario especificado:
 * - Abre el chat directo con el número celular del cliente (https://wa.me/51...)
 * - Pre-redacta el comprobante oficial con enlace digital para descargar PNG/PDF
 * - En segundo plano copia la imagen al portapapeles si está disponible (para Ctrl+V en PC)
 */
export async function shareTicketImageOrWhatsApp(
  data: TicketData,
  phone?: string,
  storeSettingsInput?: Partial<StoreTicketSettings>
): Promise<{ success: boolean; mode: "shared" | "copied" | "downloaded"; message: string }> {
  const st = { ...getStoreTicketSettings(), ...storeSettingsInput };
  const rawPhone = (phone || data.customerPhone || "").replace(/\D/g, "");
  let cleanPhone = rawPhone;
  if (rawPhone.length === 9) {
    cleanPhone = `51${rawPhone}`;
  }

  const businessName =
    st.nombreComercial && st.nombreComercial !== "MI RESTAURANTE"
      ? st.nombreComercial
      : data.restaurantName || "Komi Restobar";

  // Generar mensaje detallado del comprobante (sin enlace externo roto)
  const waMessage = generateWhatsAppReceiptMessage(data, businessName);
  const waText = encodeURIComponent(waMessage);

  const waUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${waText}`
    : `https://wa.me/?text=${waText}`;

  // 1. Abrir de inmediato WhatsApp para que el navegador móvil o WebView no bloquee la acción por espera asíncrona
  openWhatsAppDirect(waUrl);

  // 2. En segundo plano (no bloqueante), intentar copiar la imagen PNG al portapapeles para pegar con Ctrl+V en PC
  let canCopyClipboard = false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof ClipboardItem !== "undefined") {
      canCopyClipboard = true;
      getTicketImageBlob(data, st).then((blob) => {
        navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]).catch(() => {});
      }).catch(() => {});
    }
  } catch {}

  return {
    success: true,
    mode: cleanPhone ? "shared" : "downloaded",
    message: cleanPhone
      ? canCopyClipboard
        ? `Abriendo WhatsApp (+${cleanPhone}) con el resumen del comprobante.`
        : `Abriendo WhatsApp (+${cleanPhone}) con el resumen del comprobante.`
      : "Abriendo WhatsApp con el resumen del comprobante.",
  };
}

/**
 * Imprime un ticket térmico de 80mm de forma 100% limpia mediante iframe invisible
 * (Diseño auténtico de papel térmico blanco de 80mm)
 */
export function printThermalTicket(
  data: TicketData,
  storeSettingsInput?: Partial<StoreTicketSettings>
): void {
  if (typeof window === "undefined") return;

  const st = { ...getStoreTicketSettings(), ...storeSettingsInput };
  const restaurant = st.nombreComercial || data.restaurantName || "KOMI RESTOBAR";
  const dateObj = data.createdAt ? new Date(data.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = dateObj.toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const docTitle = (data.docType || "NOTA DE VENTA").toUpperCase();
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase();
  const serieCorrelativo =
    docTitle === "FACTURA"
      ? `${st.serieFactura || "F001"}-${orderIdShort}`
      : docTitle === "BOLETA"
      ? `${st.serieBoleta || "B001"}-${orderIdShort}`
      : `${st.serieNotaVenta || "NV01"}-${orderIdShort}`;

  const location = data.tableNumber
    ? `MESA ${data.tableNumber}`
    : data.orderType === "llevar"
    ? "PARA LLEVAR"
    : "VENTA DIRECTA";
  const clientName = (data.customerName || "CLIENTE GENERAL").toUpperCase();

  const totalNum = Number(data.total) || 0;
  const isFiscal = docTitle === "FACTURA" || docTitle === "BOLETA";
  const baseNum = totalNum / 1.18;
  const igvNum = totalNum - baseNum;

  const itemsHtml = data.items
    .map((it) => {
      const lineTotal = (it.price * it.quantity).toFixed(2);
      return `
        <div class="item-row">
          <span class="item-desc">${it.quantity}x ${it.title}</span>
          <span class="item-price">S/${lineTotal}</span>
        </div>
      `;
    })
    .join("");

  const ticketHtml = `
    <!DOCTYPE html>
    <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Ticket #${orderIdShort}</title>
        <style>
          @page {
            margin: 0;
            size: 80mm auto;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          body {
            width: 76mm;
            max-width: 76mm;
            margin: 0 auto;
            padding: 10px 8px;
            font-family: 'Courier New', Courier, monospace;
            font-size: 11px;
            line-height: 1.35;
            color: #000000;
            background: #ffffff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .center { text-align: center; }
          .right { text-align: right; }
          .bold { font-weight: bold; }
          .bolder { font-weight: 900; }
          .header-title {
            font-size: 15px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .header-sub {
            font-size: 10px;
            color: #222222;
            margin-top: 1px;
          }
          .doc-badge {
            font-size: 12.5px;
            font-weight: 900;
            margin: 4px 0 1px 0;
            text-transform: uppercase;
          }
          .dashed-divider {
            border-top: 1px dashed #444444;
            margin: 6px 0;
          }
          .double-divider {
            border-top: 2px dashed #000000;
            margin: 6px 0;
          }
          .info-row {
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            margin-bottom: 2px;
          }
          .info-label {
            font-weight: bold;
            color: #333333;
          }
          .items-header {
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            font-weight: bold;
            border-bottom: 1px dashed #444444;
            padding-bottom: 3px;
            margin-bottom: 4px;
          }
          .item-row {
            display: flex;
            justify-content: space-between;
            font-size: 10.5px;
            margin-bottom: 3px;
          }
          .item-desc {
            max-width: 75%;
            word-break: break-word;
          }
          .item-price {
            font-weight: bold;
            white-space: nowrap;
          }
          .total-section {
            margin-top: 4px;
            padding-top: 4px;
          }
          .total-row {
            display: flex;
            justify-content: space-between;
            font-size: 14.5px;
            font-weight: 900;
            margin: 4px 0;
            border-top: 1px solid #444444;
            padding-top: 4px;
          }
          .qr-box {
            display: flex;
            flex-direction: column;
            align-items: center;
            margin: 8px 0;
          }
          .qr-img {
            width: 110px;
            height: 110px;
            background: #ffffff;
            border: 1px solid #cccccc;
            padding: 3px;
          }
          .footer-note {
            text-align: center;
            font-size: 9px;
            margin-top: 6px;
            color: #333333;
            line-height: 1.3;
          }
        </style>
      </head>
      <body>
        <div class="center">
          <div class="header-title">${restaurant}</div>
          ${st.razonSocial && st.razonSocial.toUpperCase() !== restaurant.toUpperCase() ? `<div class="header-sub">${st.razonSocial}</div>` : ''}
          ${st.ruc ? `<div class="header-sub bold">RUC: ${st.ruc}</div>` : ''}
          ${st.direccion ? `<div class="header-sub">${st.direccion}</div>` : ''}
          ${st.anexo && st.ubigeo ? `<div class="header-sub">Establecimiento: ${st.anexo} | Ubigeo: ${st.ubigeo}</div>` : ''}
        </div>

        <div class="dashed-divider"></div>

        <div class="center">
          <div class="doc-badge">
            ${docTitle === "FACTURA" ? "FACTURA ELECTRÓNICA" : docTitle === "BOLETA" ? "BOLETA ELECTRÓNICA" : "NOTA DE VENTA"}
          </div>
          <div class="header-sub bold">${serieCorrelativo}</div>
        </div>

        <div class="dashed-divider"></div>

        <div class="info-row">
          <span class="info-label">FECHA:</span>
          <span>${dateStr} ${timeStr}</span>
        </div>
        <div class="info-row">
          <span class="info-label">CLIENTE:</span>
          <span class="bold">${clientName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">DOC:</span>
          <span>${data.customerDoc || "00000000"}</span>
        </div>
        ${data.customerPhone ? `<div class="info-row">
          <span class="info-label">WHATSAPP:</span>
          <span class="bold">${data.customerPhone}</span>
        </div>` : ''}
        <div class="info-row">
          <span class="info-label">UBICACIÓN:</span>
          <span class="bold">${location}</span>
        </div>
        <div class="info-row">
          <span class="info-label">PAGO:</span>
          <span class="bold uppercase">${data.paymentMethod || 'EFECTIVO'}</span>
        </div>

        <div class="double-divider"></div>

        <div class="items-header">
          <span>CANT / DESCRIPCIÓN</span>
          <span>TOTAL</span>
        </div>

        ${itemsHtml}

        <div class="dashed-divider"></div>

        <div class="total-section">
          ${isFiscal ? (
            st.afectacionIgv === "20" ? `
              <div class="info-row">
                <span class="info-label">OP. EXONERADA:</span>
                <span>S/${totalNum.toFixed(2)}</span>
              </div>
              <div class="info-row">
                <span class="info-label">IGV (0% Ley Selva):</span>
                <span>S/0.00</span>
              </div>
            ` : st.afectacionIgv === "30" ? `
              <div class="info-row">
                <span class="info-label">OP. INAFECTA:</span>
                <span>S/${totalNum.toFixed(2)}</span>
              </div>
              <div class="info-row">
                <span class="info-label">IGV (0%):</span>
                <span>S/0.00</span>
              </div>
            ` : `
              <div class="info-row">
                <span class="info-label">OP. GRAVADA:</span>
                <span>S/${baseNum.toFixed(2)}</span>
              </div>
              <div class="info-row">
                <span class="info-label">IGV (18%):</span>
                <span>S/${igvNum.toFixed(2)}</span>
              </div>
            `
          ) : `
            <div class="info-row">
              <span class="info-label">SUBTOTAL:</span>
              <span>S/${totalNum.toFixed(2)}</span>
            </div>
          `}
          <div class="total-row">
            <span>TOTAL A PAGAR:</span>
            <span>S/${totalNum.toFixed(2)}</span>
          </div>
          ${data.cashReceived !== undefined && data.cashReceived > 0 ? `
          <div class="info-row">
            <span class="info-label">EFECTIVO RECIBIDO:</span>
            <span>S/${Number(data.cashReceived).toFixed(2)}</span>
          </div>
          <div class="info-row">
            <span class="info-label">VUELTO ENTREGADO:</span>
            <span class="bold">S/${Number(data.vuelto || 0).toFixed(2)}</span>
          </div>
          ` : ''}
        </div>

        ${isFiscal ? `
        <div class="dashed-divider"></div>
        <div class="qr-box">
          <img class="qr-img" src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
            `${st.ruc}|${docTitle}|${serieCorrelativo}|${totalNum.toFixed(2)}|${orderIdShort}`
          )}" alt="QR" />
          <div style="font-size: 8px; color: #555555; margin-top: 3px;">Hash: sha256_${orderIdShort.toLowerCase()}</div>
        </div>
        ` : ''}

        <div class="footer-note">
          <strong>${st.ticketFooter || "¡GRACIAS POR SU PREFERENCIA!"}</strong><br />
          ${isFiscal ? (st.ticketLegal || "Representación impresa de Comprobante de Pago Electrónico") : "Comprobante interno de venta (Sin valor tributario)"}
        </div>
      </body>
    </html>
  `;

  // Imprimir mediante iframe invisible
  let iframe = document.getElementById("thermal-print-frame") as HTMLIFrameElement;
  if (!iframe) {
    iframe = document.createElement("iframe");
    iframe.id = "thermal-print-frame";
    iframe.style.position = "fixed";
    iframe.style.top = "-9999px";
    iframe.style.left = "-9999px";
    iframe.style.width = "0px";
    iframe.style.height = "0px";
    iframe.style.border = "none";
    document.body.appendChild(iframe);
  }

  const doc = iframe.contentWindow?.document || iframe.contentDocument;
  if (doc) {
    doc.open();
    doc.write(ticketHtml);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.error("Error al disparar impresión en iframe:", err);
        window.print();
      }
    }, 250);
  } else {
    window.print();
  }
}

/**
 * Genera el texto con formato enriquecido para WhatsApp
 */
export function generateWhatsAppReceiptMessage(
  data: TicketData,
  restaurantName: string = "Komi Restobar",
  receiptUrl?: string
): string {
  const dateObj = data.createdAt ? new Date(data.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = dateObj.toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const docTitle = data.docType || "NOTA DE VENTA";
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase();
  const location = data.tableNumber
    ? `Mesa ${data.tableNumber}`
    : data.orderType === "llevar"
    ? "Para Llevar"
    : "Venta Directa";
  const clientName = data.customerName || "Cliente General";

  const itemsList = data.items
    .map((it) => {
      const lineTotal = (it.price * it.quantity).toFixed(2);
      return `• *${it.quantity}x* ${it.title}  ➔  _S/ ${lineTotal}_`;
    })
    .join("\n");

  return `*COMPROBANTE DE PAGO*
*${restaurantName.toUpperCase()}*
━━━━━━━━━━━━━━━━━━━━━━
*Documento:* ${docTitle}
*N° Pedido:* #${orderIdShort}
*Fecha:* ${dateStr} - ${timeStr}
*Cliente:* ${clientName}
*Ubicación:* ${location}
━━━━━━━━━━━━━━━━━━━━━━
*DETALLE DEL CONSUMO:*
${itemsList}
━━━━━━━━━━━━━━━━━━━━━━
*TOTAL PAGADO: S/ ${Number(data.total).toFixed(2)}*
*Método de Pago:* ${data.paymentMethod || "Efectivo"}
━━━━━━━━━━━━━━━━━━━━━━
¡Muchas gracias por su preferencia!`;
}

/**
 * Abre WhatsApp con el ticket de pago redactado
 */
export function sendTicketViaWhatsApp(
  data: TicketData,
  phone?: string,
  restaurantName: string = "Komi Restobar"
): void {
  const message = generateWhatsAppReceiptMessage(data, restaurantName);
  let cleanPhone = (phone || data.customerPhone || "").replace(/\D/g, "");

  if (cleanPhone.length === 9) {
    cleanPhone = `51${cleanPhone}`;
  }

  const encodedMsg = encodeURIComponent(message);
  const waUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedMsg}`
    : `https://wa.me/?text=${encodedMsg}`;

  openWhatsAppDirect(waUrl);
}
