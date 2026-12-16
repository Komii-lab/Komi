"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";
import { useProductStore } from "@/lib/stores/products";
import { useOpsNotificationStore } from "@/lib/stores/ops-notifications";
import { useCashShiftStore } from "@/lib/stores/cash-shift";
import { subscribeToRestaurantOps, broadcastRestaurantEvent } from "@/lib/realtime/restaurant-realtime";
import { Product, RestaurantTable, TableReservation } from "@/types";
import ProcessPaymentModal from "@/components/pos/ProcessPaymentModal";
import TableCard from "./tables/TableCard";
import TablesSidebarPanel from "./tables/TablesSidebarPanel";
import {
  QuickNewTableModal,
  TableReservationModal,
  QuickOrderTypeModal,
} from "./tables/QuickTableModals";
import {
  Lock,
  Utensils,
  ShoppingBag,
  Users,
  Check,
  Plus,
  Minus,
  Trash2,
  Search,
  ArrowLeft,
  Clock,
  Receipt,
  DollarSign,
  QrCode,
  Printer,
  X,
  ChevronRight,
  AlertCircle,
  CookingPot,
  FileText,
  Layers,
  Store,
  RotateCcw,
  CheckCircle2,
  CheckCircle,
  CreditCard,
  Building2,
  Gift,
  MessageCircle,
  Maximize2,
  MessageSquare,
  Send,
  Smartphone,
  Share2,
  Download,
  Camera,
  FileDown,
  Info,
  XCircle,
  Loader2,
  UserRound,
  UserMinus,
  Bike,
  RefreshCw,
  Eye,
  ChevronDown,
  Copy,
} from "lucide-react";
import { komiConfirm } from "@/lib/stores/dialog";
import { shouldOptimizeImage } from "@/lib/image-utils";
import {
  printThermalTicket,
  sendTicketViaWhatsApp,
  shareTicketImageOrWhatsApp,
  shareTicketFileNative,
  copyTicketImageToClipboard,
  shareTicketPdfNative,
  downloadTicketImage,
  getSavedClientsWithPhone,
  saveClientWithPhone,
  SavedClient,
  TicketData,
  StoreTicketSettings
} from "@/lib/ticket-printer";
import RealisticThermalTicket from "@/components/pos/RealisticThermalTicket";
import {
  smartPrintTicket,
  connectBluetoothPrinter,
  connectUsbSerialPrinter,
  getPrinterConnectionStatus,
  isBluetoothSupported,
  isUsbSerialSupported,
} from "@/lib/escpos-printer";

// --- FALLBACK RESTAURANT DISHES ---
const DEFAULT_RESTAURANT_PRODUCTS: Product[] = [
  {
    id: "prod_carapulcra_ind",
    title: "Carapulcra con Sopa Seca",
    price: 18.00,
    image: "/menu del dia.jpeg",
    category: "Criollos",
    category_slug: "criollos",
    stock: 99,
    description: "Plato bandera tradicional con chancho crocante y abundante sopa seca.",
    is_active: true
  },
  {
    id: "prod_carapulcra_fam",
    title: "Carapulcra Familiar (4 Pers)",
    price: 45.00,
    image: "/menu del dia.jpeg",
    category: "Criollos",
    category_slug: "criollos",
    stock: 45,
    description: "Fuente familiar para 4 personas con panceta dorada.",
    is_active: true
  },
  {
    id: "prod_hamb_bravaza",
    title: "Hamburguesa Bravaza Doble",
    price: 16.50,
    image: "/Fondo restaurante.png",
    category: "Hamburguesas",
    category_slug: "hamburguesas",
    stock: 80,
    description: "Doble carne artesanal de 150g, queso cheddar, huevo y tocino crocante.",
    is_active: true
  },
  {
    id: "prod_hamb_clasica",
    title: "Hamburguesa Clásica con Queso",
    price: 12.00,
    image: "/Fondo restaurante.png",
    category: "Hamburguesas",
    category_slug: "hamburguesas",
    stock: 95,
    description: "Carne artesanal de 150g con lechuga fresca, tomate y cheddar.",
    is_active: true
  },
  {
    id: "prod_broaster_cuarto",
    title: "1/4 Pollo Broaster Crujiente",
    price: 14.50,
    image: "/Fondo frituras.png",
    category: "Broaster",
    category_slug: "broaster",
    stock: 70,
    description: "Presa dorada y crocante con papas fritas y cremas de la casa.",
    is_active: true
  },
  {
    id: "prod_salchibroster",
    title: "Salchibroster Bravaza",
    price: 16.00,
    image: "/Fondo frituras.png",
    category: "Broaster",
    category_slug: "broaster",
    stock: 65,
    description: "Papas fritas, salchichas frankfurter y trozos de pollo broaster.",
    is_active: true
  },
  {
    id: "prod_salchipapa_esp",
    title: "Salchipapas Especial",
    price: 16.20,
    image: "/Fondo frituras.png",
    category: "Salchipapas",
    category_slug: "salchipapas",
    stock: 88,
    description: "Papas amarillas crocantes, huevo frito, queso derretido y hot dog.",
    is_active: true
  },
  {
    id: "prod_alitas_bbq",
    title: "Alitas BBQ Ahumadas x6",
    price: 18.00,
    image: "/Fondo frituras.png",
    category: "Broaster",
    category_slug: "broaster",
    stock: 50,
    description: "Alitas bañadas en salsa BBQ dulce ahumada con papas fritas.",
    is_active: true
  },
  {
    id: "prod_chicha_morada",
    title: "Jarra Chicha Morada 1.5L",
    price: 12.00,
    image: "/logo_que_bravazo.png",
    category: "Bebidas",
    category_slug: "bebidas",
    stock: 120,
    description: "Chicha morada natural de maíz morado con fruta y canela.",
    is_active: true
  },
  {
    id: "prod_cusquena_trigo",
    title: "Cerveza Cusqueña Trigo Helada",
    price: 9.00,
    image: "/logo_que_bravazo.png",
    category: "Bebidas",
    category_slug: "bebidas",
    stock: 90,
    description: "Cerveza artesanal de trigo bien helada 330ml.",
    is_active: true
  },
  {
    id: "prod_inka_kola",
    title: "Inka Kola 500ml",
    price: 4.00,
    image: "/logo_que_bravazo.png",
    category: "Bebidas",
    category_slug: "bebidas",
    stock: 150,
    description: "Gaseosa personal bien helada.",
    is_active: true
  },
  {
    id: "prod_agua_mineral",
    title: "Agua San Mateo 600ml",
    price: 3.50,
    image: "/logo_que_bravazo.png",
    category: "Bebidas",
    category_slug: "bebidas",
    stock: 200,
    description: "Agua mineral de manantial sin gas.",
    is_active: true
  }
];

const DEFAULT_CATEGORIES = [
  { name: "Todos", slug: "all" },
  { name: "Criollos", slug: "criollos" },
  { name: "Hamburguesas", slug: "hamburguesas" },
  { name: "Broaster", slug: "broaster" },
  { name: "Salchipapas", slug: "salchipapas" },
  { name: "Bebidas", slug: "bebidas" },
];

const DEFAULT_TABLES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

export interface CartItem {
  product: Product;
  quantity: number;
  itemNotes?: string;
}

export interface ActiveOrder {
  id: string;
  waiter_id: string;
  waiter_name: string;
  table_number: string | null;
  order_type: "mesa" | "llevar" | "delivery";
  items: Array<{
    product_id: string;
    title: string;
    price: number;
    quantity: number;
    notes?: string;
  }>;
  subtotal: number;
  takeaway_charge?: number;
  total: number;
  status: string;
  payment_status: string;
  payment_method?: string | null;
  created_at: string;
  customer_name?: string;
  customer_phone?: string;
  customer_doc?: string;
  customer_doc_type?: string;
  customer_id?: string;
  doc_type?: string;
  notes?: string;
  archived?: boolean;
}

export type DocumentType = "NTV" | "BOLETA" | "FACTURA";
export type PaymentMethod = "Efectivo" | "Yape" | "Plin" | "Tarjeta" | "Transferencia" | "Mixto";

function normalizeSearchText(value?: string | null): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesSearchTokens(haystackParts: Array<string | null | undefined>, query: string): boolean {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;
  const tokens = normQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const fullText = normalizeSearchText(haystackParts.filter(Boolean).join(" "));
  return tokens.every((tk) => fullText.includes(tk));
}

function getOrderMatchHint(order: ActiveOrder | undefined, query: string): string | null {
  const normQuery = normalizeSearchText(query);
  if (!order || !normQuery) return null;
  const tokens = normQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  const matchedItems = (order.items || []).filter((it) => {
    const itemText = normalizeSearchText(`${it.title} ${it.notes || ""}`);
    return tokens.some((tk) => itemText.includes(tk));
  });

  if (matchedItems.length > 0) {
    return matchedItems.map((it) => `${it.quantity}x ${it.title}`).join(", ");
  }
  return null;
}

function timeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Ahora";
  if (min < 60) return `${min} min`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m`;
}

export default function TableOrderSection() {
  const router = useRouter();
  const { user, isLoggedIn, isHydrated } = useAuthStore();
  const storeProducts = useProductStore((s) => s.products);
  const initProducts = useProductStore((s) => s.init);
  const refreshProducts = useProductStore((s) => s.refresh);

  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || '';
  const tenantHeaders: Record<string, string> = useMemo(() => {
    const id = tenantTarget ? String(tenantTarget).trim() : "";
    return id ? { "x-restaurant-id": id } : ({} as Record<string, string>);
  }, [tenantTarget]);
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

  const [restaurantSettings, setRestaurantSettings] = useState<{
    name?: string;
    address?: string;
    ruc?: string;
    logo_url?: string;
    ticket_logo_url?: string;
    ticket_footer?: string;
    ticket_legal?: string;
  }>({});

  useEffect(() => {
    const slugQuery = tenantTarget ? `&slug=${encodeURIComponent(tenantTarget)}` : "";
    fetch(`/api/admin/settings?key=restaurant_settings${slugQuery}`, {
      headers: tenantHeaders,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.value && typeof res.value === "object") {
          setRestaurantSettings((prev) => ({ ...prev, ...res.value }));
        }
      })
      .catch(() => {});
  }, [tenantTarget, tenantHeaders]);

  const customTicketStoreSettings: Partial<StoreTicketSettings> = useMemo(
    () => ({
      ...(restaurantSettings.name ? { nombreComercial: restaurantSettings.name } : {}),
      ...(restaurantSettings.ruc ? { ruc: restaurantSettings.ruc } : {}),
      ...(restaurantSettings.address ? { direccion: restaurantSettings.address } : {}),
      ...((restaurantSettings.ticket_logo_url || restaurantSettings.logo_url)
        ? { logoUrl: restaurantSettings.ticket_logo_url || restaurantSettings.logo_url }
        : {}),
      ...(restaurantSettings.ticket_footer ? { ticketFooter: restaurantSettings.ticket_footer } : {}),
      ...(restaurantSettings.ticket_legal ? { ticketLegal: restaurantSettings.ticket_legal } : {}),
    }),
    [restaurantSettings]
  );

  // Mode: "tables" (Selección de Mesa o Para Llevar) | "order" (Toma de comanda y productos)
  const [viewMode, setViewMode] = useState<"tables" | "order">("tables");
  const { isOpen: isCashOpen, fetchShiftStatus } = useCashShiftStore();

  useEffect(() => {
    fetchShiftStatus(tenantTarget);
    const handleShiftUpdated = () => {
      fetchShiftStatus(tenantTarget);
    };
    window.addEventListener("komi_cash_shift_updated", handleShiftUpdated);
    return () => {
      window.removeEventListener("komi_cash_shift_updated", handleShiftUpdated);
    };
  }, [tenantTarget, fetchShiftStatus]);

  // Sincronizar sesión con el servicio nativo de Android (Komi Staff APK)
  useEffect(() => {
    if (user) {
      syncKomiNativeSession(user);
    }
  }, [user]);

  // Selected Target
  const [orderType, setOrderType] = useState<"mesa" | "llevar" | "delivery">("mesa");
  const [selectedTable, setSelectedTable] = useState<string>("1");
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerDoc, setCustomerDoc] = useState<string>("");
  const [customerDocType, setCustomerDocType] = useState<string>("");
  const [customerId, setCustomerId] = useState<string>("");

  // Modal de Cliente (Agregar / Buscar)
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [clientMode, setClientMode] = useState<"search" | "create">("search");
  const [clientSearch, setClientSearch] = useState("");
  const [clientResults, setClientResults] = useState<Array<{ id: string; name: string; phone: string; doc_type: string; doc_number: string; address?: string }>>([]);
  const [clientLoading, setClientLoading] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [clientForm, setClientForm] = useState({ name: "", phone: "", doc_type: "dni", doc_number: "" });
  const [clientSaving, setClientSaving] = useState(false);

  // Orders State from Server
  const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Existing order in the selected table (if occupied)
  const [existingOrder, setExistingOrder] = useState<ActiveOrder | null>(null);

  // Cart for new items in current order
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderNotes, setOrderNotes] = useState("");
  const [showNotesInput, setShowNotesInput] = useState(false);

  // Mapeo dinámico de categorías (Cobro de táper +S/1 y Enrutamiento KDS)
  const [categoriesMap, setCategoriesMap] = useState<Record<string, { charges_taper: boolean; send_to_kitchen: boolean }>>({});

  useEffect(() => {
    fetch(`/api/admin/categories${tenantQs}`, { headers: tenantHeaders })
      .then((r) => r.json())
      .then((res) => {
        if (res?.data) {
          const map: Record<string, { charges_taper: boolean; send_to_kitchen: boolean }> = {};
          res.data.forEach((c: any) => {
            const val = {
              charges_taper: c.charges_taper !== false,
              send_to_kitchen: c.send_to_kitchen !== false,
            };
            if (c.id) map[c.id] = val;
            if (c.slug) map[c.slug] = val;
            if (c.name) map[c.name.toLowerCase()] = val;
          });
          setCategoriesMap(map);
        }
      })
      .catch(() => {});
  }, [tenantQs, tenantHeaders]);

  // Catalog Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Auto-scroll reactivo al seleccionar/añadir cualquier plato
  useEffect(() => {
    if (recentlyAddedId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`comanda-item-${recentlyAddedId}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [recentlyAddedId]);

  // Modals & New Map View State
  const [tableSearch, setTableSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "free" | "occupied" | "reserved">("all");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [activeViewTab, setActiveViewTab] = useState<string>("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowTick, setNowTick] = useState<number>(0);

  const [isNewTableModalOpen, setIsNewTableModalOpen] = useState(false);
  const [savingNewTable, setSavingNewTable] = useState(false);
  const [reservationModalTable, setReservationModalTable] = useState<RestaurantTable | null>(null);
  const [savingReservation, setSavingReservation] = useState(false);
  const [quickOrderModalMode, setQuickOrderModalMode] = useState<"llevar" | "delivery" | null>(null);

  useEffect(() => {
    setNowTick(Date.now());
    const timer = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Modal de opciones para mesa ocupada (Editar comanda o Cobrar cuenta)
  const [isOccupiedModalOpen, setIsOccupiedModalOpen] = useState(false);
  const [occupiedModalTable, setOccupiedModalTable] = useState<string | null>(null);
  const [occupiedModalOrder, setOccupiedModalOrder] = useState<ActiveOrder | null>(null);
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentDocType, setPaymentDocType] = useState<DocumentType>("NTV");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Yape");
  const [cashReceived, setCashReceived] = useState<string>("");
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [lastCompletedOrder, setLastCompletedOrder] = useState<any>(null);
  const [receiptWhatsAppPhone, setReceiptWhatsAppPhone] = useState<string>("");
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);
  const [isWhatsAppSectionOpen, setIsWhatsAppSectionOpen] = useState(false);
  const [isExpandedPreviewOpen, setIsExpandedPreviewOpen] = useState(false);
  const [showWhatsAppSelector, setShowWhatsAppSelector] = useState<boolean>(false);
  const [savedClientsList, setSavedClientsList] = useState<SavedClient[]>([]);
  // Sincronizar clientes con WhatsApp al abrir modal de ticket (Impresión únicamente manual al pulsar botón)
  useEffect(() => {
    if (isReceiptModalOpen && lastCompletedOrder) {
      const clientsWithPhone = getSavedClientsWithPhone();
      setSavedClientsList(clientsWithPhone);

      const orderClientName = (lastCompletedOrder.customer_name || "").toLowerCase().trim();
      const match = clientsWithPhone.find(
        (c) =>
          c.name.toLowerCase().trim() === orderClientName ||
          (lastCompletedOrder.customer_phone && c.phone === lastCompletedOrder.customer_phone)
      );

      const phoneToUse = lastCompletedOrder.customer_phone || match?.phone || "";
      setReceiptWhatsAppPhone(phoneToUse);
    }
  }, [isReceiptModalOpen, lastCompletedOrder, user?.restaurantName]);

  const [printerStatus, setPrinterStatus] = useState(() => getPrinterConnectionStatus());

  const handleConnectBluetooth = async () => {
    showToast("info", "Buscando tiqueteras Bluetooth cercanas...");
    const res = await connectBluetoothPrinter();
    if (res.success) {
      setPrinterStatus(getPrinterConnectionStatus());
      showToast("success", `¡Conectado a ${res.deviceName}!`);
    } else if (res.error) {
      showToast("error", res.error);
    }
  };

  const handleConnectUsb = async () => {
    showToast("info", "Selecciona el puerto USB de la tiquetera...");
    const res = await connectUsbSerialPrinter();
    if (res.success) {
      setPrinterStatus(getPrinterConnectionStatus());
      showToast("success", "¡Tiquetera USB conectada!");
    } else if (res.error) {
      showToast("error", res.error);
    }
  };

  const handleTriggerPrint = async () => {
    if (!lastCompletedOrder) return;
    const ticketData = {
      orderId: lastCompletedOrder.id,
      restaurantName: user?.restaurantName || "Mi Restaurante",
      tableNumber: lastCompletedOrder.table_number,
      orderType: lastCompletedOrder.order_type,
      customerName: lastCompletedOrder.customer_name,
      customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
      customerDoc: lastCompletedOrder.customer_doc,
      docType: lastCompletedOrder.doc_type,
      paymentMethod: lastCompletedOrder.payment_method,
      createdAt: lastCompletedOrder.created_at,
      items: lastCompletedOrder.items,
      total: lastCompletedOrder.total,
      cashReceived: lastCompletedOrder.cash_received,
      vuelto: lastCompletedOrder.vuelto,
    };

    const res = await smartPrintTicket(ticketData, customTicketStoreSettings);
    if (res.mode === "bluetooth") {
      showToast("success", "¡Ticket impreso directamente por Bluetooth!");
    } else if (res.mode === "usb") {
      showToast("success", "¡Ticket impreso directamente por cable USB!");
    } else {
      showToast("info", "Enviando ticket a la impresora del sistema...");
    }
  };

  const [isSharingReceiptImage, setIsSharingReceiptImage] = useState(false);

  const handleShareReceiptImage = async (targetPhone?: string) => {
    if (!lastCompletedOrder) return;
    const phone = targetPhone !== undefined ? targetPhone : receiptWhatsAppPhone;

    if (phone && lastCompletedOrder.customer_name && lastCompletedOrder.customer_name !== "Cliente sin registrar") {
      saveClientWithPhone(lastCompletedOrder.customer_name, phone);
      setSavedClientsList(getSavedClientsWithPhone());
    }

    setIsSharingReceiptImage(true);
    try {
      const safeTotal = getOrderSafeTotal(lastCompletedOrder);
      const res = await shareTicketImageOrWhatsApp(
        {
          orderId: lastCompletedOrder.id,
          restaurantName: user?.restaurantName || "Komi Restobar",
          tableNumber: lastCompletedOrder.table_number,
          orderType: lastCompletedOrder.order_type,
          customerName: lastCompletedOrder.customer_name,
          customerPhone: phone,
          customerDoc: lastCompletedOrder.customer_doc,
          docType: lastCompletedOrder.doc_type,
          paymentMethod: lastCompletedOrder.payment_method,
          createdAt: lastCompletedOrder.created_at,
          items: lastCompletedOrder.items,
          total: safeTotal,
          cashReceived: lastCompletedOrder.cash_received,
          vuelto: lastCompletedOrder.vuelto,
        },
        phone,
        customTicketStoreSettings
      );

      if (res.mode === "copied") {
        showToast("success", "Imagen copiada al portapapeles. Pega con Ctrl+V en WhatsApp");
      } else {
        showToast("success", res.message || "Abriendo WhatsApp...");
      }
    } catch {
      showToast("error", "No se pudo compartir el comprobante");
    } finally {
      setIsSharingReceiptImage(false);
    }
  };

  const handleShareReceiptPhoto = async () => {
    if (!lastCompletedOrder) return;
    setIsSharingReceiptImage(true);
    try {
      const safeTotal = getOrderSafeTotal(lastCompletedOrder);
      const res = await copyTicketImageToClipboard({
        orderId: lastCompletedOrder.id,
        restaurantName: user?.restaurantName || "Komi Restobar",
        tableNumber: lastCompletedOrder.table_number,
        orderType: lastCompletedOrder.order_type,
        customerName: lastCompletedOrder.customer_name,
        customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
        customerDoc: lastCompletedOrder.customer_doc,
        docType: lastCompletedOrder.doc_type,
        paymentMethod: lastCompletedOrder.payment_method,
        createdAt: lastCompletedOrder.created_at,
        items: lastCompletedOrder.items,
        total: safeTotal,
        cashReceived: lastCompletedOrder.cash_received,
        vuelto: lastCompletedOrder.vuelto,
      }, customTicketStoreSettings);
      if (res.success) showToast("success", res.message);
    } catch {
      showToast("error", "No se pudo copiar la foto del comprobante");
    } finally {
      setIsSharingReceiptImage(false);
    }
  };

  const handleShareReceiptPDF = async () => {
    if (!lastCompletedOrder) return;
    setIsSharingReceiptImage(true);
    try {
      const safeTotal = getOrderSafeTotal(lastCompletedOrder);
      const res = await shareTicketPdfNative({
        orderId: lastCompletedOrder.id,
        restaurantName: user?.restaurantName || "Komi Restobar",
        tableNumber: lastCompletedOrder.table_number,
        orderType: lastCompletedOrder.order_type,
        customerName: lastCompletedOrder.customer_name,
        customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
        customerDoc: lastCompletedOrder.customer_doc,
        docType: lastCompletedOrder.doc_type,
        paymentMethod: lastCompletedOrder.payment_method,
        createdAt: lastCompletedOrder.created_at,
        items: lastCompletedOrder.items,
        total: safeTotal,
        cashReceived: lastCompletedOrder.cash_received,
        vuelto: lastCompletedOrder.vuelto,
      }, customTicketStoreSettings);
      if (res.success) showToast("success", res.message);
    } catch {
      showToast("error", "No se pudo generar o compartir el PDF");
    } finally {
      setIsSharingReceiptImage(false);
    }
  };

  const handleDownloadReceiptPNG = async () => {
    if (!lastCompletedOrder) return;
    try {
      showToast("info", "Generando imagen del ticket...");
      await downloadTicketImage({
        orderId: lastCompletedOrder.id,
        restaurantName: user?.restaurantName || "Komi Restobar",
        tableNumber: lastCompletedOrder.table_number,
        orderType: lastCompletedOrder.order_type,
        customerName: lastCompletedOrder.customer_name,
        customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
        customerDoc: lastCompletedOrder.customer_doc,
        docType: lastCompletedOrder.doc_type,
        paymentMethod: lastCompletedOrder.payment_method,
        createdAt: lastCompletedOrder.created_at,
        items: lastCompletedOrder.items,
        total: lastCompletedOrder.total,
        cashReceived: lastCompletedOrder.cash_received,
        vuelto: lastCompletedOrder.vuelto,
      });
      showToast("success", "¡Imagen PNG del comprobante descargada!");
    } catch {
      showToast("error", "Error al descargar imagen del ticket");
    }
  };

  const handleSendWhatsApp = (targetPhone?: string) => {
    if (!lastCompletedOrder) return;
    const phone = targetPhone !== undefined ? targetPhone : receiptWhatsAppPhone;

    if (phone && lastCompletedOrder.customer_name && lastCompletedOrder.customer_name !== "Cliente sin registrar") {
      saveClientWithPhone(lastCompletedOrder.customer_name, phone);
      setSavedClientsList(getSavedClientsWithPhone());
    }

    sendTicketViaWhatsApp(
      {
        orderId: lastCompletedOrder.id,
        restaurantName: user?.restaurantName || "Komi Restobar",
        tableNumber: lastCompletedOrder.table_number,
        orderType: lastCompletedOrder.order_type,
        customerName: lastCompletedOrder.customer_name,
        customerPhone: phone,
        docType: lastCompletedOrder.doc_type,
        paymentMethod: lastCompletedOrder.payment_method,
        createdAt: lastCompletedOrder.created_at,
        items: lastCompletedOrder.items,
        total: lastCompletedOrder.total,
      },
      phone,
      user?.restaurantName || "Komi Restobar"
    );

    showToast("success", "Abriendo WhatsApp con el ticket...");
  };

  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  // Permiso de facturación electrónica SUNAT configurado por Super Admin
  const [hasBillingPermission, setHasBillingPermission] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("komi_has_billing_permission");
        if (stored !== null) return stored === "true";
      } catch {}
    }
    return false;
  });

  useEffect(() => {
    const fetchBillingStatus = async () => {
      try {
        let slug = "";
        try {
          const storeSettings = localStorage.getItem("komi_store_settings");
          if (storeSettings) {
            const parsed = JSON.parse(storeSettings);
            slug = parsed?.slug || "";
          }
        } catch {}

        const res = await fetch(`/api/admin/modules/status${slug ? `?slug=${encodeURIComponent(slug)}` : ""}`);
        const data = await res.json();
        if (data.ok && typeof data.has_billing_permission === "boolean") {
          setHasBillingPermission(data.has_billing_permission);
          localStorage.setItem("komi_has_billing_permission", String(data.has_billing_permission));
          if (!data.has_billing_permission) {
            setPaymentDocType("NTV");
          }
        }
      } catch {}
    };

    fetchBillingStatus();

    const handleSync = () => fetchBillingStatus();
    window.addEventListener("komi_store_settings_updated", handleSync);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "komi_modules_updated_at" || e.key === "komi_has_billing_permission") {
        fetchBillingStatus();
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("komi_store_settings_updated", handleSync);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const showToast = (type: "success" | "error" | "info", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 3500);
  };

  // Auth & Store init
  useEffect(() => {
    if (!isHydrated) return;
    if (!isLoggedIn || !user) {
      router.replace("/login");
      return;
    }
    const tenantTarget = user?.storeSlug || user?.restaurantId || user?.accountId;
    refreshProducts(tenantTarget);
  }, [isHydrated, isLoggedIn, user, router, refreshProducts]);

  // Dynamic Restaurant Tables configured by Admin
  const [restaurantTables, setRestaurantTables] = useState<RestaurantTable[]>([]);
  const allTablesConfigRef = useRef<{ total_tables: number; default_capacity: number; tables: RestaurantTable[] }>({
    total_tables: 12,
    default_capacity: 4,
    tables: [],
  });
  const tablesStorageKey = tenantTarget
    ? `restaurant_tables_config_${tenantTarget}`
    : "restaurant_tables_config";

  const loadTablesConfig = useCallback(async () => {
    // 1. Instant local storage hydration
    if (typeof window !== "undefined") {
      try {
        const local =
          localStorage.getItem(tablesStorageKey) ||
          localStorage.getItem("restaurant_tables_config");
        if (local) {
          const parsed = JSON.parse(local);
          if (parsed && Array.isArray(parsed.tables) && parsed.tables.length > 0) {
            allTablesConfigRef.current = {
              total_tables: parsed.total_tables || parsed.tables.length,
              default_capacity: parsed.default_capacity || 4,
              tables: parsed.tables,
            };
            setRestaurantTables(parsed.tables.filter((t: RestaurantTable) => t.is_active !== false));
          }
        }
      } catch {}
    }

    // 2. Fetch from server API with cache buster
    try {
      const qsSep = tenantQs ? `${tenantQs}&_t=${Date.now()}` : `?_t=${Date.now()}`;
      const res = await fetch(`/api/admin/tables${qsSep}`, {
        cache: "no-store",
        headers: tenantHeaders,
      });
      const json = await res.json();
      if (json.data && Array.isArray(json.data.tables) && json.data.tables.length > 0) {
        allTablesConfigRef.current = {
          total_tables: json.data.total_tables || json.data.tables.length,
          default_capacity: json.data.default_capacity || 4,
          tables: json.data.tables,
        };
        const active = json.data.tables.filter((t: RestaurantTable) => t.is_active !== false);
        setRestaurantTables(active);
        if (typeof window !== "undefined") {
          localStorage.setItem(tablesStorageKey, JSON.stringify(json.data));
          localStorage.setItem("restaurant_tables_config", JSON.stringify(json.data));
        }
      }
    } catch {}
  }, [tablesStorageKey, tenantQs, tenantHeaders]);

  useEffect(() => {
    loadTablesConfig();

    const handleUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ total_tables?: number; default_capacity?: number; tables?: RestaurantTable[] }>).detail;
      if (detail && Array.isArray(detail.tables)) {
        allTablesConfigRef.current = {
          total_tables: detail.total_tables || detail.tables.length,
          default_capacity: detail.default_capacity || 4,
          tables: detail.tables,
        };
        setRestaurantTables(detail.tables.filter((t: RestaurantTable) => t.is_active !== false));
      } else {
        loadTablesConfig();
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === tablesStorageKey || e.key === "restaurant_tables_config") {
        loadTablesConfig();
      }
    };

    window.addEventListener("restaurant_tables_updated", handleUpdate);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", loadTablesConfig);

    return () => {
      window.removeEventListener("restaurant_tables_updated", handleUpdate);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", loadTablesConfig);
    };
  }, [loadTablesConfig, tablesStorageKey]);

  const effectiveTables = useMemo(() => {
    if (restaurantTables.length > 0) {
      return restaurantTables;
    }
    return DEFAULT_TABLES.map((num) => ({
      id: `table_${num}`,
      number: num,
      label: `Mesa ${num}`,
      capacity: 4,
      zone: "Salón Principal",
      is_active: true,
      reservation: null,
    }));
  }, [restaurantTables]);

  const availableTableZones = useMemo(() => {
    const set = new Set<string>();
    effectiveTables.forEach((t) => {
      if (t.zone && t.zone.trim()) set.add(t.zone.trim());
    });
    return Array.from(set);
  }, [effectiveTables]);

  const canManageTables = useMemo(() => {
    if (!user) return false;
    return (
      ["owner", "admin", "superadmin"].includes(user.role) ||
      Boolean(user.permissions?.includes("admin.tables.manage"))
    );
  }, [user]);

  const { notify } = useOpsNotificationStore();
  const prevOrdersStatusMapRef = useRef<Map<string, string>>(new Map());
  const isFirstWaiterLoadRef = useRef(true);
  // Espejo de órdenes + marca de última sincronización para polling incremental
  const activeOrdersRef = useRef<ActiveOrder[]>([]);
  const lastSyncRef = useRef<string | null>(null);

  // Fetch active orders to display table occupancy and kitchen ready events
  const fetchActiveOrders = useCallback(async (incremental = false) => {
    try {
      const useIncremental = incremental && lastSyncRef.current;
      const sinceParam = useIncremental
        ? `&updated_since=${encodeURIComponent(lastSyncRef.current as string)}`
        : "";
      const activeQs = tenantQs ? `${tenantQs}&active_only=true${sinceParam}` : `?active_only=true${sinceParam}`;
      const res = await fetch(`/api/waiter/orders${activeQs}`, { headers: tenantHeaders });
      const json = await res.json();
      const all = (json.data || []) as ActiveOrder[];
      // Fusionar con lo conocido (upsert por id); en carga completa se reemplaza
      let pool: ActiveOrder[];
      if (useIncremental) {
        const map = new Map(activeOrdersRef.current.map((o) => [o.id, o] as [string, ActiveOrder]));
        all.forEach((o) => {
          if (o.archived || o.status === "cancelled" || o.status === "completed") {
            map.delete(o.id);
          } else {
            map.set(o.id, o);
          }
        });
        pool = [...map.values()];
      } else {
        pool = all;
      }
      // Mantener pedidos activos:
      // - Mesa: activa mientras no esté cancelada ni archivada ni completada y aún no haya sido pagada
      // - Para llevar o delivery: activo mientras no esté cancelado ni archivado ni completado (incluso si ya fue pagado en caja/POS, para que el mesero sepa que cocina lo está preparando o ya lo terminó y pueda entregarlo)
      const current = pool.filter((o) => {
        if (o.status === "cancelled" || o.archived || o.status === "completed") return false;
        if (o.order_type === "mesa" || (!o.order_type && o.table_number)) {
          if (o.payment_status === "paid") return false;
        }
        return true;
      });

      // Detección en tiempo real:
      // 1. Si ingresó un NUEVO pedido (por ejemplo, desde la tienda online por WhatsApp o mesa remota)
      // 2. Si cocina marcó una comanda como LISTO ("served")
      if (!isFirstWaiterLoadRef.current) {
        current.forEach((o) => {
          const prevStatus = prevOrdersStatusMapRef.current.get(o.id);

          // Nuevo pedido entrante
          if (prevStatus === undefined) {
            const isDelivery = o.order_type === "delivery";
            const isTakeaway = o.order_type === "llevar";
            const orderLabel = isDelivery
              ? "Delivery Web"
              : isTakeaway
              ? "Pedido Para Llevar"
              : `Mesa ${o.table_number || "?"}`;

            notify({
              type: "new_order",
              title: `¡Nuevo Pedido! ${orderLabel}`,
              subtitle: `${o.customer_name || "Cliente"} • Total S/${o.total.toFixed(2)} (${o.items.length} platos)`,
              tableNumber: o.table_number,
              orderType: o.order_type,
            });
          } else if (o.status === "served" && prevStatus !== "served") {
            // Plato terminado en cocina
            const isTakeaway = o.order_type === "llevar" || o.order_type === "delivery";
            const custName = o.customer_name?.trim() || "";
            const tableStr = `Mesa ${o.table_number || "1"}`;
            const title = isTakeaway
              ? `¡Pedido Listo! Para Llevar`
              : `¡Plato Listo! ${tableStr}`;
            const subtitle = isTakeaway
              ? `Pedido para: ${custName || "Cliente"} • ¡Listo para empaquetar y entregar!`
              : `${tableStr}${custName ? ` (Cliente: ${custName})` : ""} • ¡Listo para recoger y servir!`;

            notify({
              type: "order_ready",
              title,
              subtitle,
              tableNumber: o.table_number,
              orderType: o.order_type,
            });
          }
        });
      }

      isFirstWaiterLoadRef.current = false;
      const newStatusMap = new Map<string, string>();
      current.forEach((o) => newStatusMap.set(o.id, o.status));
      prevOrdersStatusMapRef.current = newStatusMap;

      activeOrdersRef.current = current;
      setActiveOrders(current);
      // Margen de 30s para no perder actualizaciones que lleguen durante el fetch
      lastSyncRef.current = new Date(Date.now() - 30000).toISOString();
    } catch {
      // silently fallback
    } finally {
      setLoadingOrders(false);
    }
  }, [tenantQs, tenantHeaders, notify]);

  useEffect(() => {
    fetchActiveOrders();

    // 1. Suscripción instantánea WebSocket por Supabase Realtime (<150ms)
    // Permite que el mesero reciba el aviso de "¡Plato listo!" de cocina al instante
    const unsubscribeOps = subscribeToRestaurantOps(tenantTarget, "*", () => {
      fetchActiveOrders(true);
    });

    // 2. Polling secundario de respaldo
    const interval = setInterval(() => {
      if (shouldPausePolling(IDLE_TIMEOUTS.staff)) return;
      fetchActiveOrders(true);
    }, 14000);

    const handleSync = () => fetchActiveOrders(true);
    window.addEventListener("komi_new_order_created", handleSync);
    window.addEventListener("komi_order_delivered", handleSync);
    window.addEventListener("storage", (e) => {
      if (e.key === "komi_new_order_created" || e.key === "komi_order_delivered_sync") {
        handleSync();
      }
    });

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchActiveOrders(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      unsubscribeOps();
      clearInterval(interval);
      window.removeEventListener("komi_new_order_created", handleSync);
      window.removeEventListener("komi_order_delivered", handleSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchActiveOrders, tenantTarget]);

  // Map tables to active orders
  const tableOrderMap = useMemo(() => {
    const map = new Map<string, ActiveOrder>();
    for (const ord of activeOrders) {
      if (
        (ord.order_type === "mesa" || (!ord.order_type && ord.table_number)) &&
        ord.table_number &&
        ord.status !== "cancelled" &&
        ord.status !== "completed" &&
        ord.payment_status !== "paid" &&
        !ord.archived
      ) {
        const tblKey = String(ord.table_number);
        // Only keep the most recent active order per table (activeOrders is ordered newest first)
        if (!map.has(tblKey)) {
          map.set(tblKey, ord);
        }
      }
    }
    return map;
  }, [activeOrders]);

  // Active Takeaway & Delivery orders (incluye pedidos pagados que aún no han sido entregados al cliente)
  const activeTakeaways = useMemo(() => {
    return activeOrders.filter(
      (o) =>
        (o.order_type === "llevar" || o.order_type === "delivery") &&
        o.status !== "cancelled" &&
        o.status !== "completed" &&
        !o.archived
    );
  }, [activeOrders]);

  // Products
  const allProducts = useMemo(() => {
    if (storeProducts && storeProducts.length > 0) return storeProducts;
    const isExplicitlyOther =
      (user?.restaurantId && !['acc_que_bravazo', 'quebravazo', '00000000-0000-4000-a000-000000000001'].includes(user.restaurantId)) ||
      (user?.storeSlug && user.storeSlug !== 'quebravazo') ||
      (user?.accountId && !['acc_que_bravazo', 'quebravazo'].includes(user.accountId)) ||
      (user?.restaurantName && !user.restaurantName.toLowerCase().includes('bravazo')) ||
      (user?.email && !user.email.toLowerCase().includes('quebravazo') && !user.email.toLowerCase().includes('marlonpecho'));

    const isQueBravazo = !isExplicitlyOther && (user?.restaurantId === 'acc_que_bravazo' || user?.restaurantId === 'quebravazo' || user?.storeSlug === 'quebravazo');
    if (isQueBravazo) {
      return DEFAULT_RESTAURANT_PRODUCTS;
    }
    return [];
  }, [storeProducts, user]);

  const dynamicCategories = useMemo(() => {
    const list: Array<{ name: string; slug: string }> = [
      { name: "Todos", slug: "all" },
    ];
    const slugSet = new Set<string>();
    allProducts.forEach((p) => {
      const slug = p.category_slug || (p.category ? p.category.toLowerCase().replace(/\s+/g, '-') : '');
      if (slug && !slugSet.has(slug)) {
        slugSet.add(slug);
        list.push({
          name: p.category || slug,
          slug,
        });
      }
    });
    return list;
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    return allProducts.filter((p) => {
      const matchSearch =
        p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchCategory =
        selectedCategory === "all" ||
        p.category_slug === selectedCategory ||
        (p.category && p.category.toLowerCase() === selectedCategory);

      return matchSearch && matchCategory;
    });
  }, [allProducts, searchTerm, selectedCategory]);

  // Cart Calculations
  const newCartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  }, [cart]);

  const getOrderSafeTotal = useCallback((order: ActiveOrder | any | null) => {
    if (!order) return 0;
    if (order.total && Number(order.total) > 0) return Number(order.total);
    const itemsSum = (order.items || []).reduce(
      (sum: number, it: any) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
      0
    );
    const taper = Number(order.takeaway_charge) || 0;
    return itemsSum > 0 ? itemsSum + taper : Number(order.total) || 0;
  }, []);

  const existingOrderSubtotal = useMemo(() => {
    if (!existingOrder) return 0;
    return getOrderSafeTotal(existingOrder);
  }, [existingOrder, getOrderSafeTotal]);

  const takeawayCharge = useMemo(() => {
    if (orderType !== "llevar") return 0.0;
    let totalTaper = 0;
    for (const item of cart) {
      const catKey = (item.product.category_slug || item.product.category || "").toLowerCase();
      const catConfig = categoriesMap[catKey];
      const chargesTaper = catConfig !== undefined
        ? catConfig.charges_taper
        : !/bebida|gaseosa|refresco|cerveza|trago|jugo|agua|vino|snack/i.test(catKey);
      if (chargesTaper) {
        totalTaper += item.quantity * 1.00;
      }
    }
    return totalTaper;
  }, [orderType, cart, categoriesMap]);

  const totalCalculated = useMemo(() => {
    return existingOrderSubtotal + newCartSubtotal + (cart.length > 0 && !existingOrder ? takeawayCharge : 0);
  }, [existingOrderSubtotal, newCartSubtotal, takeawayCharge, cart.length, existingOrder]);

  const totalUnits = useMemo(() => {
    const fromExisting = existingOrder ? existingOrder.items.reduce((s, i) => s + i.quantity, 0) : 0;
    const fromNew = cart.reduce((s, i) => s + i.quantity, 0);
    return fromExisting + fromNew;
  }, [existingOrder, cart]);

  // Change / Vuelto
  const vuelto = useMemo(() => {
    const received = Number(cashReceived);
    if (isNaN(received) || received < totalCalculated) return 0;
    return received - totalCalculated;
  }, [cashReceived, totalCalculated]);

  // Close order modal safely with professional custom dialog
  const handleCloseOrderModal = useCallback(async () => {
    if (cart.length > 0) {
      const ok = await komiConfirm({
        title: "¿Descartar comanda en curso?",
        message: "Tienes platos agregados sin guardar en la comanda. ¿Deseas descartarlos y volver a las mesas?",
        badge: "CAMBIOS SIN GUARDAR",
        type: "warning",
        confirmText: "Descartar y Salir",
        cancelText: "Seguir en Comanda",
      });
      if (ok) {
        setCart([]);
        setOrderNotes("");
        setViewMode("tables");
      }
    } else {
      setCart([]);
      setOrderNotes("");
      setViewMode("tables");
    }
  }, [cart.length]);

  // Teclado: Escape cierra cualquier modal activo o el modal de pedido
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isReceiptModalOpen) {
          setIsReceiptModalOpen(false);
        } else if (isPaymentModalOpen) {
          setIsPaymentModalOpen(false);
        } else if (isOccupiedModalOpen) {
          setIsOccupiedModalOpen(false);
        } else if (quickOrderModalMode) {
          setQuickOrderModalMode(null);
        } else if (isNewTableModalOpen) {
          setIsNewTableModalOpen(false);
        } else if (reservationModalTable) {
          setReservationModalTable(null);
        } else if (viewMode === "order") {
          handleCloseOrderModal();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isReceiptModalOpen,
    isPaymentModalOpen,
    isOccupiedModalOpen,
    quickOrderModalMode,
    isNewTableModalOpen,
    reservationModalTable,
    viewMode,
    handleCloseOrderModal,
  ]);

  // --- ACTIONS ---

  // Computed table map metrics & filters
  const zoneCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    effectiveTables.forEach((t) => {
      const z = (t.zone || "Salón Principal").trim();
      counts[z] = (counts[z] || 0) + 1;
    });
    return counts;
  }, [effectiveTables]);

  const tablesInZone = useMemo(() => {
    if (activeViewTab === "all" || activeViewTab === "__takeaway__") {
      return effectiveTables;
    }
    return effectiveTables.filter(
      (t) => (t.zone || "Salón Principal").trim() === activeViewTab
    );
  }, [effectiveTables, activeViewTab]);

  const {
    freeCount,
    occupiedCount,
    reservedCount,
    globalOccupiedCount,
    globalFreeCount,
    occupancyPct,
  } = useMemo(() => {
    let zoneFree = 0;
    let zoneOcc = 0;
    let zoneRes = 0;
    tablesInZone.forEach((t) => {
      if (tableOrderMap.has(t.number)) {
        zoneOcc += 1;
      } else if (t.reservation && t.reservation.time) {
        zoneRes += 1;
      } else {
        zoneFree += 1;
      }
    });

    let gOcc = 0;
    let gFree = 0;
    effectiveTables.forEach((t) => {
      if (tableOrderMap.has(t.number)) {
        gOcc += 1;
      } else if (!t.reservation || !t.reservation.time) {
        gFree += 1;
      }
    });

    const total = effectiveTables.length;
    const pct = total > 0 ? Math.round((gOcc / total) * 100) : 0;
    return {
      freeCount: zoneFree,
      occupiedCount: zoneOcc,
      reservedCount: zoneRes,
      globalOccupiedCount: gOcc,
      globalFreeCount: gFree,
      occupancyPct: pct,
    };
  }, [tablesInZone, effectiveTables, tableOrderMap]);

  const isSearching = tableSearch.trim().length > 0;

  const filteredTables = useMemo(() => {
    const q = tableSearch.trim();
    const baseTables = q ? effectiveTables : tablesInZone;
    return baseTables.filter((table) => {
      const active = tableOrderMap.get(table.number);
      const isOccupied = Boolean(active);
      const isReserved = !isOccupied && Boolean(table.reservation && table.reservation.time);

      if (statusFilter === "free" && (isOccupied || isReserved)) return false;
      if (statusFilter === "occupied" && !isOccupied) return false;
      if (statusFilter === "reserved" && !isReserved) return false;

      if (!q) return true;
      return matchesSearchTokens(
        [
          table.number,
          `mesa ${table.number}`,
          table.label,
          table.zone,
          active?.waiter_name,
          active?.customer_name,
          active?.customer_phone,
          active?.customer_doc,
          active?.notes,
          active?.id,
          ...(active?.items || []).flatMap((it) => [it.title, it.notes]),
          table.reservation?.customer_name,
          table.reservation?.notes,
          table.reservation?.time,
        ],
        q
      );
    });
  }, [effectiveTables, tablesInZone, tableOrderMap, statusFilter, tableSearch]);

  const filteredTakeaways = useMemo(() => {
    const q = tableSearch.trim();
    if (!q) return activeTakeaways;
    return activeTakeaways.filter((ord) => {
      const shortCode = String(ord.id || "").replace(/[^a-zA-Z0-9]/g, "").slice(-4);
      return matchesSearchTokens(
        [
          ord.id,
          shortCode,
          `#${shortCode}`,
          ord.customer_name,
          ord.customer_phone,
          ord.customer_doc,
          ord.waiter_name,
          ord.notes,
          ord.order_type === "delivery" ? "delivery reparto envio" : "para llevar recojo",
          ...(ord.items || []).flatMap((it) => [it.title, it.notes]),
        ],
        q
      );
    });
  }, [activeTakeaways, tableSearch]);

  const suggestedNextTableNumber = useMemo(() => {
    const numeric = effectiveTables
      .map((t) => parseInt(t.number, 10))
      .filter((n) => !Number.isNaN(n));
    const maxNum = numeric.length > 0 ? Math.max(...numeric) : effectiveTables.length;
    return String(maxNum + 1);
  }, [effectiveTables]);

  const { shiftLabel, liveTimeStr } = useMemo(() => {
    if (!nowTick) {
      return { shiftLabel: "Turno: Día", liveTimeStr: "--:--" };
    }
    const d = new Date(nowTick);
    const hr = d.getHours();
    const sLabel =
      hr < 12 ? "Turno: Mañana" : hr < 18 ? "Turno: Almuerzo" : "Turno: Cena";
    const tStr = `${String(hr).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return { shiftLabel: sLabel, liveTimeStr: tStr };
  }, [nowTick]);

  // Select a free table directly
  const handleSelectFreeTable = (table: RestaurantTable) => {
    setSelectedTable(table.number);
    setOrderType("mesa");
    setExistingOrder(null);
    setCustomerName("");
    setCustomerPhone("");
    setCustomerDoc("");
    setCustomerDocType("");
    setCustomerId("");
    setCart([]);
    setOrderNotes("");
    setViewMode("order");
  };

  // Open occupied table summary modal (Ver / Cobrar / Cancelar)
  const handleViewTableOrder = (tableNum: string, existing: ActiveOrder) => {
    setOccupiedModalTable(tableNum);
    setOccupiedModalOrder(existing);
    setIsOccupiedModalOpen(true);
  };

  // Direct + Añadir flow for an occupied table or active takeaway
  const handleDirectAddItems = (tableNum: string, existing: ActiveOrder) => {
    if (tableNum) {
      setSelectedTable(tableNum);
      setOrderType("mesa");
    } else {
      setSelectedTable("");
      setOrderType(existing.order_type === "delivery" ? "delivery" : "llevar");
    }
    setExistingOrder(existing);
    setCustomerName(existing.customer_name || "");
    setCustomerPhone(existing.customer_phone || "");
    setCustomerDoc(existing.customer_doc || "");
    setCustomerDocType(existing.customer_doc_type || "");
    setCustomerId(existing.customer_id || "");
    setCart([]);
    setOrderNotes("");
    setViewMode("order");
  };

  // Start takeaway or delivery order from QuickOrderTypeModal
  const handleConfirmQuickOrder = (data: {
    mode: "llevar" | "delivery";
    customerName: string;
    customerPhone: string;
    notes: string;
  }) => {
    setSelectedTable("");
    setOrderType(data.mode);
    setExistingOrder(null);
    setCustomerName(
      data.customerName || (data.mode === "delivery" ? "Cliente Delivery" : "Cliente para llevar")
    );
    setCustomerPhone(data.customerPhone || "");
    setCustomerDoc("");
    setCustomerDocType("");
    setCustomerId("");
    setCart([]);
    setOrderNotes(data.notes || "");
    setShowNotesInput(Boolean(data.notes));
    setQuickOrderModalMode(null);
    setViewMode("order");
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([loadTablesConfig(), fetchActiveOrders(false)]);
      showToast("info", "Mesas y comandas actualizadas.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCreateNewTable = async (tableData: {
    number: string;
    label: string;
    capacity: number;
    zone: string;
  }) => {
    const duplicate = effectiveTables.some(
      (t) => t.number.trim().toLowerCase() === tableData.number.trim().toLowerCase()
    );
    if (duplicate) {
      showToast("error", `Ya existe una mesa con el número "${tableData.number}".`);
      return;
    }

    setSavingNewTable(true);
    try {
      const baseTables =
        allTablesConfigRef.current.tables.length > 0
          ? allTablesConfigRef.current.tables
          : effectiveTables;

      const newTable: RestaurantTable = {
        id: `table_${Date.now()}`,
        number: tableData.number,
        label: tableData.label,
        capacity: tableData.capacity,
        zone: tableData.zone,
        is_active: true,
        reservation: null,
      };

      const nextTables = [...baseTables, newTable];
      const payload = {
        total_tables: nextTables.length,
        default_capacity: allTablesConfigRef.current.default_capacity || 4,
        tables: nextTables,
      };

      const res = await fetch(`/api/admin/tables${tenantQs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || "No se pudo crear la mesa");
      }

      const savedData = json.data || payload;
      allTablesConfigRef.current = savedData;
      setRestaurantTables(savedData.tables.filter((t: RestaurantTable) => t.is_active !== false));

      if (typeof window !== "undefined") {
        localStorage.setItem(tablesStorageKey, JSON.stringify(savedData));
        localStorage.setItem("restaurant_tables_config", JSON.stringify(savedData));
        window.dispatchEvent(new CustomEvent("restaurant_tables_updated", { detail: savedData }));
      }

      setIsNewTableModalOpen(false);
      showToast("success", `Mesa ${tableData.number} creada en ${tableData.zone}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al crear la nueva mesa.";
      showToast("error", msg);
    } finally {
      setSavingNewTable(false);
    }
  };

  const handleSaveReservation = async (
    table: RestaurantTable,
    reservation: TableReservation | null
  ) => {
    setSavingReservation(true);
    const prevTables = restaurantTables;

    // Actualización optimista
    const optimistic = effectiveTables.map((t) =>
      t.id === table.id || t.number === table.number ? { ...t, reservation } : t
    );
    setRestaurantTables(optimistic);

    try {
      const res = await fetch(`/api/admin/tables${tenantQs}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          tableId: table.id,
          tableNumber: table.number,
          reservation,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || "Error al guardar la reserva");
      }

      const savedData = json.data;
      if (savedData && Array.isArray(savedData.tables)) {
        allTablesConfigRef.current = savedData;
        setRestaurantTables(savedData.tables.filter((t: RestaurantTable) => t.is_active !== false));
        if (typeof window !== "undefined") {
          localStorage.setItem(tablesStorageKey, JSON.stringify(savedData));
          localStorage.setItem("restaurant_tables_config", JSON.stringify(savedData));
          window.dispatchEvent(new CustomEvent("restaurant_tables_updated", { detail: savedData }));
        }
      }

      setReservationModalTable(null);
      showToast(
        "success",
        reservation
          ? `Reserva guardada para Mesa ${table.number} (${reservation.time}).`
          : `Reserva liberada en Mesa ${table.number}.`
      );
    } catch (err: unknown) {
      setRestaurantTables(prevTables);
      const msg = err instanceof Error ? err.message : "No se pudo actualizar la reserva.";
      showToast("error", msg);
    } finally {
      setSavingReservation(false);
    }
  };

  const handleSeatReservation = async (table: RestaurantTable) => {
    const resCustomer = table.reservation?.customer_name || "";
    const resNotes = table.reservation?.notes || "";
    await handleSaveReservation(table, null);
    setSelectedTable(table.number);
    setOrderType("mesa");
    setExistingOrder(null);
    setCustomerName(resCustomer);
    setCustomerPhone("");
    setCustomerDoc("");
    setCustomerDocType("");
    setCustomerId("");
    setCart([]);
    setOrderNotes(resNotes);
    setShowNotesInput(Boolean(resNotes));
    setViewMode("order");
  };

  // Select an existing takeaway order (abre modal con opciones de Editar o Cobrar)
  const handleSelectExistingTakeaway = (order: ActiveOrder) => {
    setOccupiedModalTable(null);
    setOccupiedModalOrder(order);
    setIsOccupiedModalOpen(true);
  };

  // --- CLIENTE (CRM) ---
  const resetClientFields = () => {
    setCustomerName("");
    setCustomerPhone("");
    setCustomerDoc("");
    setCustomerDocType("");
    setCustomerId("");
  };

  const applyClient = (client: { id?: string; name: string; phone?: string; doc_type?: string; doc_number?: string }) => {
    setCustomerName(client.name || "");
    setCustomerPhone(client.phone || "");
    setCustomerDoc(client.doc_number || "");
    setCustomerDocType(client.doc_type || "");
    setCustomerId(client.id || "");
    setClientModalOpen(false);
    setClientError(null);
    showToast("success", `Cliente asignado: ${client.name}`);
  };

  const handleClearClient = () => {
    resetClientFields();
    showToast("info", "Cliente removido del pedido.");
  };

  const searchCustomers = async (q: string) => {
    setClientLoading(true);
    setClientError(null);
    try {
      const res = await fetch(`/api/waiter/customers?q=${encodeURIComponent(q)}${tenantTarget ? `&slug=${encodeURIComponent(tenantTarget)}` : ""}`, {
        headers: tenantHeaders,
      });
      const json = await res.json();
      if (json.migration_pending) {
        setClientError("El módulo de clientes aún no está habilitado (falta la migración SQL).");
        setClientResults([]);
      } else {
        setClientResults(json.data || []);
      }
    } catch {
      setClientError("No se pudo buscar clientes.");
    } finally {
      setClientLoading(false);
    }
  };

  const openClientModal = (mode: "search" | "create") => {
    setClientMode(mode);
    setClientError(null);
    if (mode === "create") {
      setClientForm({ name: customerName || "", phone: customerPhone || "", doc_type: customerDocType || "dni", doc_number: customerDoc || "" });
    } else {
      setClientSearch(customerName || "");
    }
    setClientModalOpen(true);
  };

  const handleCreateCustomer = async () => {
    if (!clientForm.name.trim()) {
      setClientError("El nombre del cliente es obligatorio.");
      return;
    }
    setClientSaving(true);
    setClientError(null);
    try {
      const res = await fetch(`/api/waiter/customers${tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : ""}`, {
        method: "POST",
        headers: tenantHeaders,
        body: JSON.stringify(clientForm),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.conflict && json.existing) {
          setClientError(`${json.error} Puedes asignarlo directamente.`);
          setClientResults([json.existing]);
          setClientMode("search");
        } else {
          setClientError(json.error || "No se pudo registrar el cliente.");
        }
        return;
      }
      applyClient(json.data);
    } catch {
      setClientError("Error de conexión al registrar el cliente.");
    } finally {
      setClientSaving(false);
    }
  };

  // Búsqueda de clientes con debounce mientras el modal está abierto en modo búsqueda
  useEffect(() => {
    if (!clientModalOpen || clientMode !== "search") return;
    const handle = setTimeout(() => {
      searchCustomers(clientSearch.trim());
    }, 300);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientSearch, clientModalOpen, clientMode]);

  // Add product to cart
  const handleAddToCart = (product: Product) => {
    if (!isCashOpen) {
      showToast("error", "No se pueden elegir productos porque la caja está cerrada. Debes aperturar caja primero.");
      return;
    }

    setCart((prev) => {
      const exists = prev.find((item) => item.product.id === product.id);
      if (exists) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });

    setRecentlyAddedId(product.id);
    setTimeout(() => {
      const el = document.getElementById(`comanda-item-${product.id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 50);
    setTimeout(() => setRecentlyAddedId(null), 1200);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // --- BOTÓN 1: "Aceptar / Guardar y Enviar a Cocina" ---
  const handleSaveAndSendKitchen = async () => {
    if (cart.length === 0 && !existingOrder) {
      showToast("error", "Agrega al menos un producto al pedido.");
      return;
    }

    setSubmittingOrder(true);

    try {
      if (existingOrder) {
        // Appending new items to existing order in this table
        if (cart.length === 0) {
          showToast("success", "No había nuevos productos por agregar.");
          setViewMode("tables");
          return;
        }

        const combinedItems = [
          ...existingOrder.items,
          ...cart.map((c) => {
            const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
              `${c.product.title} ${(c.product.category_slug || c.product.category || "")}`
            );
            let sendToKitchen: boolean;
            if (c.product.send_to_kitchen !== undefined && c.product.send_to_kitchen !== null) {
              sendToKitchen = Boolean(c.product.send_to_kitchen);
            } else if (isBarOrSnack) {
              sendToKitchen = false;
            } else {
              const catKey = (c.product.category_slug || c.product.category || "").toLowerCase();
              const catConfig = categoriesMap[catKey];
              if (catConfig !== undefined && catConfig.send_to_kitchen !== undefined) {
                sendToKitchen = Boolean(catConfig.send_to_kitchen);
              } else {
                sendToKitchen = true;
              }
            }
            return {
              product_id: c.product.id,
              title: c.product.title,
              price: c.product.price,
              quantity: c.quantity,
              notes: c.itemNotes || orderNotes || undefined,
              send_to_kitchen: sendToKitchen,
              skip_kitchen: !sendToKitchen,
            };
          }),
        ];

        const updatedSubtotal = existingOrder.subtotal + newCartSubtotal;
        const updatedTotal = existingOrder.total + newCartSubtotal;

        const res = await fetch(`/api/waiter/orders/${existingOrder.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: combinedItems,
            subtotal: updatedSubtotal,
            total: updatedTotal,
            status: "confirmed", // sends new items to kitchen
            customer_name: customerName?.trim() || existingOrder.customer_name || undefined,
            customer_phone: customerPhone?.trim() || existingOrder.customer_phone || undefined,
            customer_doc: customerDoc?.trim() || existingOrder.customer_doc || undefined,
            customer_doc_type: customerDocType || undefined,
            customer_id: customerId || undefined,
          }),
        });

        if (!res.ok) throw new Error("Error al actualizar la mesa");

        showToast("success", `¡Nuevos productos añadidos a Mesa ${selectedTable}!`);
      } else {
        // Create brand new order for table or takeaway
        const orderPayload = {
          waiter_id: user?.uid || "usr_waiter",
          waiter_name: user?.name || "Mesero",
          table_number: orderType === "mesa" ? selectedTable : null,
          order_type: orderType,
          items: cart.map((c) => {
            const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
              `${c.product.title} ${(c.product.category_slug || c.product.category || "")}`
            );
            let sendToKitchen: boolean;
            if (c.product.send_to_kitchen !== undefined && c.product.send_to_kitchen !== null) {
              sendToKitchen = Boolean(c.product.send_to_kitchen);
            } else if (isBarOrSnack) {
              sendToKitchen = false;
            } else {
              const catKey = (c.product.category_slug || c.product.category || "").toLowerCase();
              const catConfig = categoriesMap[catKey];
              if (catConfig !== undefined && catConfig.send_to_kitchen !== undefined) {
                sendToKitchen = Boolean(catConfig.send_to_kitchen);
              } else {
                sendToKitchen = true;
              }
            }
            return {
              product_id: c.product.id,
              title: c.product.title,
              price: c.product.price,
              quantity: c.quantity,
              notes: c.itemNotes || orderNotes || undefined,
              send_to_kitchen: sendToKitchen,
              skip_kitchen: !sendToKitchen,
            };
          }),
          subtotal: newCartSubtotal,
          takeaway_charge: takeawayCharge,
          total: totalCalculated,
          customer_name: customerName?.trim() || undefined,
          customer_phone: customerPhone?.trim() || undefined,
          customer_doc: customerDoc?.trim() || undefined,
          customer_doc_type: customerDocType || undefined,
          customer_id: customerId || undefined,
          status: "confirmed",
        };

        const res = await fetch("/api/waiter/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(orderPayload),
        });

        if (!res.ok) throw new Error("Error al crear la comanda");

        showToast(
          "success",
          orderType === "mesa"
            ? `¡Comanda enviada a cocina para Mesa ${selectedTable}!`
            : orderType === "delivery"
            ? "¡Comanda de delivery enviada a cocina!"
            : "¡Comanda para llevar enviada a cocina!"
        );
      }

      // Notificar a cocina (KDS) y caja al instante vía WebSocket (<150ms)
      broadcastRestaurantEvent(tenantTarget, "order_created", {
        tableNumber: selectedTable,
        orderType,
        waiterName: user?.name || "Mesero",
        total: totalCalculated,
      });

      await fetchActiveOrders();
      setCart([]);
      setOrderNotes("");
      setMobileCartOpen(false);
      setViewMode("tables");
    } catch {
      showToast("error", "Hubo un error al procesar el pedido. Intenta nuevamente.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  // --- BOTÓN 2: "Pagar / Cobrar" ---
  const handleOpenPayment = () => {
    if (!isCashOpen) {
      showToast("error", "No se puede cobrar la cuenta porque la caja está cerrada. Por favor apertura un turno de caja.");
      return;
    }
    if (cart.length === 0 && !existingOrder) {
      showToast("error", "No hay comanda para cobrar.");
      return;
    }
    setCashReceived(totalCalculated.toFixed(2));
    setPaymentMethod("Yape");
    setIsPaymentModalOpen(true);
  };

  const handleConfirmPayment = async (data?: {
    paymentMethod: PaymentMethod;
    docType: DocumentType;
    cashReceived: number;
    vuelto: number;
    referenceCode?: string;
  }) => {
    setSubmittingPayment(true);
    const finalMethod = data?.paymentMethod || paymentMethod;
    const finalDocType = data?.docType || paymentDocType;

    try {
      let orderIdToPay = existingOrder?.id;

      // If order wasn't saved yet, save it first and mark as paid
      if (!orderIdToPay) {
        const orderPayload = {
          waiter_id: user?.uid || "usr_waiter",
          waiter_name: user?.name || "Mesero",
          table_number: orderType === "mesa" ? selectedTable : null,
          order_type: orderType,
          items: cart.map((c) => {
            const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
              `${c.product.title} ${(c.product.category_slug || c.product.category || "")}`
            );
            let sendToKitchen: boolean;
            if (c.product.send_to_kitchen !== undefined && c.product.send_to_kitchen !== null) {
              sendToKitchen = Boolean(c.product.send_to_kitchen);
            } else if (isBarOrSnack) {
              sendToKitchen = false;
            } else {
              const catKey = (c.product.category_slug || c.product.category || "").toLowerCase();
              const catConfig = categoriesMap[catKey];
              if (catConfig !== undefined && catConfig.send_to_kitchen !== undefined) {
                sendToKitchen = Boolean(catConfig.send_to_kitchen);
              } else {
                sendToKitchen = true;
              }
            }
            return {
              product_id: c.product.id,
              title: c.product.title,
              price: c.product.price,
              quantity: c.quantity,
              send_to_kitchen: sendToKitchen,
              skip_kitchen: !sendToKitchen,
            };
          }),
          subtotal: newCartSubtotal,
          takeaway_charge: takeawayCharge,
          total: totalCalculated,
          customer_name: customerName,
          customer_phone: customerPhone?.trim() || undefined,
          customer_doc: customerDoc?.trim() || undefined,
          customer_doc_type: customerDocType || undefined,
          customer_id: customerId || undefined,
          status: "confirmed",
          payment_status: "paid",
          payment_method: finalMethod.toLowerCase(),
          doc_type: finalDocType,
        };

        const res = await fetch("/api/waiter/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...tenantHeaders },
          body: JSON.stringify(orderPayload),
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.data?.id) {
          throw new Error(json?.error || "Error al registrar y cobrar el pedido");
        }
        orderIdToPay = json.data.id;
      } else {
        // If there were pending items in cart, combine them first
        let finalItems = existingOrder?.items || [];
        if (cart.length > 0) {
          finalItems = [
            ...(existingOrder?.items || []),
            ...cart.map((c) => ({
              product_id: c.product.id,
              title: c.product.title,
              price: c.product.price,
              quantity: c.quantity,
            })),
          ];
        }

        const res = await fetch(`/api/waiter/orders/${orderIdToPay}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...tenantHeaders },
          body: JSON.stringify({
            items: finalItems,
            total: totalCalculated,
            payment_status: "paid",
            payment_method: finalMethod.toLowerCase(),
            doc_type: finalDocType,
            customer_name: customerName || existingOrder?.customer_name || undefined,
            customer_phone: customerPhone?.trim() || undefined,
            customer_doc: customerDoc?.trim() || undefined,
            customer_doc_type: customerDocType || undefined,
            customer_id: customerId || undefined,
            status: "served", // completed
            archived: orderType === "mesa",
          }),
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson?.error || "Error al procesar el pago");
        }
      }

      const finalCustomerName = (data as any)?.customerDoc?.name || customerName || "Cliente sin registrar";
      const finalCustomerPhone = (data as any)?.customerDoc?.phone || customerPhone || "";
      const finalCustomerDoc = (data as any)?.customerDoc?.docNumber || customerDoc || "";

      const receiptPayload = {
        id: orderIdToPay || `ord_${Date.now()}`,
        table_number: orderType === "mesa" ? selectedTable : null,
        order_type: orderType,
        customer_name: finalCustomerName,
        customer_phone: finalCustomerPhone,
        customer_doc: finalCustomerDoc,
        total: totalCalculated,
        payment_method: finalMethod,
        doc_type: finalDocType,
        cash_received: data?.cashReceived,
        vuelto: data?.vuelto,
        created_at: new Date().toISOString(),
        items: [
          ...(existingOrder?.items || []),
          ...cart.map((c) => ({
            title: c.product.title,
            price: c.product.price,
            quantity: c.quantity,
          })),
        ],
      };

      if (finalCustomerPhone && finalCustomerName && finalCustomerName !== "Cliente sin registrar") {
        saveClientWithPhone(finalCustomerName, finalCustomerPhone);
      }

      setLastCompletedOrder(receiptPayload);
      setIsPaymentModalOpen(false);
      setIsReceiptModalOpen(true);

      // Quitar la mesa al instante (optimista): no esperar al refetch para liberar.
      // Los "para llevar" se mantienen a propósito hasta entregarlos en cocina.
      if (orderType === "mesa" && orderIdToPay) {
        const paidId = orderIdToPay;
        activeOrdersRef.current = activeOrdersRef.current.filter((o) => o.id !== paidId);
        prevOrdersStatusMapRef.current.delete(paidId);
        setActiveOrders((prev) => prev.filter((o) => o.id !== paidId));
      }

      // Notificar a todos los dispositivos que la comanda fue pagada y la mesa liberada
      broadcastRestaurantEvent(tenantTarget, "order_paid", {
        orderId: orderIdToPay,
        tableNumber: selectedTable,
        orderType,
      });

      await fetchActiveOrders(false);
      setCart([]);
      setOrderNotes("");
      setMobileCartOpen(false);
      setViewMode("tables");
      showToast(
        "success",
        orderType === "mesa"
          ? `¡Mesa ${selectedTable} pagada y liberada con éxito!`
          : orderType === "delivery"
          ? "¡Pedido delivery cobrado con éxito!"
          : "¡Pedido para llevar cobrado con éxito!"
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error && err.message ? err.message : "Error al procesar el pago"
      );
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleCancelActiveOrder = async () => {
    if (!occupiedModalOrder) return;
    const isMesa = Boolean(occupiedModalTable);
    const targetLabel = isMesa
      ? `la Mesa ${occupiedModalTable}`
      : occupiedModalOrder.order_type === "delivery"
      ? "el pedido de Delivery Web"
      : "el pedido Para Llevar";

    const confirmed = await komiConfirm({
      title: isMesa ? "Cancelar Comanda" : "Cancelar Pedido",
      message: `Estas seguro de cancelar ${targetLabel} por un total de S/ ${occupiedModalOrder.total.toFixed(2)}?\n\nEsta accion anulara el pedido, liberara la mesa de inmediato y restaurara el stock de los productos.`,
      type: "danger",
      badge: "ANULAR COMANDA",
      confirmText: isMesa ? "Si, Cancelar Comanda" : "Si, Cancelar Pedido",
      cancelText: "Mantener Comanda",
    });

    if (!confirmed) return;

    const orderToCancel = occupiedModalOrder;
    const tableToFree = occupiedModalTable;

    // 1. CERRAR MODAL INMEDIATAMENTE - CERO LATENCIA
    setIsOccupiedModalOpen(false);
    setOccupiedModalOrder(null);
    setOccupiedModalTable(null);

    // 2. ACTUALIZACION OPTIMISTA EN MEMORIA PARA LIBERAR MESA AL INSTANTE
    activeOrdersRef.current = activeOrdersRef.current.filter((o) => {
      if (o.id === orderToCancel.id) return false;
      if (tableToFree && (o.order_type === "mesa" || o.table_number) && String(o.table_number) === String(tableToFree)) {
        return false;
      }
      return true;
    });
    prevOrdersStatusMapRef.current.delete(orderToCancel.id);
    setActiveOrders((prev) =>
      prev.filter((o) => {
        if (o.id === orderToCancel.id) return false;
        if (tableToFree && (o.order_type === "mesa" || o.table_number) && String(o.table_number) === String(tableToFree)) {
          return false;
        }
        return true;
      })
    );

    showToast("success", `Comanda de ${targetLabel} cancelada exitosamente.`);

    // 3. PERSISTIR EN EL SERVIDOR EN SEGUNDO PLANO
    try {
      const res = await fetch(`/api/waiter/orders/${orderToCancel.id}`, {
        method: "DELETE",
        headers: tenantHeaders,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Error al cancelar comanda");

      broadcastRestaurantEvent(tenantTarget, "order_cancelled", {
        orderId: orderToCancel.id,
        tableNumber: tableToFree || null,
      });

      await fetchActiveOrders(false);
    } catch (err: any) {
      showToast("error", err.message || "Error al sincronizar la cancelacion con el servidor.");
      await fetchActiveOrders(false);
    }
  };

  // --- ENTREGAR PEDIDO PARA LLEVAR / DELIVERY / MESA (Despachar al cliente) ---
  const [isDeliveringOrder, setIsDeliveringOrder] = useState(false);

  const handleDeliverOrder = async (orderId: string) => {
    setIsDeliveringOrder(true);
    const targetTable = occupiedModalTable;

    // 1. Actualización optimista instantánea (0 ms) en React state y en el Ref de sincronización
    activeOrdersRef.current = activeOrdersRef.current.filter(
      (o) => o.id !== orderId && (!targetTable || String(o.table_number) !== String(targetTable))
    );
    prevOrdersStatusMapRef.current.delete(orderId);
    setActiveOrders((prev) =>
      prev.filter(
        (o) => o.id !== orderId && (!targetTable || String(o.table_number) !== String(targetTable))
      )
    );

    setIsOccupiedModalOpen(false);
    setOccupiedModalOrder(null);
    setOccupiedModalTable(null);
    showToast(
      "success",
      targetTable
        ? `¡Mesa ${targetTable} liberada y pedido entregado con éxito!`
        : "¡Pedido entregado con éxito al cliente!"
    );

    // 2. Persistir en backend
    try {
      const res = await fetch(`/api/waiter/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({ status: "completed", archived: true, payment_status: "paid" }),
      });
      if (!res.ok) throw new Error();

      // Notificar a todos los dispositivos en tiempo real vía WebSockets (<150ms)
      broadcastRestaurantEvent(tenantTarget, "order_delivered", {
        orderId,
        tableNumber: targetTable || null,
      });

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_order_delivered"));
        localStorage.setItem("komi_order_delivered_sync", Date.now().toString());
      }
    } catch {
      showToast("error", "Error al registrar la entrega en el servidor.");
      await fetchActiveOrders(false);
    } finally {
      setIsDeliveringOrder(false);
    }
  };

  return (
    <div className="relative flex-1 flex flex-col h-full min-h-0 bg-stone-950 text-white overflow-hidden select-none">
      {/* Toast Alert */}
      {feedback && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border text-sm font-semibold transition-all animate-in fade-in slide-in-from-top-4 ${
            feedback.type === "success"
              ? "bg-stone-900 border-emerald-500/40 text-emerald-400"
              : feedback.type === "info"
              ? "bg-stone-900 border-sky-500/40 text-sky-400"
              : "bg-stone-900 border-rose-500/40 text-rose-400"
          }`}
        >
          {feedback.type === "success" ? (
            <Check size={16} />
          ) : feedback.type === "info" ? (
            <Info size={16} />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* --- VISTA BASE: MAPA DE MESAS UNIFICADO (DESKTOP + MÓVIL RESPONSIVO) --- */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 overflow-hidden bg-[#0b0d14]">
        {/* COLUMNA IZQUIERDA: BUSCADOR, TABS DE ZONA, FILTROS Y GRILLA DE MESAS */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* 1. Barra Superior: Buscador + Desplegable Disponibilidad (Móvil) + Meta (Desktop) */}
          <div className="px-3 sm:px-5 pt-3 pb-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0e1017]/90 shrink-0">
            <div className="flex items-center gap-2 flex-1 md:max-w-sm">
              <div className="relative flex-1 min-w-0">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Buscar mesa, cliente, plato o pedido..."
                  className="w-full pl-9 pr-8 py-2 bg-[#13161f] border border-white/[0.09] focus:border-amber-500/50 rounded-xl text-xs sm:text-sm text-white placeholder:text-stone-500 focus:outline-none transition-colors"
                />
                {tableSearch && (
                  <button
                    type="button"
                    onClick={() => setTableSearch("")}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-200 p-0.5 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Botón compacto con flecha para abrir disponibilidad solo cuando se presiona (Móvil) */}
              <button
                type="button"
                onClick={() => setMobileFilterOpen((prev) => !prev)}
                aria-expanded={mobileFilterOpen}
                className={`md:hidden inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  statusFilter === "free"
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    : statusFilter === "occupied"
                    ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                    : statusFilter === "reserved"
                    ? "bg-purple-500/15 text-purple-300 border-purple-500/40"
                    : mobileFilterOpen
                    ? "bg-white/10 text-white border-white/25"
                    : "bg-[#13161f] text-stone-300 border-white/[0.09]"
                }`}
                title="Ver disponibilidad de mesas"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    statusFilter === "free"
                      ? "bg-emerald-400"
                      : statusFilter === "occupied"
                      ? "bg-amber-400"
                      : statusFilter === "reserved"
                      ? "bg-purple-400"
                      : "bg-stone-400"
                  }`}
                />
                <span>
                  {statusFilter === "free"
                    ? `${freeCount} Libres`
                    : statusFilter === "occupied"
                    ? `${occupiedCount} Ocup.`
                    : statusFilter === "reserved"
                    ? `${reservedCount} Res.`
                    : "Estado"}
                </span>
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-200 ${
                    mobileFilterOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {/* Panel desplegable de disponibilidad en 1 sola fila horizontal (Solo si se presiona en Móvil) */}
            {mobileFilterOpen && (
              <div className="md:hidden grid grid-cols-4 gap-1.5 pt-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                <button
                  type="button"
                  onClick={() => {
                    if (activeViewTab === "__takeaway__") setActiveViewTab("all");
                    setStatusFilter("all");
                    setMobileFilterOpen(false);
                  }}
                  className={`py-1.5 px-1 rounded-lg text-[10.5px] font-bold border text-center whitespace-nowrap transition-all cursor-pointer ${
                    statusFilter === "all" && activeViewTab !== "__takeaway__"
                      ? "bg-white/15 text-white border-white/30"
                      : "bg-[#13161f] text-stone-400 border-white/[0.08]"
                  }`}
                >
                  Todas ({tablesInZone.length})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeViewTab === "__takeaway__") setActiveViewTab("all");
                    setStatusFilter((prev) => (prev === "free" ? "all" : "free"));
                    setMobileFilterOpen(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10.5px] font-bold border whitespace-nowrap transition-all cursor-pointer ${
                    statusFilter === "free"
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
                      : "bg-emerald-500/[0.08] text-emerald-400 border-emerald-500/25"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span>{freeCount} Libres</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeViewTab === "__takeaway__") setActiveViewTab("all");
                    setStatusFilter((prev) => (prev === "occupied" ? "all" : "occupied"));
                    setMobileFilterOpen(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10.5px] font-bold border whitespace-nowrap transition-all cursor-pointer ${
                    statusFilter === "occupied"
                      ? "bg-amber-500/25 text-amber-200 border-amber-500/60"
                      : "bg-amber-500/[0.08] text-amber-400 border-amber-500/25"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span>{occupiedCount} Ocup.</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeViewTab === "__takeaway__") setActiveViewTab("all");
                    setStatusFilter((prev) => (prev === "reserved" ? "all" : "reserved"));
                    setMobileFilterOpen(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10.5px] font-bold border whitespace-nowrap transition-all cursor-pointer ${
                    statusFilter === "reserved"
                      ? "bg-purple-500/25 text-purple-200 border-purple-500/60"
                      : "bg-purple-500/[0.08] text-purple-300 border-purple-500/25"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 shrink-0" />
                  <span>{reservedCount} Res.</span>
                </button>
              </div>
            )}

            {/* Meta info en Desktop */}
            <div className="hidden md:flex items-center gap-3 text-xs text-stone-300 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#13161f] border border-white/[0.07] font-medium">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isCashOpen ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
                <span>{shiftLabel}</span>
                {!isCashOpen && (
                  <span className="text-[10px] text-rose-400 font-bold ml-1">(Caja Cerrada)</span>
                )}
              </span>

              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                title="Actualizar mesas y comandas"
                className="p-2 rounded-lg bg-[#13161f] hover:bg-[#1a1e29] border border-white/[0.08] text-stone-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={14} className={isRefreshing ? "animate-spin text-amber-400" : ""} />
              </button>

              <span className="font-mono font-bold text-stone-300 tabular-nums px-1">
                {liveTimeStr}
              </span>
            </div>
          </div>

          {/* 3. Fila de Pestañas por Zona + Para Llevar + (+ Nueva Mesa en Desktop) */}
          <div className="px-3 sm:px-5 border-b border-white/[0.07] flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar shrink-0">
            {availableTableZones.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveViewTab("all")}
                  className={`py-2.5 text-xs sm:text-[13px] font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    activeViewTab === "all"
                      ? "border-amber-400 text-amber-400"
                      : "border-transparent text-stone-400 hover:text-stone-200"
                  }`}
                >
                  Todas ({effectiveTables.length})
                </button>
                {availableTableZones.map((zone) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setActiveViewTab(zone)}
                    className={`py-2.5 text-xs sm:text-[13px] font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                      activeViewTab === zone
                        ? "border-amber-400 text-amber-400"
                        : "border-transparent text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    {zone} ({zoneCounts[zone] || 0})
                  </button>
                ))}
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActiveViewTab("all")}
                className={`py-2.5 text-xs sm:text-[13px] font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  activeViewTab !== "__takeaway__"
                    ? "border-amber-400 text-amber-400"
                    : "border-transparent text-stone-400 hover:text-stone-200"
                }`}
              >
                {availableTableZones[0] || "Salón Principal"} ({effectiveTables.length})
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveViewTab("__takeaway__")}
              className={`py-2.5 text-xs sm:text-[13px] font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                activeViewTab === "__takeaway__"
                  ? "border-amber-400 text-amber-400"
                  : "border-transparent text-stone-400 hover:text-stone-200"
              }`}
            >
              Para Llevar ({activeTakeaways.length})
            </button>

            {canManageTables && (
              <button
                type="button"
                onClick={() => setIsNewTableModalOpen(true)}
                className="inline-flex items-center gap-1 py-2 text-xs font-semibold text-stone-400 hover:text-amber-400 whitespace-nowrap transition-colors cursor-pointer ml-auto"
              >
                <Plus size={13} />
                <span className="md:hidden">Mesa</span>
                <span className="hidden md:inline">Nueva Mesa</span>
              </button>
            )}
          </div>

          {/* 4. Pills de Filtro de Estado en Desktop */}
          {activeViewTab !== "__takeaway__" && (
            <div className="hidden md:flex items-center gap-2 px-5 pt-3.5 pb-1 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  statusFilter === "all"
                    ? "bg-white/10 text-white border-white/25"
                    : "bg-[#13161f] text-stone-400 border-white/[0.08] hover:text-white"
                }`}
              >
                Ver todas ({tablesInZone.length})
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === "free" ? "all" : "free"))}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  statusFilter === "free"
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
                    : "bg-emerald-500/[0.08] text-emerald-400 border-emerald-500/25 hover:border-emerald-500/45"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>{freeCount} Libres</span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === "occupied" ? "all" : "occupied"))}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  statusFilter === "occupied"
                    ? "bg-amber-500/25 text-amber-200 border-amber-500/60"
                    : "bg-amber-500/[0.08] text-amber-400 border-amber-500/25 hover:border-amber-500/45"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>{occupiedCount} Ocupadas</span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === "reserved" ? "all" : "reserved"))}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  statusFilter === "reserved"
                    ? "bg-purple-500/25 text-purple-200 border-purple-500/60"
                    : "bg-purple-500/[0.08] text-purple-300 border-purple-500/25 hover:border-purple-500/45"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-purple-400" />
                <span>{reservedCount} Reservadas</span>
              </button>
            </div>
          )}

          {/* 5. Contenido Principal Scrolleable (Búsqueda Global Unificada / Pestaña Para Llevar / Grilla de Mesas) */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-5">
            {isSearching ? (
              <div className="space-y-5 pb-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-stone-300">
                    Resultados para &ldquo;{tableSearch.trim()}&rdquo;:{" "}
                    <span className="text-amber-400">
                      {filteredTables.length + filteredTakeaways.length}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTableSearch("")}
                    className="text-xs font-semibold text-stone-400 hover:text-white underline cursor-pointer"
                  >
                    Limpiar búsqueda
                  </button>
                </div>

                {filteredTables.length === 0 && filteredTakeaways.length === 0 ? (
                  <div className="py-16 text-center rounded-2xl bg-[#13161f]/60 border border-white/[0.06] space-y-3">
                    <Search size={30} className="mx-auto text-stone-600" />
                    <div>
                      <p className="text-sm font-bold text-stone-300">
                        Sin resultados para &ldquo;{tableSearch.trim()}&rdquo;
                      </p>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Prueba buscando otro nombre de cliente, número de mesa o plato.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {filteredTakeaways.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                          Para Llevar y Delivery ({filteredTakeaways.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                          {filteredTakeaways.map((ord) => {
                            const isServed = ord.status === "served";
                            const isCompleted = ord.status === "completed";
                            const isReady = isServed || isCompleted;
                            const isPreparing = ord.status === "preparing";
                            const isDelivery = ord.order_type === "delivery";
                            const safeTotal = getOrderSafeTotal(ord);
                            const shortCode =
                              String(ord.id || "").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() ||
                              "0000";
                            const matchHint = getOrderMatchHint(ord, tableSearch);

                            return (
                              <div
                                key={ord.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleSelectExistingTakeaway(ord)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSelectExistingTakeaway(ord);
                                  }
                                }}
                                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                                  isReady
                                    ? "bg-emerald-950/35 border-emerald-500/60 hover:border-emerald-400"
                                    : isDelivery
                                    ? "bg-[#13161f] border-sky-500/35 hover:border-sky-400"
                                    : "bg-[#13161f] border-amber-500/35 hover:border-amber-400"
                                }`}
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-extrabold text-white truncate">
                                      #{shortCode} •{" "}
                                      {ord.customer_name ||
                                        (isDelivery ? "Cliente Delivery" : "Para Llevar")}
                                    </span>
                                    {isReady ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-stone-950 shrink-0">
                                        ¡LISTO!
                                      </span>
                                    ) : isPreparing ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/35 shrink-0">
                                        Preparando
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-800 text-stone-300 border border-white/10 shrink-0">
                                        En espera
                                      </span>
                                    )}
                                  </div>

                                  {matchHint && (
                                    <p className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-200 truncate">
                                      {matchHint}
                                    </p>
                                  )}

                                  <div className="flex items-center justify-between text-xs text-stone-400">
                                    <span>
                                      {isDelivery ? "Delivery" : "Para Llevar"} •{" "}
                                      {ord.items.reduce(
                                        (s, it) => s + (Number(it.quantity) || 1),
                                        0
                                      )}{" "}
                                      platos
                                    </span>
                                    <span className="font-mono font-bold text-amber-400">
                                      S/ {safeTotal.toFixed(2)}
                                    </span>
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2">
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                      ord.payment_status === "paid"
                                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                        : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                                    }`}
                                  >
                                    {ord.payment_status === "paid" ? "PAGADO" : "POR COBRAR"}
                                  </span>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelectExistingTakeaway(ord);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-stone-200 cursor-pointer"
                                    >
                                      <Eye size={11} />
                                      <span>Ver</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDirectAddItems("", ord);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[11px] font-bold text-amber-300 cursor-pointer"
                                    >
                                      <Plus size={11} />
                                      <span>Añadir</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {filteredTables.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                          Mesas ({filteredTables.length})
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
                          {filteredTables.map((table) => {
                            const active = tableOrderMap.get(table.number);
                            return (
                              <TableCard
                                key={table.id || table.number}
                                table={table}
                                activeOrder={active}
                                searchMatchHint={getOrderMatchHint(active, tableSearch)}
                                onSelectFreeTable={handleSelectFreeTable}
                                onViewOrder={handleViewTableOrder}
                                onAddItems={handleDirectAddItems}
                                onOpenReservation={(tbl) => setReservationModalTable(tbl)}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : activeViewTab === "__takeaway__" ? (
              <div className="space-y-4 pb-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                    Pedidos Para Llevar y Delivery ({filteredTakeaways.length})
                  </span>
                  <div className="hidden lg:flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuickOrderModalMode("llevar")}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingBag size={13} />
                      <span>Nuevo Para Llevar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickOrderModalMode("delivery")}
                      className="px-3 py-1.5 rounded-xl bg-[#13161f] hover:bg-[#1a1f2c] border border-white/10 text-stone-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bike size={13} />
                      <span>Nuevo Delivery</span>
                    </button>
                  </div>
                </div>

                {filteredTakeaways.length === 0 ? (
                  <div className="py-16 text-center rounded-2xl bg-[#13161f]/60 border border-white/[0.06] space-y-2">
                    <ShoppingBag size={30} className="mx-auto text-stone-600" />
                    <p className="text-sm font-bold text-stone-300">
                      {tableSearch
                        ? "No se encontraron pedidos para llevar con esa búsqueda"
                        : "No hay pedidos para llevar o delivery activos"}
                    </p>
                    <p className="text-xs text-stone-500">
                      Genera un nuevo pedido usando los botones de Para Llevar o Delivery.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {filteredTakeaways.map((ord) => {
                      const isServed = ord.status === "served";
                      const isCompleted = ord.status === "completed";
                      const isReady = isServed || isCompleted;
                      const isPreparing = ord.status === "preparing";
                      const isDelivery = ord.order_type === "delivery";
                      const safeTotal = getOrderSafeTotal(ord);
                      const shortCode = String(ord.id || "").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0000";

                      return (
                        <div
                          key={ord.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectExistingTakeaway(ord)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleSelectExistingTakeaway(ord);
                            }
                          }}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                            isReady
                              ? "bg-emerald-950/35 border-emerald-500/60 hover:border-emerald-400"
                              : isDelivery
                              ? "bg-[#13161f] border-sky-500/35 hover:border-sky-400"
                              : "bg-[#13161f] border-amber-500/35 hover:border-amber-400"
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-extrabold text-white truncate">
                                #{shortCode} • {ord.customer_name || (isDelivery ? "Cliente Delivery" : "Para Llevar")}
                              </span>
                              {isReady ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-stone-950 shrink-0">
                                  ¡LISTO!
                                </span>
                              ) : isPreparing ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/35 shrink-0">
                                  Preparando
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-800 text-stone-300 border border-white/10 shrink-0">
                                  En espera
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-xs text-stone-400">
                              <span>
                                {isDelivery ? "Delivery" : "Para Llevar"} •{" "}
                                {ord.items.reduce((s, it) => s + (Number(it.quantity) || 1), 0)} platos
                              </span>
                              <span className="font-mono font-bold text-amber-400">
                                S/ {safeTotal.toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                ord.payment_status === "paid"
                                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                  : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                              }`}
                            >
                              {ord.payment_status === "paid" ? "PAGADO" : "POR COBRAR"}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectExistingTakeaway(ord);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-stone-200 cursor-pointer"
                              >
                                <Eye size={11} />
                                <span>Ver</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDirectAddItems("", ord);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[11px] font-bold text-amber-300 cursor-pointer"
                              >
                                <Plus size={11} />
                                <span>Añadir</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : filteredTables.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-[#13161f]/60 border border-white/[0.06] space-y-3">
                <Utensils size={30} className="mx-auto text-stone-600" />
                <div>
                  <p className="text-sm font-bold text-stone-300">
                    No se encontraron mesas con los filtros actuales
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Prueba limpiando la búsqueda o cambiando el filtro de estado.
                  </p>
                </div>
                {(tableSearch || statusFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setTableSearch("");
                      setStatusFilter("all");
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold cursor-pointer"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3.5 pb-4">
                {filteredTables.map((table) => (
                  <TableCard
                    key={table.id || table.number}
                    table={table}
                    activeOrder={tableOrderMap.get(table.number)}
                    onSelectFreeTable={handleSelectFreeTable}
                    onViewOrder={handleViewTableOrder}
                    onAddItems={handleDirectAddItems}
                    onOpenReservation={(tbl) => setReservationModalTable(tbl)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* 6. Barra Inferior de Leyenda (Solo Desktop) */}
          <div className="hidden lg:flex items-center gap-6 px-5 py-2.5 border-t border-white/[0.06] bg-[#0e1017] text-[11px] text-stone-400 shrink-0">
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Verde: Mesa vacía y disponible</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>Ámbar: Comanda abierta en atención</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-400" />
              <span>Morado: Mesa reservada</span>
            </span>
          </div>

          {/* 7. Barra Sticky Inferior Móvil (Resumen + Acciones Rápidas en Grid 2 cols) */}
          <div className="lg:hidden shrink-0 border-t border-white/[0.08] bg-[#10121a]/95 backdrop-blur-md px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] space-y-2">
            <div className="grid grid-cols-3 pb-1.5 border-b border-white/[0.06] text-center text-[11px] font-bold">
              <button
                type="button"
                onClick={() => {
                  setActiveViewTab("all");
                  setStatusFilter((prev) => (prev === "occupied" ? "all" : "occupied"));
                }}
                className="text-amber-400 tabular-nums py-0.5 cursor-pointer"
              >
                Ocupadas: {globalOccupiedCount}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveViewTab("all");
                  setStatusFilter((prev) => (prev === "free" ? "all" : "free"));
                }}
                className="text-emerald-400 tabular-nums py-0.5 border-x border-white/[0.06] cursor-pointer"
              >
                Libres: {globalFreeCount}
              </button>
              <button
                type="button"
                onClick={() => setActiveViewTab("__takeaway__")}
                className={`tabular-nums py-0.5 cursor-pointer ${
                  activeViewTab === "__takeaway__" ? "text-amber-300 underline" : "text-stone-300"
                }`}
              >
                Activos: {activeTakeaways.length}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuickOrderModalMode("llevar")}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-stone-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap shadow-md shadow-amber-500/20 active:scale-[0.98] cursor-pointer"
              >
                <ShoppingBag size={14} className="stroke-[2.5] shrink-0" />
                <span>Para Llevar</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickOrderModalMode("delivery")}
                className="w-full py-2.5 px-3 bg-[#161923] hover:bg-[#1e2230] border border-white/10 text-stone-200 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] cursor-pointer"
              >
                <Bike size={14} className="shrink-0" />
                <span>Delivery</span>
              </button>
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: PANEL DE CONTROL DE PEDIDOS (SOLO DESKTOP) */}
        <TablesSidebarPanel
          occupiedCount={globalOccupiedCount}
          freeCount={globalFreeCount}
          occupancyPct={occupancyPct}
          activeTakeaways={activeTakeaways}
          onStartTakeaway={() => setQuickOrderModalMode("llevar")}
          onStartDelivery={() => setQuickOrderModalMode("delivery")}
          onSelectTakeaway={handleSelectExistingTakeaway}
        />
      </div>

      {/* ========================================================================= */}
      {/* --- MODAL: VISTA DE COMANDA Y CATÁLOGO DE PLATILLOS (VENTANA EMERGENTE) --- */}
      {/* --- Se abre como ventana modal flotante emergente con X para volver al mapa --- */}
      {/* ========================================================================= */}
      {viewMode === "order" && (
        <div
          className="absolute inset-0 z-30 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3 md:p-4 lg:p-5 animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseOrderModal();
          }}
        >
          {/* Ventana Emergente Modal */}
          <div
            className="w-full h-full max-w-[1600px] bg-stone-950 border border-stone-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* --- HEADER GENERAL DE LA VENTANA EMERGENTE (ABARCA TODO EL ANCHO SUPERIOR) --- */}
            <div className="px-4 sm:px-6 py-3.5 bg-stone-900 border-b border-stone-800 flex items-center justify-between gap-3 shrink-0">
              {/* Lado Izquierdo: Volver a Mesas + Badge de Mesa */}
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handleCloseOrderModal}
                  className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-semibold text-stone-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  <ArrowLeft size={15} />
                  <span className="hidden sm:inline">Volver a Mesas</span>
                  <span className="sm:hidden">Mesas</span>
                </button>

                <div className="flex items-center gap-2">
                  <div className="px-3 py-1.5 bg-amber-500 text-black rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md shadow-amber-500/20">
                    {orderType === "mesa" ? (
                      <>
                        <Utensils size={14} className="stroke-[2.5]" />
                        <span>MESA {selectedTable}</span>
                      </>
                    ) : orderType === "delivery" ? (
                      <>
                        <Bike size={14} className="stroke-[2.5]" />
                        <span>DELIVERY</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag size={14} className="stroke-[2.5]" />
                        <span>PARA LLEVAR</span>
                      </>
                    )}
                  </div>
                  {customerName && (
                    <span className="text-xs text-stone-400 font-medium truncate max-w-[120px] sm:max-w-[200px] hidden sm:inline">
                      ({customerName})
                    </span>
                  )}
                </div>
              </div>

              {/* Lado Derecho: Mesero + EQUIS (X) DESTACADA EN LA ESQUINA DERECHA SUPERIOR */}
              <div className="flex items-center gap-2 sm:gap-4">
                {/* Botón Agregar Cliente (Píldora unificada para evitar confusión con el botón de cerrar comanda) */}
                {customerName || customerPhone ? (
                  <div className="inline-flex items-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-bold overflow-hidden shadow-sm">
                    <button
                      type="button"
                      onClick={() => openClientModal("search")}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 hover:bg-emerald-500/20 transition-colors max-w-[110px] sm:max-w-[200px]"
                      title={customerPhone ? `Cliente: ${customerName} · ${customerPhone}` : `Cliente: ${customerName}`}
                    >
                      <UserRound size={13} className="shrink-0 text-emerald-400" />
                      <span className="truncate">{customerName || "Cliente"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearClient}
                      className="px-2 py-1.5 hover:bg-rose-500/20 text-emerald-400/80 hover:text-rose-400 border-l border-emerald-500/20 transition-colors flex items-center justify-center cursor-pointer"
                      title="Quitar cliente asignado a la comanda"
                      aria-label="Quitar cliente asignado"
                    >
                      <UserMinus size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openClientModal("search")}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-bold hover:bg-amber-500/20 transition-colors cursor-pointer"
                    title="Agregar o buscar cliente (WhatsApp/DNI)"
                  >
                    <UserRound size={14} />
                    <span className="hidden sm:inline">Agregar Cliente</span>
                  </button>
                )}

                <div className="text-xs text-stone-400 hidden sm:flex items-center gap-1.5 border-l border-stone-700/60 pl-3 sm:pl-4">
                  <span>Atiende:</span>
                  <span className="text-white font-bold">{user?.name || "Mesero"}</span>
                </div>

                {/* BOTÓN X DESTACADO EN LA ESQUINA DERECHA SUPERIOR PARA CERRAR COMANDA */}
                <button
                  type="button"
                  onClick={handleCloseOrderModal}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-stone-950 hover:bg-rose-500/20 hover:border-rose-500/40 hover:text-rose-400 border border-stone-700/80 text-stone-300 flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-105 active:scale-95 group shrink-0"
                  title="Cerrar comanda y volver a las mesas (Escape)"
                  aria-label="Cerrar ventana de comanda"
                >
                  <X size={18} strokeWidth={2.5} className="group-hover:rotate-90 transition-transform duration-200" />
                </button>
              </div>
            </div>

            {/* --- CUERPO DEL MODAL (CATÁLOGO A LA IZQUIERDA + COMANDA A LA DERECHA) --- */}
            <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 overflow-hidden">
              {/* LEFT & CENTER: Catálogo de Platillos */}
              <div className="flex-1 flex flex-col min-w-0 border-r border-stone-800/80 overflow-y-auto">
                {/* Search Bar & Categories */}
                <div className="p-3.5 sm:p-4 bg-stone-900/60 border-b border-stone-800/80 sticky top-0 z-10 backdrop-blur-md space-y-3">
                  {/* Search bar */}
                  <div className="relative w-full">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          (e.target as HTMLElement).blur();
                        }
                      }}
                      enterKeyHint="search"
                      placeholder="Buscar platillo o bebida..."
                      className="w-full pl-10 pr-4 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50 transition-colors shadow-inner"
                    />
                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* Categories Pills */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs">
                    {dynamicCategories.map((cat) => {
                      const active = selectedCategory === cat.slug;
                      return (
                        <button
                          key={cat.slug}
                          onClick={() => setSelectedCategory(cat.slug)}
                          className={`px-3 py-1.5 rounded-xl font-semibold transition-all shrink-0 border cursor-pointer ${
                            active
                              ? "bg-amber-500 text-black border-amber-500 shadow-md shadow-amber-500/10"
                              : "bg-stone-950/80 text-stone-400 border-stone-800 hover:border-stone-700 hover:text-white"
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

            {/* Product Cards Grid */}
            <div className="p-4 flex-1">
              {!isCashOpen && (
                <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-3 text-rose-300">
                  <div className="flex items-center gap-2.5">
                    <Lock size={18} className="shrink-0 text-rose-400" />
                    <div>
                      <p className="text-xs font-bold text-white">Caja Cerrada - Pedidos Bloqueados</p>
                      <p className="text-[11px] text-rose-300/80">Debes aperturar un turno de caja para poder agregar platos a la comanda.</p>
                    </div>
                  </div>
                  <Link
                    href="/admin/caja"
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer"
                  >
                    Ir a Caja
                  </Link>
                </div>
              )}

              {filteredProducts.length === 0 ? (
                <div className="py-24 text-center">
                  <Utensils size={36} className="mx-auto text-stone-600 mb-2" />
                  <p className="text-stone-400 font-semibold text-sm">No se encontraron productos</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                  {filteredProducts.map((p) => {
                    const isJustAdded = recentlyAddedId === p.id;
                    const inCartItem = cart.find((c) => c.product.id === p.id);

                    return (
                      <div
                        key={p.id}
                        onClick={() => handleAddToCart(p)}
                        className={`relative bg-stone-900/90 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-200 group shadow-sm ${
                          !isCashOpen
                            ? "opacity-60 cursor-not-allowed border-stone-800"
                            : isJustAdded
                            ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-500/5 cursor-pointer active:scale-[0.98]"
                            : inCartItem
                            ? "border-amber-500/50 bg-stone-900 cursor-pointer active:scale-[0.98]"
                            : "border-stone-800/90 hover:border-stone-700 hover:bg-stone-900 cursor-pointer active:scale-[0.98]"
                        }`}
                      >
                        <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-stone-950 mb-2.5">
                          <Image
                            src={p.image || "/logo_que_bravazo.png"}
                            alt={p.title}
                            fill
                            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                            unoptimized={!shouldOptimizeImage(p.image)}
                          />

                          {inCartItem && (
                            <div className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-amber-500 text-black font-extrabold text-xs flex items-center justify-center shadow-md">
                              {inCartItem.quantity}
                            </div>
                          )}

                          {isJustAdded && (
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center animate-in zoom-in-95 duration-200">
                              <div className="w-9 h-9 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-lg shadow-emerald-500/30">
                                <Check size={20} strokeWidth={3} />
                              </div>
                              <span className="text-[11px] font-extrabold text-emerald-400 mt-1 drop-shadow">
                                ¡Agregado!
                              </span>
                            </div>
                          )}
                        </div>

                        <div>
                          <h3 className="font-bold text-white text-xs leading-snug line-clamp-2 group-hover:text-amber-400 transition-colors">
                            {p.title}
                          </h3>
                          <div className="mt-1.5 flex items-baseline justify-between">
                            <span className="text-sm font-extrabold text-amber-400 font-mono">
                              S/{Number(p.price).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Panel Comanda de la Mesa (Resumen + Aceptar o Pagar) */}
          <div
            className={`w-full lg:w-[460px] xl:w-[500px] 2xl:w-[540px] flex-shrink-0 bg-stone-900 flex flex-col h-full min-h-0 border-t lg:border-t-0 lg:border-l border-stone-800 ${
              mobileCartOpen ? "fixed inset-0 z-50 bg-stone-900 flex flex-col h-[100dvh] max-h-[100dvh]" : "hidden lg:flex"
            }`}
          >
            {/* Header del Resumen */}
            <div className="px-4 py-3 border-b border-stone-800/80 flex items-center justify-between bg-stone-900/95 sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                  <FileText size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight">
                    {orderType === "mesa"
                      ? `Comanda Mesa ${selectedTable}`
                      : orderType === "delivery"
                      ? "Comanda Delivery"
                      : "Comanda Para Llevar"}
                  </h3>
                  <span className="text-[10px] text-stone-400 block">
                    {totalUnits} plato{totalUnits !== 1 ? "s" : ""} en total
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await komiConfirm({
                        title: "¿Vaciar platos agregados?",
                        message: "¿Seguro que deseas vaciar todos los platos nuevos agregados a la comanda?",
                        type: "danger",
                        confirmText: "Sí, vaciar",
                        cancelText: "Cancelar",
                      });
                      if (ok) setCart([]);
                    }}
                    className="p-1.5 text-stone-500 hover:text-rose-400 rounded-lg hover:bg-stone-800 transition-colors cursor-pointer"
                    title="Vaciar nuevos"
                  >
                    <Trash2 size={16} />
                  </button>
                )}

                {mobileCartOpen && (
                  <button
                    type="button"
                    onClick={() => setMobileCartOpen(false)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer border border-stone-700/60 shadow-sm"
                    title="Volver al menú de platos"
                  >
                    <X size={16} />
                    <span>Volver</span>
                  </button>
                )}
              </div>
            </div>

            {/* Listado de Platos */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {/* Sección 1: Platos ya pedidos previamente en esta mesa */}
              {existingOrder && existingOrder.items.length > 0 && (
                <div className="space-y-1.5 pb-2 border-b border-stone-800">
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                    En Cocina (Ya pedidos)
                  </span>
                  {existingOrder.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-stone-950/40 border border-stone-800/60 flex items-center justify-between opacity-80"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-xs text-white font-medium block truncate">
                          {it.quantity}x {it.title}
                        </span>
                        {it.notes && (
                          <span className="text-[10px] text-stone-400 italic">Nota: {it.notes}</span>
                        )}
                      </div>
                      <span className="text-xs font-mono font-bold text-stone-300">
                        S/{(it.price * it.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Sección 2: Nuevos platos agregados en este momento */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                  {existingOrder ? "Nuevos para Enviar" : "Platos de la Comanda"}
                </span>

                {cart.length === 0 ? (
                  <div className="py-8 text-center text-stone-500">
                    <Utensils size={28} className="mx-auto mb-1 stroke-1 text-stone-700" />
                    <p className="text-xs font-semibold text-stone-400">
                      {existingOrder ? "Agrega más platos de la carta" : "Aún no has agregado platos"}
                    </p>
                    <p className="text-[10px] text-stone-600 mt-0.5">
                      Haz clic en los platillos de la carta para añadirlos
                    </p>
                  </div>
                ) : (
                  cart.map((item) => {
                    const itemSubtotal = item.product.price * item.quantity;
                    const isJustAdded = recentlyAddedId === item.product.id;
                    return (
                      <div
                        id={`comanda-item-${item.product.id}`}
                        key={item.product.id}
                        className={`px-3 py-2 rounded-xl border transition-all duration-200 flex items-center justify-between gap-2.5 ${
                          isJustAdded
                            ? "bg-amber-500/15 border-amber-500/80 shadow-md shadow-amber-500/15 ring-1 ring-amber-400/40"
                            : "bg-stone-950/80 border-stone-800/90 hover:border-stone-700"
                        }`}
                      >
                        {/* Columna Izquierda: Título y Precio unitario */}
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-white truncate leading-tight">
                            {item.product.title}
                          </h4>
                          <span className="text-[10px] text-stone-400 font-mono block mt-0.5">
                            S/{Number(item.product.price).toFixed(2)} c/u
                          </span>
                        </div>

                        {/* Columna Derecha: Stepper compacto, Subtotal y Botón X en una sola fila */}
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Stepper compacto */}
                          <div className="flex items-center border border-stone-800 rounded-lg bg-stone-900 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item.product.id, -1)}
                              className="px-1.5 py-1 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                              title="Disminuir"
                            >
                              <Minus size={10} />
                            </button>
                            <span className="px-1.5 font-mono text-[11px] font-bold text-white min-w-[18px] text-center">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item.product.id, 1)}
                              className="px-1.5 py-1 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                              title="Aumentar"
                            >
                              <Plus size={10} />
                            </button>
                          </div>

                          {/* Subtotal */}
                          <span className="text-xs font-bold font-mono text-white min-w-[50px] text-right">
                            S/{itemSubtotal.toFixed(2)}
                          </span>

                          {/* Botón eliminar */}
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.product.id)}
                            className="text-stone-500 hover:text-rose-400 p-1 rounded-md hover:bg-stone-900 transition-colors cursor-pointer"
                            title="Eliminar plato"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Observaciones de Cocina */}
            <div className="p-3 bg-stone-950/50 border-t border-stone-800/80 space-y-2">
              <button
                type="button"
                onClick={() => setShowNotesInput(!showNotesInput)}
                className="w-full text-left text-[11px] text-stone-400 hover:text-stone-200 flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <Gift size={12} className="text-amber-400" />
                  <span>{orderNotes ? "Nota de comanda lista" : "+ Nota general para cocina"}</span>
                </span>
                <span className="text-stone-500 text-[10px]">{showNotesInput ? "Ocultar" : "Editar"}</span>
              </button>

              {showNotesInput && (
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ej: Sin sal, cremas aparte, servir todo junto..."
                  className="w-full px-3 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50"
                />
              )}
            </div>

            {/* Totales y Botones de Acción (Requerimiento exacto del usuario): */}
            {/* "Y QUE SE GUARDE Y QUE SALGA SI ACEPTAR (QUE SE GUARDE LO QUE PIDEN) O PAGAR Y QUE PAGE AHORA" */}
            <div className="p-4 bg-stone-950 border-t border-stone-800 space-y-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {/* Desglose de Total */}
              <div className="space-y-1">
                {existingOrder && (
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <span>Acumulado anterior:</span>
                    <span className="font-mono">S/{existingOrderSubtotal.toFixed(2)}</span>
                  </div>
                )}
                {cart.length > 0 && (
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <span>Nuevos platos:</span>
                    <span className="font-mono">S/{newCartSubtotal.toFixed(2)}</span>
                  </div>
                )}
                {orderType === "llevar" && (
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <span>Empaque para llevar:</span>
                    <span className="font-mono">S/2.00</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-base font-extrabold text-white pt-1 border-t border-stone-800">
                  <span>
                    {orderType === "mesa"
                      ? "Total Mesa:"
                      : orderType === "delivery"
                      ? "Total Delivery:"
                      : "Total Para Llevar:"}
                  </span>
                  <span className="text-lg text-amber-400 font-mono">
                    S/{totalCalculated.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Botón 1: ACEPTAR (Guardar lo que piden y enviar a cocina) */}
              <button
                type="button"
                onClick={handleSaveAndSendKitchen}
                disabled={submittingOrder || (cart.length === 0 && !existingOrder)}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-500/10 active:scale-[0.99] cursor-pointer"
              >
                <CookingPot size={16} />
                <span>
                  {existingOrder
                    ? "Aceptar y Enviar Nuevos a Cocina"
                    : "Aceptar (Guardar Comanda y Enviar a Cocina)"}
                </span>
              </button>

              {/* Botón 2: PAGAR / COBRAR CUENTA */}
              <button
                type="button"
                onClick={handleOpenPayment}
                disabled={!isCashOpen || totalCalculated === 0}
                className={`w-full py-3 rounded-2xl text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer ${
                  !isCashOpen
                    ? "bg-stone-800 text-stone-500 border border-stone-700/60 cursor-not-allowed opacity-60 font-semibold"
                    : "bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold shadow-lg shadow-emerald-600/20"
                }`}
              >
                <Receipt size={16} />
                <span>
                  {!isCashOpen ? "Caja Cerrada (Abrir Turno)" : `Cobrar Cuenta S/${totalCalculated.toFixed(2)}`}
                </span>
              </button>

              {mobileCartOpen && (
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  className="w-full py-2.5 rounded-2xl bg-stone-850 hover:bg-stone-800 text-stone-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-stone-800"
                >
                  <ArrowLeft size={14} />
                  <span>Seguir Agregando Platos</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile floating bar to view comanda */}
          {!mobileCartOpen && (
            <div className="lg:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-40">
              <button
                type="button"
                onClick={() => setMobileCartOpen(true)}
                className="w-full py-3.5 px-4 bg-amber-500 hover:bg-amber-400 text-black font-extrabold rounded-2xl flex items-center justify-between shadow-2xl shadow-black/80 active:scale-95 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-black text-amber-400 text-xs flex items-center justify-center font-extrabold">
                    {totalUnits}
                  </span>
                  <span className="text-xs">
                    Ver Comanda{" "}
                    {orderType === "mesa"
                      ? `Mesa ${selectedTable}`
                      : orderType === "delivery"
                      ? "Delivery"
                      : "Llevar"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-black">S/{totalCalculated.toFixed(2)}</span>
                  <ChevronRight size={18} />
                </div>
              </button>
            </div>
          )}
          </div>
        </div>
      </div>
    )}

      {/* ========================================================================= */}
      {/* --- MODAL: OPCIONES DE MESA OCUPADA (EDITAR O COBRAR) --- */}
      {/* ========================================================================= */}
      {isOccupiedModalOpen && occupiedModalOrder && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-stone-800/80 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20 shrink-0">
                  {occupiedModalTable ? <Utensils size={22} /> : <ShoppingBag size={22} />}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-white">
                      {occupiedModalTable
                        ? `Mesa ${occupiedModalTable}`
                        : (occupiedModalOrder.customer_name || (occupiedModalOrder.order_type === "delivery" ? "Pedido Delivery Web" : "Pedido Para Llevar"))}
                    </h3>
                    {occupiedModalOrder.payment_status === "paid" ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-black flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        PAGADO
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        POR COBRAR
                      </span>
                    )}

                    {occupiedModalOrder.status === "served" || occupiedModalOrder.status === "completed" ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-extrabold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Listo para Entregar
                      </span>
                    ) : occupiedModalOrder.status === "preparing" ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-extrabold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        En Preparacion en Cocina
                      </span>
                    ) : occupiedModalOrder.order_type === "delivery" ? (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-[10px] font-extrabold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                        Delivery Web
                      </span>
                    ) : occupiedModalOrder.table_number === "Retiro Web" ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-extrabold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        Recojo en Tienda
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-extrabold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        {occupiedModalTable ? "Ocupada" : "En Espera de Cocina"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-400 mt-0.5">
                    {occupiedModalOrder.notes ? (
                      <span className="text-stone-300 block mb-0.5 font-medium">{occupiedModalOrder.notes}</span>
                    ) : null}
                    Atiende: <span className="text-stone-300 font-semibold">{occupiedModalOrder.waiter_name || "Sistema Web"}</span> • Creado hace {timeSince(occupiedModalOrder.created_at)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOccupiedModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-stone-800/80 hover:bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            {/* Resumen de Platos en Mesa */}
            <div className="bg-stone-950/70 border border-stone-800/80 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-stone-400 uppercase tracking-wider">
                <span>Platos en Comanda ({occupiedModalOrder.items.reduce((s, i) => s + i.quantity, 0)})</span>
                {occupiedModalOrder.status === "served" || occupiedModalOrder.status === "completed" ? (
                  <span className="text-[11px] font-extrabold text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Listos en Cocina / Por Cobrar
                  </span>
                ) : occupiedModalOrder.status === "preparing" ? (
                  <span className="text-[11px] font-extrabold text-amber-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    En Preparacion en Cocina
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-stone-400">En Cola de Cocina</span>
                )}
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1 no-scrollbar">
                {occupiedModalOrder.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-stone-800/40 last:border-0">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-5 h-5 rounded-md bg-stone-800 text-amber-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                        {it.quantity}
                      </span>
                      <span className="text-white truncate font-medium">{it.title}</span>
                      {it.notes && <span className="text-[10px] text-stone-400 italic">({it.notes})</span>}
                      {((it as any).ready || occupiedModalOrder.status === "served" || occupiedModalOrder.status === "completed") && (
                        <span className="text-[9px] text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/30 shrink-0">
                          Listo
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold text-stone-300 ml-2">
                      S/{(it.price * it.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-stone-800/80 flex items-center justify-between">
                <div>
                  <span className="text-xs text-stone-400 font-semibold block uppercase">Total Acumulado</span>
                  <span className="text-[10px] text-stone-500">Monto actual de la cuenta</span>
                </div>
                <span className="text-2xl font-black text-amber-400 font-mono">
                  S/{getOrderSafeTotal(occupiedModalOrder).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Botones de Acción */}
            <div className="space-y-2.5 pt-1">
              {/* Fila: Editar Comanda y Cancelar Comanda */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {/* Opción 1: Editar comanda */}
                <button
                  type="button"
                  onClick={() => {
                    setIsOccupiedModalOpen(false);
                    if (occupiedModalTable) {
                      setSelectedTable(occupiedModalTable);
                      setOrderType("mesa");
                    } else {
                      setSelectedTable("");
                      setOrderType(occupiedModalOrder.order_type === "delivery" ? "delivery" : "llevar");
                    }
                    setExistingOrder(occupiedModalOrder);
                    setCustomerName(occupiedModalOrder.customer_name || "");
                    setCustomerPhone(occupiedModalOrder.customer_phone || "");
                    setCustomerDoc(occupiedModalOrder.customer_doc || "");
                    setCustomerDocType((occupiedModalOrder as any).customer_doc_type || "");
                    setCustomerId((occupiedModalOrder as any).customer_id || "");
                    setCart([]);
                    setOrderNotes("");
                    setViewMode("order");
                  }}
                  className="w-full py-3.5 px-3 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-black font-black text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <CookingPot size={18} />
                  <span>Editar Comanda</span>
                </button>

                {/* Opción Cancelar comanda */}
                <button
                  type="button"
                  onClick={handleCancelActiveOrder}
                  disabled={isCancellingOrder}
                  className="w-full py-3.5 px-3 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 hover:border-rose-500/50 text-rose-400 hover:text-rose-300 font-black text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                >
                  {isCancellingOrder ? <Loader2 size={18} className="animate-spin" /> : <XCircle size={18} />}
                  <span>{occupiedModalTable ? "Cancelar Comanda" : "Cancelar Pedido"}</span>
                </button>
              </div>

              {/* Opción 2: Si ya está pagado, mostrar botón de Entregar Pedido; si no, Cobrar Cuenta */}
              {occupiedModalOrder.payment_status === "paid" ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleDeliverOrder(occupiedModalOrder.id)}
                    disabled={isDeliveringOrder}
                    className="w-full py-3.5 px-4 font-black text-sm rounded-2xl flex items-center justify-center gap-2.5 shadow-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/25 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isDeliveringOrder ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                    <span>{occupiedModalTable ? "Liberar Mesa y Finalizar" : "Entregar Pedido al Cliente"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsOccupiedModalOpen(false);
                      setLastCompletedOrder({
                        id: occupiedModalOrder.id,
                        table_number: occupiedModalOrder.table_number,
                        order_type: occupiedModalOrder.order_type,
                        customer_name: occupiedModalOrder.customer_name || "Cliente sin registrar",
                        customer_phone: occupiedModalOrder.customer_phone || "",
                        customer_doc: occupiedModalOrder.customer_doc || "",
                        total: occupiedModalOrder.total,
                        payment_method: occupiedModalOrder.payment_method || "Efectivo",
                        doc_type: occupiedModalOrder.doc_type || "ticket",
                        created_at: occupiedModalOrder.created_at,
                        items: occupiedModalOrder.items,
                      });
                      setIsReceiptModalOpen(true);
                    }}
                    className="w-full py-2.5 px-3 bg-stone-800 hover:bg-stone-700/80 text-stone-300 hover:text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Receipt size={15} />
                    <span>Ver Comprobante / Ticket</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!isCashOpen) {
                      showToast("error", "No se puede cobrar la cuenta porque la caja está cerrada. Por favor abre turno en Caja.");
                      return;
                    }
                    setIsOccupiedModalOpen(false);
                    if (occupiedModalTable) {
                      setSelectedTable(occupiedModalTable);
                      setOrderType("mesa");
                    } else {
                      setSelectedTable("");
                      setOrderType(occupiedModalOrder.order_type === "delivery" ? "delivery" : "llevar");
                    }
                    setExistingOrder(occupiedModalOrder);
                    setCustomerName(occupiedModalOrder.customer_name || "");
                    setCustomerPhone(occupiedModalOrder.customer_phone || "");
                    setCustomerDoc(occupiedModalOrder.customer_doc || "");
                    setCustomerDocType((occupiedModalOrder as any).customer_doc_type || "");
                    setCustomerId((occupiedModalOrder as any).customer_id || "");
                    setCart([]);
                    setCashReceived("");
                    setPaymentMethod(
                      occupiedModalOrder.payment_method?.toLowerCase().includes("yape")
                        ? "Yape"
                        : occupiedModalOrder.payment_method?.toLowerCase().includes("plin")
                        ? "Plin"
                        : "Efectivo"
                    );
                    setIsPaymentModalOpen(true);
                  }}
                  className={`w-full py-3.5 px-4 font-black text-sm rounded-2xl flex items-center justify-center gap-2.5 shadow-xl active:scale-[0.98] transition-all cursor-pointer ${
                    !isCashOpen
                      ? "bg-stone-800 text-stone-500 border border-stone-700/60 cursor-not-allowed opacity-60"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/25"
                  }`}
                >
                  <Receipt size={18} />
                  <span>
                    {!isCashOpen
                      ? "Caja Cerrada (No se puede cobrar)"
                      : `Cobrar Cuenta (S/${getOrderSafeTotal(occupiedModalOrder).toFixed(2)})`}
                  </span>
                </button>
              )}

              {/* Opción 3: Descartar / Cerrar */}
              <button
                type="button"
                onClick={() => setIsOccupiedModalOpen(false)}
                className="w-full py-2.5 text-xs text-stone-400 hover:text-white font-semibold rounded-xl text-center hover:bg-stone-800/50 transition-colors cursor-pointer"
              >
                Descartar y volver a selección de mesas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* --- MODAL: AGREGAR / BUSCAR CLIENTE --- */}
      {/* ========================================================================= */}
      {clientModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md shadow-2xl flex flex-col max-h-[88vh] sm:max-h-[80vh]">
            <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <UserRound size={18} className="text-amber-400" />
                <h3 className="text-sm font-bold text-white">Cliente</h3>
              </div>
              <button
                type="button"
                onClick={() => setClientModalOpen(false)}
                className="text-stone-400 hover:text-white p-1"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1.5 px-5 pt-3">
              <button
                type="button"
                onClick={() => { setClientMode("search"); setClientError(null); }}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors ${
                  clientMode === "search" ? "bg-amber-500 text-black" : "bg-stone-800 text-stone-300 hover:bg-stone-700"
                }`}
              >
                Buscar existente
              </button>
              <button
                type="button"
                onClick={() => { setClientMode("create"); setClientError(null); }}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors ${
                  clientMode === "create" ? "bg-amber-500 text-black" : "bg-stone-800 text-stone-300 hover:bg-stone-700"
                }`}
              >
                Nuevo cliente
              </button>
            </div>

            {clientMode === "search" ? (
              <div className="flex flex-col min-h-0 flex-1">
                <div className="p-5 pb-3">
                  <div className="relative">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Buscar por nombre, WhatsApp o DNI..."
                      autoFocus
                      className="w-full pl-10 pr-4 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-2">
                  {clientLoading ? (
                    <div className="py-8 flex justify-center">
                      <Loader2 size={20} className="animate-spin text-amber-400" />
                    </div>
                  ) : clientResults.length === 0 ? (
                    <div className="py-8 text-center space-y-3">
                      <p className="text-xs text-stone-400">No se encontraron clientes.</p>
                      <button
                        type="button"
                        onClick={() => {
                          const raw = clientSearch.trim();
                          const digits = raw.replace(/\D/g, "");
                          const isPureDigits = raw.length > 0 && digits.length === raw.length;
                          setClientForm({
                            name: isPureDigits ? "" : raw,
                            phone: isPureDigits && digits.length !== 8 && digits.length !== 11 ? digits : "",
                            doc_type: isPureDigits && digits.length === 11 ? "ruc" : "dni",
                            doc_number: isPureDigits && (digits.length === 8 || digits.length === 11) ? digits : "",
                          });
                          setClientError(null);
                          setClientMode("create");
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold cursor-pointer"
                      >
                        <Plus size={14} />{" "}
                        {clientSearch.trim()
                          ? `Crear cliente "${clientSearch.trim()}"`
                          : "Registrar nuevo cliente"}
                      </button>
                    </div>
                  ) : (
                    clientResults.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applyClient(c)}
                        className="w-full text-left p-3 rounded-xl bg-stone-950/60 border border-stone-800 hover:border-amber-500/50 hover:bg-stone-800/60 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white truncate">{c.name}</span>
                          {c.doc_number && (
                            <span className="text-[10px] text-stone-400 shrink-0">
                              {(c.doc_type || "doc").toUpperCase()} {c.doc_number}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400 mt-0.5">
                          {c.phone ? `WhatsApp: ${c.phone}` : "Sin WhatsApp"}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="p-5 space-y-3.5 overflow-y-auto">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                    Nombre *
                  </label>
                  <input
                    type="text"
                    value={clientForm.name}
                    onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                    placeholder="Nombre del cliente"
                    autoFocus
                    className="w-full px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    value={clientForm.phone}
                    onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                    placeholder="Ej: 999888777"
                    className="w-full px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                      Tipo
                    </label>
                    <select
                      value={clientForm.doc_type}
                      onChange={(e) => setClientForm({ ...clientForm, doc_type: e.target.value })}
                      className="w-full px-2 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500/50"
                    >
                      <option value="dni">DNI</option>
                      <option value="ruc">RUC</option>
                      <option value="">Otro</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                      Documento
                    </label>
                    <input
                      type="text"
                      value={clientForm.doc_number}
                      onChange={(e) => setClientForm({ ...clientForm, doc_number: e.target.value })}
                      placeholder="Opcional"
                      className="w-full px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50"
                    />
                  </div>
                </div>
                {clientError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300 text-xs">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{clientError}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleCreateCustomer}
                  disabled={clientSaving}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-sm font-bold disabled:opacity-60"
                >
                  {clientSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  <span>Registrar y asignar</span>
                </button>
              </div>
            )}

            {clientError && clientMode === "search" && (
              <div className="px-5 pb-4">
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200 text-xs">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{clientError}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* --- MODALES RÁPIDOS: NUEVA MESA, RESERVA Y PARA LLEVAR / DELIVERY --- */}
      {/* ========================================================================= */}
      <QuickNewTableModal
        isOpen={isNewTableModalOpen}
        onClose={() => setIsNewTableModalOpen(false)}
        existingZones={availableTableZones}
        suggestedNumber={suggestedNextTableNumber}
        defaultCapacity={allTablesConfigRef.current.default_capacity || 4}
        saving={savingNewTable}
        onSubmit={handleCreateNewTable}
      />

      <TableReservationModal
        table={reservationModalTable}
        saving={savingReservation}
        onClose={() => setReservationModalTable(null)}
        onSave={handleSaveReservation}
        onCancelReservation={(tbl) => handleSaveReservation(tbl, null)}
        onSeatAndOpenOrder={handleSeatReservation}
      />

      <QuickOrderTypeModal
        mode={quickOrderModalMode}
        onClose={() => setQuickOrderModalMode(null)}
        onConfirm={handleConfirmQuickOrder}
      />

      {/* ========================================================================= */}
      {/* --- MODAL: PAGAR / COBRAR CUENTA --- */}
      {/* ========================================================================= */}
      <ProcessPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        total={totalCalculated}
        subtotal={newCartSubtotal}
        orderTitle={
          orderType === "mesa"
            ? `Mesa ${selectedTable}`
            : orderType === "delivery"
            ? "Pedido Delivery Web"
            : "Pedido Para Llevar"
        }
        customerName={customerName}
        hasBillingPermission={hasBillingPermission}
        initialDocType={paymentDocType}
        initialPaymentMethod={paymentMethod}
        isSubmitting={submittingPayment}
        onConfirm={(data) => handleConfirmPayment(data as any)}
      />

      {/* ========================================================================= */}
      {/* --- MODAL: COMPROBANTE / TICKET EMITIDO --- */}
      {/* ========================================================================= */}
      {isReceiptModalOpen && lastCompletedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[95vh] overflow-hidden my-auto">
            {/* Cabecera del Modal */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-stone-800 bg-stone-950/70 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Check size={20} strokeWidth={3} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold text-white truncate">
                    ¡Pago Confirmado y Comprobante Emitido!
                  </h3>
                  <p className="text-[11px] sm:text-xs text-amber-400 font-semibold truncate">
                    {user?.restaurantName || "Mi Restaurante"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsPrinterModalOpen(true)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                    printerStatus.activeType !== "none"
                      ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25"
                      : "bg-stone-800 border-stone-700 text-stone-300 hover:bg-stone-700"
                  }`}
                  title="Configurar o vincular tiquetera"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      printerStatus.activeType !== "none" ? "bg-emerald-400 animate-pulse" : "bg-stone-500"
                    }`}
                  />
                  <Printer size={13} />
                  <span className="hidden sm:inline">
                    {printerStatus.activeType === "bluetooth"
                      ? `BT: ${printerStatus.deviceName}`
                      : printerStatus.activeType === "usb"
                      ? "USB Vinculada"
                      : "Sin tiquetera"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsReceiptModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  title="Cerrar modal"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Contenido: 2 Columnas en PC (md:grid-cols-12), 1 Columna en Móvil */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 min-h-0">
              {/* Columna Izquierda: Vista previa del Ticket Térmico Blanco 80mm */}
              <div className="md:col-span-6 lg:col-span-5 flex flex-col items-center bg-stone-950/60 p-3 sm:p-4 rounded-2xl border border-stone-800/80 overflow-y-auto max-h-[55vh] md:max-h-[66vh]">
                <div className="w-full flex items-center justify-between gap-2 mb-2">
                  <p className="text-[11px] font-semibold text-stone-400 flex items-center gap-1.5">
                    <FileText size={13} className="text-amber-400" />
                    <span>Vista previa (80mm)</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsExpandedPreviewOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-[11px] font-bold transition-colors cursor-pointer"
                    title="Ver comprobante en tamaño real"
                  >
                    <Maximize2 size={12} />
                    <span>Agrandar</span>
                  </button>
                </div>
                <RealisticThermalTicket
                  customStoreSettings={customTicketStoreSettings}
                  data={{
                    orderId: lastCompletedOrder.id,
                    restaurantName: user?.restaurantName || "Mi Restaurante",
                    tableNumber: lastCompletedOrder.table_number,
                    orderType: lastCompletedOrder.order_type,
                    customerName: lastCompletedOrder.customer_name,
                    customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
                    customerDoc: lastCompletedOrder.customer_doc,
                    docType: lastCompletedOrder.doc_type,
                    paymentMethod: lastCompletedOrder.payment_method,
                    createdAt: lastCompletedOrder.created_at,
                    items: lastCompletedOrder.items,
                    total: getOrderSafeTotal(lastCompletedOrder),
                    cashReceived: lastCompletedOrder.cash_received,
                    vuelto: lastCompletedOrder.vuelto,
                  }}
                />
              </div>

              {/* Columna Derecha: Configuración de Destino WhatsApp y Tiquetera */}
              <div className="md:col-span-6 lg:col-span-7 flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  {/* SECCIÓN WHATSAPP (Plegable para ahorrar altura) */}
                  <div className="bg-stone-950/80 rounded-2xl border border-emerald-500/30 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setIsWhatsAppSectionOpen((prev) => !prev)}
                      className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-stone-900/60 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 min-w-0">
                        <Image src="/Wspicono.png" alt="WhatsApp" width={15} height={15} className="w-[15px] h-[15px] object-contain shrink-0" />
                        <span>Enviar por WhatsApp</span>
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {receiptWhatsAppPhone && (
                          <span className="text-[11px] font-mono text-stone-300 bg-stone-900 border border-stone-800 px-2 py-0.5 rounded-md">
                            {receiptWhatsAppPhone}
                          </span>
                        )}
                        <ChevronDown
                          size={15}
                          className={`text-emerald-400 transition-transform duration-200 ${isWhatsAppSectionOpen ? "rotate-180" : ""}`}
                        />
                      </div>
                    </button>

                    {isWhatsAppSectionOpen && (
                      <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-emerald-500/15">
                        {savedClientsList.length > 0 && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => setShowWhatsAppSelector(!showWhatsAppSelector)}
                              className="text-[11px] text-stone-400 hover:text-white underline cursor-pointer"
                            >
                              {showWhatsAppSelector ? "Ocultar clientes" : `Elegir cliente (${savedClientsList.length})`}
                            </button>
                          </div>
                        )}

                    {/* Botón rápido si el cliente actual ya tiene número registrado */}
                    {(() => {
                      const currentName = (lastCompletedOrder.customer_name || "").toLowerCase().trim();
                      const matched = savedClientsList.find(
                        (c) => c.name.toLowerCase().trim() === currentName && c.phone
                      );
                      if (!matched || !matched.phone) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => setReceiptWhatsAppPhone(matched.phone || "")}
                          className="w-full p-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer group"
                        >
                          <span className="truncate flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            Usar número de <strong className="text-white">{matched.name}</strong>:
                          </span>
                          <span className="font-mono font-bold text-white shrink-0 ml-1 group-hover:underline">
                            {matched.phone} ✓
                          </span>
                        </button>
                      );
                    })()}

                    {/* Lista desplegable para elegir otros clientes guardados con WhatsApp */}
                    {showWhatsAppSelector && savedClientsList.length > 0 && (
                      <div className="space-y-1 max-h-36 overflow-y-auto p-1.5 bg-stone-900 rounded-xl border border-stone-800 text-xs">
                        <span className="text-[10px] text-stone-500 block px-1.5 pt-0.5 uppercase font-bold">
                          Clientes guardados:
                        </span>
                        {savedClientsList.map((c, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setReceiptWhatsAppPhone(c.phone || "");
                              setShowWhatsAppSelector(false);
                            }}
                            className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-stone-800 text-stone-300 flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <span className="truncate max-w-[190px] font-medium">{c.name}</span>
                            <span className="font-mono text-emerald-400 text-[11px] font-bold">{c.phone}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Input de teléfono editable */}
                    <div>
                      <label className="block text-[11px] text-stone-400 mb-1 font-medium">
                        Número de teléfono (con código o 9 dígitos):
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 text-xs font-bold font-mono">
                          +51
                        </span>
                        <input
                          type="tel"
                          value={receiptWhatsAppPhone}
                          onChange={(e) => setReceiptWhatsAppPhone(e.target.value)}
                          placeholder="Ej: 999 888 777"
                          className="w-full pl-12 pr-3 py-2.5 bg-stone-900 border border-stone-800 focus:border-emerald-500/60 rounded-xl text-xs text-white font-mono placeholder:text-stone-600 outline-none"
                        />
                      </div>
                    </div>

                    <p className="text-[10.5px] text-stone-400 leading-snug">
                      Al presionar el botón verde <strong>WhatsApp</strong>, se abrirá el chat directamente con este destinatario con el comprobante detallado listo para enviar.
                    </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-stone-500 hidden sm:block">
                  Presiona <strong>Imprimir</strong> para enviar a la tiquetera o <strong>Compartir PDF / Enviar Foto</strong> para enviarlo a tus apps.
                </div>
              </div>
            </div>

            {/* BOTONERA INFERIOR FIJA (STICKY FOOTER - SIEMPRE VISIBLE SIN SCROLL) */}
            <div className="px-4 sm:px-5 py-3.5 border-t border-stone-800 bg-stone-950/95 grid grid-cols-2 sm:grid-cols-5 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(false)}
                className="py-2.5 px-2.5 bg-white hover:bg-stone-100 active:scale-98 text-stone-900 border border-stone-300 font-extrabold text-xs rounded-xl transition-all cursor-pointer text-center"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handleShareReceiptPDF}
                disabled={isSharingReceiptImage}
                className="py-2.5 px-2.5 bg-stone-800 hover:bg-stone-700 disabled:opacity-50 active:scale-98 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-stone-700 shadow-sm"
                title="Compartir comprobante en archivo PDF"
              >
                <FileText size={14} className="text-amber-400" />
                <span>Compartir PDF</span>
              </button>
              <button
                type="button"
                onClick={handleTriggerPrint}
                className="py-2.5 px-2.5 bg-amber-500 hover:bg-amber-400 active:scale-98 text-black font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-amber-500/25"
                title="Imprimir ticket en tiquetera"
              >
                <Printer size={15} />
                <span>Imprimir</span>
              </button>
              <button
                type="button"
                onClick={handleShareReceiptPhoto}
                disabled={isSharingReceiptImage}
                className="py-2.5 px-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 active:scale-98 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md"
                title="Copiar foto PNG del comprobante al portapapeles"
              >
                <Copy size={14} />
                <span>Copiar Foto</span>
              </button>
              <button
                type="button"
                onClick={() => handleShareReceiptImage(receiptWhatsAppPhone)}
                disabled={isSharingReceiptImage}
                className="col-span-2 sm:col-span-1 py-2.5 px-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 active:scale-98 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-emerald-600/25"
                title="Enviar comprobante con enlace por WhatsApp al número ingresado"
              >
                <Image src="/Wspicono.png" alt="WhatsApp" width={15} height={15} className="w-[15px] h-[15px] object-contain shrink-0" />
                <span>{isSharingReceiptImage ? "Abriendo..." : "WhatsApp"}</span>
              </button>
            </div>
          </div>

          {/* MODAL SECUNDARIO: VINCULAR TIQUETERA BLUETOOTH / USB */}
          {isPrinterModalOpen && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
              onClick={() => setIsPrinterModalOpen(false)}
            >
              <div
                className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Printer size={16} className="text-amber-400" />
                    <span>Vincular Tiquetera</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsPrinterModalOpen(false)}
                    className="text-stone-400 hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
                <p className="text-xs text-stone-400">
                  Estado actual:{" "}
                  <strong className="text-white">
                    {printerStatus.activeType === "bluetooth"
                      ? `Bluetooth (${printerStatus.deviceName})`
                      : printerStatus.activeType === "usb"
                      ? "Cable USB conectado"
                      : "Sin tiquetera vinculada (Impresión del sistema)"}
                  </strong>
                </p>
                <div className="space-y-2">
                  {isBluetoothSupported() && (
                    <button
                      type="button"
                      onClick={async () => {
                        await handleConnectBluetooth();
                        setIsPrinterModalOpen(false);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold cursor-pointer"
                    >
                      Vincular por Bluetooth
                    </button>
                  )}
                  {isUsbSerialSupported() && (
                    <button
                      type="button"
                      onClick={async () => {
                        await handleConnectUsb();
                        setIsPrinterModalOpen(false);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-xs font-bold cursor-pointer"
                    >
                      Vincular por Cable USB
                    </button>
                  )}
                  {!isBluetoothSupported() && !isUsbSerialSupported() && (
                    <p className="text-xs text-stone-500 text-center py-2">
                      Este navegador usa impresión directa del sistema.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MODAL SECUNDARIO: VISTA PREVIA AGRANDADA EN TAMAÑO REAL */}
          {isExpandedPreviewOpen && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
              onClick={() => setIsExpandedPreviewOpen(false)}
            >
              <div
                className="relative max-h-[92vh] overflow-y-auto rounded-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setIsExpandedPreviewOpen(false)}
                  className="sticky top-2 float-right z-10 w-8 h-8 rounded-full bg-stone-900/90 border border-stone-700 text-white flex items-center justify-center cursor-pointer shadow-lg mb-2"
                  title="Cerrar vista ampliada"
                >
                  <X size={16} />
                </button>
                <RealisticThermalTicket
                  className="max-w-[380px] sm:w-[380px]"
                  customStoreSettings={customTicketStoreSettings}
                  data={{
                    orderId: lastCompletedOrder.id,
                    restaurantName: user?.restaurantName || "Mi Restaurante",
                    tableNumber: lastCompletedOrder.table_number,
                    orderType: lastCompletedOrder.order_type,
                    customerName: lastCompletedOrder.customer_name,
                    customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
                    customerDoc: lastCompletedOrder.customer_doc,
                    docType: lastCompletedOrder.doc_type,
                    paymentMethod: lastCompletedOrder.payment_method,
                    createdAt: lastCompletedOrder.created_at,
                    items: lastCompletedOrder.items,
                    total: getOrderSafeTotal(lastCompletedOrder),
                    cashReceived: lastCompletedOrder.cash_received,
                    vuelto: lastCompletedOrder.vuelto,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
