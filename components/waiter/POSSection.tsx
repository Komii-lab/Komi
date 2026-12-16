"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuthStore } from "@/lib/stores/auth";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";
import { useProductStore } from "@/lib/stores/products";
import { useCashShiftStore } from "@/lib/stores/cash-shift";
import { subscribeToRestaurantOps, broadcastRestaurantEvent } from "@/lib/realtime/restaurant-realtime";
import { Product, PaymentGlobalSettings, DEFAULT_PAYMENT_CONFIG, RestaurantTable } from "@/types";
import ProcessPaymentModal from "@/components/pos/ProcessPaymentModal";
import {
  Lock,
  ArrowLeft,
  Package,
  Search,
  Building2,
  Check,
  Plus,
  Minus,
  X,
  Trash2,
  Zap,
  ShoppingBag,
  DollarSign,
  Receipt,
  UserPlus,
  CreditCard,
  ArrowLeftRight,
  Smartphone,
  Pause,
  Printer,
  ChevronDown,
  ChevronUp,
  Gift,
  AlertCircle,
  FileText,
  UtensilsCrossed,
  Share2,
  Layers,
  ArrowRight,
  Coins,
  Loader2,
  User,
  Clock,
  Truck,
  RefreshCw,
  Grid2X2,
  MessageCircle,
  Maximize2,
  Save,
  MessageSquare,
  Send,
  Download,
  Camera,
  Info,
  Copy,
} from "lucide-react";
import { komiConfirm } from "@/lib/stores/dialog";
import { useDniRucLookup } from "@/hooks/useDniRucLookup";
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
  StoreTicketSettings,
} from "@/lib/ticket-printer";
import {
  smartPrintTicket,
  connectBluetoothPrinter,
  connectUsbSerialPrinter,
  getPrinterConnectionStatus,
  isBluetoothSupported,
  isUsbSerialSupported,
} from "@/lib/escpos-printer";
import RealisticThermalTicket from "@/components/pos/RealisticThermalTicket";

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

export interface CartItem {
  product: Product;
  quantity: number;
}

export type DocumentType = "NTV" | "BOLETA" | "FACTURA" | "COTIZACIÓN";
export type PaymentMethod = "Efectivo" | "Yape" | "Plin" | "Tarjeta" | "Transferencia" | "Mixto" | (string & {});

export interface MixedPaymentLine {
  id: string;
  method: "Efectivo" | "Yape" | "Plin" | "Tarjeta" | "Transferencia";
  amount: number;
  amountRaw?: string;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  name: string;
  renderIcon: () => React.ReactNode;
}> = [
  {
    id: "Efectivo",
    name: "Efectivo",
    renderIcon: () => (
      <div className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
        <DollarSign size={13} strokeWidth={2.5} />
      </div>
    ),
  },
  {
    id: "Yape",
    name: "Yape",
    renderIcon: () => (
      <div className="w-5 h-5 rounded-md bg-[#742384] flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
        <Image src="/icono-yape.png" alt="Yape" width={16} height={16} className="object-contain" />
      </div>
    ),
  },
  {
    id: "Plin",
    name: "Plin",
    renderIcon: () => (
      <div className="w-5 h-5 rounded-md bg-[#00d4b8] flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
        <Image src="/icono-plin.png" alt="Plin" width={16} height={16} className="object-contain" />
      </div>
    ),
  },
  {
    id: "Transferencia",
    name: "Transferencia",
    renderIcon: () => (
      <div className="w-5 h-5 rounded-md bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
        <CreditCard size={13} />
      </div>
    ),
  },
  {
    id: "Tarjeta",
    name: "Tarjeta / CULQI",
    renderIcon: () => (
      <div className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[8px] font-black tracking-wider border border-emerald-500/40">
        CULQI
      </div>
    ),
  },
  {
    id: "Mixto",
    name: "Mixto",
    renderIcon: () => (
      <div className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
        <Coins size={13} />
      </div>
    ),
  },
];

export default function POSSection() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoggedIn, isHydrated } = useAuthStore();
  const storeProducts = useProductStore((s) => s.products);
  const initProducts = useProductStore((s) => s.init);
  const refreshProducts = useProductStore((s) => s.refresh);

  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || '';
  const tenantHeaders: Record<string, string> = useMemo(() => {
    const id = tenantTarget ? String(tenantTarget).trim() : "";
    return id ? { "x-restaurant-id": id } : ({} as unknown as Record<string, string>);
  }, [tenantTarget]);
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

  // Catalog State
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState(user?.restaurantName || "Restobar");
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

  useEffect(() => {
    try {
      const settingsKey = tenantTarget ? `restaurant_settings_${tenantTarget}` : "restaurant_settings";
      const local = localStorage.getItem(settingsKey) || localStorage.getItem("restaurant_settings");
      if (local) {
        const parsed = JSON.parse(local);
        if (parsed.name) setRestaurantName(parsed.name);
      } else if (user?.restaurantName) {
        setRestaurantName(user.restaurantName);
      }
    } catch {}
  }, [tenantTarget, user]);

  // Cart / Venta Actual State (Predeterminado: siempre Para Llevar)
  const [cart, setCart] = useState<CartItem[]>([]);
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

  const [orderType, setOrderType] = useState<"mesa" | "llevar" | "delivery">("llevar");
  const [tableNumber, setTableNumber] = useState("1");
  const [customerName, setCustomerName] = useState("Cliente sin registrar");
  const [docType, setDocType] = useState<DocumentType>("NTV");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Yape");
  const [cashReceived, setCashReceived] = useState<string>("");
  const [referenceCode, setReferenceCode] = useState<string>("");
  const [isStaffConsumption, setIsStaffConsumption] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);

  // Estado y líneas de Pago Mixto (Exacto a Imagen 2)
  const [mixedLines, setMixedLines] = useState<MixedPaymentLine[]>([
    { id: "1", method: "Efectivo", amount: 0 },
    { id: "2", method: "Yape", amount: 0 },
  ]);

  // Paused Orders memory (Mesa -> Cart)
  const [pausedOrders, setPausedOrders] = useState<Record<string, { cart: CartItem[]; customer: string; notes: string }>>({});
  const [isPausedOrdersModalOpen, setIsPausedOrdersModalOpen] = useState(false);

  // Modalidad Selector dropdown
  const [isOrderTypeDropdownOpen, setIsOrderTypeDropdownOpen] = useState(false);
  const orderTypeDropdownRef = useRef<HTMLDivElement>(null);

  // Mesas & Cuentas Pendientes por Cobrar
  const [isPendingTablesModalOpen, setIsPendingTablesModalOpen] = useState(false);
  const [pendingTablesTab, setPendingTablesTab] = useState<"cuentas" | "mesas">("cuentas");
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [loadingPendingOrders, setLoadingPendingOrders] = useState(false);
  const [assignedPendingOrderId, setAssignedPendingOrderId] = useState<string | null>(null);

  // UI Modals
  const [isAddClientModalOpen, setIsAddClientModalOpen] = useState(false);
  const [clientForm, setClientForm] = useState({ name: "", docNumber: "", phone: "" });
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [lastCompletedOrder, setLastCompletedOrder] = useState<any>(null);
  const [receiptWhatsAppPhone, setReceiptWhatsAppPhone] = useState<string>("");
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);
  const [isWhatsAppSectionOpen, setIsWhatsAppSectionOpen] = useState(false);
  const [isExpandedPreviewOpen, setIsExpandedPreviewOpen] = useState(false);
  const [showWhatsAppSelector, setShowWhatsAppSelector] = useState<boolean>(false);
  const [savedClientsList, setSavedClientsList] = useState<SavedClient[]>([]);
  // Sincronizar clientes con WhatsApp al abrir modal de ticket POS (Impresión únicamente manual al pulsar botón)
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

      const phoneToUse = lastCompletedOrder.customer_phone || match?.phone || clientForm.phone || "";
      setReceiptWhatsAppPhone(phoneToUse);
    }
  }, [isReceiptModalOpen, lastCompletedOrder, restaurantName]);

  const [printerStatus, setPrinterStatus] = useState(() => getPrinterConnectionStatus());

  const handleConnectBluetooth = async () => {
    try {
      const ok = await connectBluetoothPrinter();
      setPrinterStatus(getPrinterConnectionStatus());
      if (ok) {
        showToast("success", "Tiquetera Bluetooth vinculada exitosamente");
      }
    } catch (e: any) {
      showToast("error", `Error conectando Bluetooth: ${e?.message || e}`);
    }
  };

  const handleConnectUsb = async () => {
    try {
      const ok = await connectUsbSerialPrinter();
      setPrinterStatus(getPrinterConnectionStatus());
      if (ok) {
        showToast("success", "Tiquetera USB conectada exitosamente");
      }
    } catch (e: any) {
      showToast("error", `Error conectando USB: ${e?.message || e}`);
    }
  };

  const handleTriggerPrint = async () => {
    if (!lastCompletedOrder) return;
    const ticketData: TicketData = {
      orderId: lastCompletedOrder.id,
      restaurantName: restaurantName || "Komi Restobar",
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

    if (phone && lastCompletedOrder.customer_name && lastCompletedOrder.customer_name !== "Cliente General" && lastCompletedOrder.customer_name !== "Cliente sin registrar") {
      saveClientWithPhone(lastCompletedOrder.customer_name, phone);
      setSavedClientsList(getSavedClientsWithPhone());
    }

    setIsSharingReceiptImage(true);
    try {
      const safeTotal = (lastCompletedOrder.total && Number(lastCompletedOrder.total) > 0)
        ? Number(lastCompletedOrder.total)
        : ((lastCompletedOrder.items || []).reduce((acc: number, it: any) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0) + (Number(lastCompletedOrder.takeaway_charge) || 0));

      const res = await shareTicketImageOrWhatsApp(
        {
          orderId: lastCompletedOrder.id,
          restaurantName: restaurantName || "Komi Restobar",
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
        showToast("success", "¡Imagen copiada al portapapeles! Pega con Ctrl+V en WhatsApp");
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
      const safeTotal = (lastCompletedOrder.total && Number(lastCompletedOrder.total) > 0)
        ? Number(lastCompletedOrder.total)
        : ((lastCompletedOrder.items || []).reduce((acc: number, it: any) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0) + (Number(lastCompletedOrder.takeaway_charge) || 0));

      const res = await copyTicketImageToClipboard({
        orderId: lastCompletedOrder.id,
        restaurantName: restaurantName || "Komi Restobar",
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
      const safeTotal = (lastCompletedOrder.total && Number(lastCompletedOrder.total) > 0)
        ? Number(lastCompletedOrder.total)
        : ((lastCompletedOrder.items || []).reduce((acc: number, it: any) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0) + (Number(lastCompletedOrder.takeaway_charge) || 0));

      const res = await shareTicketPdfNative({
        orderId: lastCompletedOrder.id,
        restaurantName: restaurantName || "Komi Restobar",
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
        restaurantName: restaurantName || "Komi Restobar",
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

    if (phone && lastCompletedOrder.customer_name && lastCompletedOrder.customer_name !== "Cliente General" && lastCompletedOrder.customer_name !== "Cliente sin registrar") {
      saveClientWithPhone(lastCompletedOrder.customer_name, phone);
      setSavedClientsList(getSavedClientsWithPhone());
    }

    sendTicketViaWhatsApp(
      {
        orderId: lastCompletedOrder.id,
        restaurantName: restaurantName || "Komi Restobar",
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
      restaurantName || "Komi Restobar"
    );

    showToast("success", "Abriendo WhatsApp con el ticket...");
  };
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  // Selector desplegable de método de pago (Dropup hacia arriba)
  const [isPaymentDropdownOpen, setIsPaymentDropdownOpen] = useState(false);
  const paymentDropdownRef = useRef<HTMLDivElement>(null);

  // Fetch pending table orders (incremental: solo trae lo cambiado desde la última vez)
  const pendingMirrorRef = useRef<any[]>([]);
  const pendingSyncRef = useRef<string | null>(null);
  const fetchPendingOrders = async (incremental = false) => {
    setLoadingPendingOrders(true);
    try {
      const useIncremental = incremental && pendingSyncRef.current;
      const sinceParam = useIncremental
        ? `&updated_since=${encodeURIComponent(pendingSyncRef.current as string)}`
        : "&paid=false&archived=false";
      const sep = tenantTarget ? `slug=${encodeURIComponent(tenantTarget)}` : "";
      const queryStr = sep ? (sinceParam.startsWith("&") ? `?${sep}${sinceParam}` : `?${sep}&${sinceParam}`) : (sinceParam.startsWith("&") ? `?${sinceParam.slice(1)}` : sinceParam);
      const res = await fetch(`/api/admin/orders${queryStr}`, { headers: tenantHeaders });
      const json = await res.json();
      if (json.data && Array.isArray(json.data)) {
        let pool: any[];
        if (useIncremental) {
          const map = new Map(pendingMirrorRef.current.map((o: any) => [o.id, o] as [string, any]));
          json.data.forEach((o: any) => {
            if (o.payment_status === "paid" || o.archived || o.status === "cancelled" || o.status === "completed") {
              map.delete(o.id);
            } else {
              map.set(o.id, o);
            }
          });
          pool = [...map.values()];
        } else {
          pool = json.data;
        }
        const unpaid = pool.filter((o: any) => o.payment_status !== "paid" && !o.archived && o.status !== "cancelled" && o.status !== "completed");
        pendingMirrorRef.current = unpaid;
        setPendingOrders(unpaid);
        // Margen de 30s para no perder actualizaciones durante el fetch
        pendingSyncRef.current = new Date(Date.now() - 30000).toISOString();
      }
    } catch {
      // ignore
    } finally {
      setLoadingPendingOrders(false);
    }
  };

  useEffect(() => {
    fetchPendingOrders();

    // Sincronización instantánea WebSocket (<150ms)
    const unsubscribeOps = subscribeToRestaurantOps(tenantTarget, "*", () => {
      fetchPendingOrders(true);
    });

    const interval = setInterval(() => {
      if (shouldPausePolling(IDLE_TIMEOUTS.staff)) return;
      fetchPendingOrders(true);
    }, 25000);

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchPendingOrders(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      unsubscribeOps();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [tenantTarget]);

  // Configuración dinámica de mesas del restaurante
  const [restaurantTables, setRestaurantTables] = useState<RestaurantTable[]>([]);

  const loadTablesConfig = useCallback(async () => {
    if (typeof window !== "undefined") {
      try {
        const localKey = tenantTarget ? `restaurant_tables_config_${tenantTarget}` : "restaurant_tables_config";
        const local = localStorage.getItem(localKey) || localStorage.getItem("restaurant_tables_config");
        if (local) {
          const parsed = JSON.parse(local);
          if (parsed && Array.isArray(parsed.tables) && parsed.tables.length > 0) {
            setRestaurantTables(parsed.tables.filter((t: RestaurantTable) => t.is_active !== false));
          }
        }
      } catch {}
    }

    try {
      const qs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';
      const headers: Record<string, string> = {};
      if (tenantTarget) headers['x-restaurant-id'] = tenantTarget;
      const res = await fetch(`/api/admin/tables${qs}`, { headers, cache: "no-store" });
      const json = await res.json();
      if (json.data && Array.isArray(json.data.tables) && json.data.tables.length > 0) {
        const active = json.data.tables.filter((t: RestaurantTable) => t.is_active !== false);
        setRestaurantTables(active);
        if (typeof window !== "undefined") {
          const localKey = tenantTarget ? `restaurant_tables_config_${tenantTarget}` : "restaurant_tables_config";
          localStorage.setItem(localKey, JSON.stringify(json.data));
        }
      } else if (json.data?.total_tables) {
        const count = Number(json.data.total_tables) || 5;
        setRestaurantTables(
          Array.from({ length: count }, (_, i) => ({
            id: `table_${i + 1}`,
            number: String(i + 1),
            label: `Mesa ${i + 1}`,
            capacity: 4,
            zone: "Salón Principal",
            is_active: true,
          }))
        );
      }
    } catch {}
  }, [tenantTarget]);

  useEffect(() => {
    loadTablesConfig();
    const handleUpdate = () => loadTablesConfig();
    window.addEventListener("restaurant_tables_updated", handleUpdate);
    window.addEventListener("storage", (e) => {
      if (e.key === "restaurant_tables_config" || (tenantTarget && e.key === `restaurant_tables_config_${tenantTarget}`)) {
        loadTablesConfig();
      }
    });
    return () => {
      window.removeEventListener("restaurant_tables_updated", handleUpdate);
    };
  }, [loadTablesConfig, tenantTarget]);

  const effectiveTables = useMemo(() => {
    if (restaurantTables.length > 0) {
      return restaurantTables;
    }
    const maxPending = pendingOrders.reduce((max, o) => {
      const num = parseInt(String(o.table_number || "0"), 10);
      return !isNaN(num) && num > max ? num : max;
    }, 5);
    const count = Math.max(5, maxPending);
    return Array.from({ length: count }, (_, i) => ({
      id: `table_${i + 1}`,
      number: String(i + 1),
      label: `Mesa ${i + 1}`,
      capacity: 4,
      zone: "Salón Principal",
      is_active: true,
    }));
  }, [restaurantTables, pendingOrders]);

  // Click outside handlers
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (paymentDropdownRef.current && !paymentDropdownRef.current.contains(e.target as Node)) {
        setIsPaymentDropdownOpen(false);
      }
      if (orderTypeDropdownRef.current && !orderTypeDropdownRef.current.contains(e.target as Node)) {
        setIsOrderTypeDropdownOpen(false);
      }
    };
    if (isPaymentDropdownOpen || isOrderTypeDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isPaymentDropdownOpen, isOrderTypeDropdownOpen]);

  // AUTO-GUARDADO: Sincroniza la comanda actual en localStorage para que nunca se pierda por corte de luz o recarga
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (cart.length > 0) {
      try {
        const draft = {
          cart,
          tableNumber,
          orderType,
          customerName,
          docType,
          orderNotes,
          assignedPendingOrderId,
          savedAt: Date.now(),
        };
        localStorage.setItem("pos_current_cart_draft", JSON.stringify(draft));
      } catch (e) {
        console.warn("Error auto-saving POS draft:", e);
      }
    } else {
      localStorage.removeItem("pos_current_cart_draft");
    }
  }, [cart, tableNumber, orderType, customerName, docType, orderNotes, assignedPendingOrderId]);

  // AUTO-RECUPERACIÓN: Restaura comanda guardada automáticamente al montar el componente
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedDraft = localStorage.getItem("pos_current_cart_draft");
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (parsed.cart && Array.isArray(parsed.cart) && parsed.cart.length > 0) {
          setCart(parsed.cart);
          if (parsed.tableNumber) setTableNumber(parsed.tableNumber);
          if (parsed.orderType) setOrderType(parsed.orderType);
          if (parsed.customerName) setCustomerName(parsed.customerName);
          if (parsed.docType) setDocType(parsed.docType);
          if (parsed.orderNotes) setOrderNotes(parsed.orderNotes);
          if (parsed.assignedPendingOrderId) setAssignedPendingOrderId(parsed.assignedPendingOrderId);

          setFeedback({
            type: "success",
            message: "Comanda guardada en pausa restaurada automáticamente.",
          });
          setTimeout(() => setFeedback(null), 3500);
        }
      }

      const savedPaused = localStorage.getItem("pos_paused_orders");
      if (savedPaused) {
        setPausedOrders(JSON.parse(savedPaused));
      }
    } catch (e) {
      console.warn("Error restoring POS draft:", e);
    }
  }, []);

  // Sincronizar comandas en pausa en localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem("pos_paused_orders", JSON.stringify(pausedOrders));
    } catch {}
  }, [pausedOrders]);

  // Configuración dinámica de Métodos de Pago
  const [paymentConfig, setPaymentConfig] = useState<PaymentGlobalSettings>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("komi_payment_methods_settings");
        if (stored) return JSON.parse(stored);
      } catch {}
    }
    return DEFAULT_PAYMENT_CONFIG;
  });

  useEffect(() => {
    const handleUpdate = () => {
      try {
        const stored = localStorage.getItem("komi_payment_methods_settings");
        if (stored) {
          setPaymentConfig(JSON.parse(stored));
        }
      } catch {}
    };

    window.addEventListener("komi_payment_methods_updated", handleUpdate);

    const localPaymentKey = tenantTarget ? `komi_payment_methods_settings_${tenantTarget}` : "komi_payment_methods_settings";

    fetch(`/api/admin/settings?key=komi_payment_methods_settings${tenantTarget ? `&slug=${encodeURIComponent(tenantTarget)}` : ''}`, { headers: tenantHeaders })
      .then((r) => r.json())
      .then((res) => {
        if (res?.value) {
          setPaymentConfig(res.value);
          localStorage.setItem(localPaymentKey, JSON.stringify(res.value));
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("komi_payment_methods_updated", handleUpdate);
    };
  }, [tenantTarget]);

  // Lista dinámica de métodos disponibles para el selector desplegable (Dropup)
  const availablePaymentOptions = useMemo(() => {
    const list: Array<{
      id: PaymentMethod;
      name: string;
      renderIcon: () => React.ReactNode;
    }> = [];

    paymentConfig.methods.forEach((m) => {
      if (!m.enabled) return;

      if (m.type === "efectivo") {
        list.push({
          id: "Efectivo",
          name: m.name || "Efectivo",
          renderIcon: () => (
            <div className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <DollarSign size={13} strokeWidth={2.5} />
            </div>
          ),
        });
      } else if (m.id === "yape" || m.name.toLowerCase().includes("yape")) {
        list.push({
          id: "Yape",
          name: m.name || "Yape",
          renderIcon: () => (
            <div className="w-5 h-5 rounded-md bg-[#742384] flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              <Image src="/icono-yape.png" alt="Yape" width={16} height={16} className="object-contain" />
            </div>
          ),
        });
      } else if (m.id === "plin" || m.name.toLowerCase().includes("plin")) {
        list.push({
          id: "Plin",
          name: m.name || "Plin",
          renderIcon: () => (
            <div className="w-5 h-5 rounded-md bg-[#00d4b8] flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              <Image src="/icono-plin.png" alt="Plin" width={16} height={16} className="object-contain" />
            </div>
          ),
        });
      } else if (m.type === "terminal_pos" || m.id === "tarjeta" || m.name.toLowerCase().includes("culqi") || m.name.toLowerCase().includes("tarjeta")) {
        list.push({
          id: "Tarjeta",
          name: m.name || "Tarjeta / CULQI",
          renderIcon: () => (
            <div className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[8px] font-black tracking-wider border border-emerald-500/40">
              {m.provider || m.terminalName || "CULQI"}
            </div>
          ),
        });
      } else if (m.id === "transferencia" || m.name.toLowerCase().includes("transferencia")) {
        list.push({
          id: "Transferencia",
          name: m.name || "Transferencia",
          renderIcon: () => (
            <div className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <ArrowLeftRight size={13} />
            </div>
          ),
        });
      } else if (m.type === "mixto") {
        if (paymentConfig.allowMixed) {
          list.push({
            id: "Mixto",
            name: m.name || "Mixto",
            renderIcon: () => (
              <div className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <Coins size={13} />
              </div>
            ),
          });
        }
      } else if (m.type === "digital") {
        list.push({
          id: m.name as PaymentMethod,
          name: m.name,
          renderIcon: () => (
            <div className="w-5 h-5 rounded-md bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
              <CreditCard size={13} />
            </div>
          ),
        });
      } else if (m.type === "creditos") {
        list.push({
          id: m.name as PaymentMethod,
          name: m.name || "Créditos",
          renderIcon: () => (
            <div className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Coins size={13} />
            </div>
          ),
        });
      }
    });

    if (list.length === 0) {
      list.push({
        id: "Efectivo",
        name: "Efectivo",
        renderIcon: () => (
          <div className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <DollarSign size={13} strokeWidth={2.5} />
          </div>
        ),
      });
    }

    return list;
  }, [paymentConfig]);

  // Si el método actual fue desactivado en settings, cambiar al default o primer disponible
  useEffect(() => {
    if (availablePaymentOptions.length > 0) {
      const isCurrentValid = availablePaymentOptions.some((o) => o.id === paymentMethod);
      if (!isCurrentValid) {
        const defaultMatch = availablePaymentOptions.find((o) => o.name === paymentConfig.defaultMethod || o.id === paymentConfig.defaultMethod);
        setPaymentMethod(defaultMatch ? defaultMatch.id : availablePaymentOptions[0].id);
      }
    }
  }, [availablePaymentOptions, paymentMethod, paymentConfig.defaultMethod]);


  // Hook DNI / RUC para el POS
  const {
    lookup: lookupPosClient,
    loading: isLookingUpPosClient,
    error: lookupPosError,
    data: lookupPosData,
    clear: clearLookupPosClient,
  } = useDniRucLookup();

  // Estado de Búsqueda de Cliente INLINE (Dentro del panel de Venta Actual, idéntico a las capturas)
  const [isSearchClientInline, setIsSearchClientInline] = useState(false);
  const [searchClientQuery, setSearchClientQuery] = useState("");
  const [assignedClientDoc, setAssignedClientDoc] = useState<{
    type: 'dni' | 'ruc' | 'ninguno';
    number: string;
    name: string;
    address?: string;
  } | null>(null);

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
            setDocType((prev) => (prev === "BOLETA" || prev === "FACTURA" ? "NTV" : prev));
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

  // Verificación de datos de cliente asignado
  const hasAssignedDni = Boolean(
    assignedClientDoc &&
    (assignedClientDoc.type === 'dni' || assignedClientDoc.number?.length === 8) &&
    assignedClientDoc.number !== '00000000'
  );

  const hasAssignedRuc = Boolean(
    assignedClientDoc &&
    (assignedClientDoc.type === 'ruc' || assignedClientDoc.number?.length === 11) &&
    (assignedClientDoc.number?.startsWith('10') || assignedClientDoc.number?.startsWith('20'))
  );

  // Auto-ajuste de tipo de comprobante: si la facturación SUNAT no está habilitada, forzar NTV
  useEffect(() => {
    if (!hasBillingPermission && (docType === "BOLETA" || docType === "FACTURA")) {
      setDocType("NTV");
    }
  }, [hasBillingPermission, docType]);

  // Lista local de clientes para autocompletado instantáneo
  const [registeredClients, setRegisteredClients] = useState<Array<{
    name: string;
    docNumber: string;
    docType: 'dni' | 'ruc';
    phone?: string;
    address?: string;
  }>>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("komi_pos_clients");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch {}
    }
    return [
      { name: "PAREDES VERA NAYELI ALIDA", docNumber: "72512785", docType: "dni" },
      { name: "GUZMAN MAMANI ANGELA KARLA", docNumber: "70783520", docType: "dni" },
      { name: "IMPORTADORA Y DISTRIBUIDORA D'KAJON EMPRESA INDIVIDUAL DE RESPONSABILIDAD", docNumber: "20601234567", docType: "ruc" },
      { name: "CLIENTE GENERAL", docNumber: "00000000", docType: "dni" },
    ];
  });

  const handleSearchClientInput = async (val: string) => {
    setSearchClientQuery(val);
    const clean = val.replace(/\D/g, "");
    if (clean.length === 8) {
      await lookupPosClient("dni", clean);
    } else if (clean.length === 11) {
      await lookupPosClient("ruc", clean);
    } else {
      clearLookupPosClient();
    }
  };

  const handleAssignClient = (client: {
    name: string;
    number?: string;
    docNumber?: string;
    type?: 'dni' | 'ruc';
    docType?: 'dni' | 'ruc';
    address?: string;
    phone?: string;
  }) => {
    const finalNumber = client.number || client.docNumber || "00000000";
    const finalType = client.type || client.docType || (finalNumber.length === 11 ? "ruc" : "dni");
    const finalPhone = (client.phone || clientForm.phone || "").replace(/\D/g, "");
    setCustomerName(client.name);
    setClientForm((prev) => ({ ...prev, phone: finalPhone }));
    const docInfo = {
      type: finalType,
      number: finalNumber,
      name: client.name,
      address: client.address,
    };
    setAssignedClientDoc(docInfo);

    // Habilitar y auto-seleccionar el comprobante adecuado según el documento
    if (finalType === "ruc" || finalNumber.length === 11) {
      setDocType("FACTURA");
    } else if (finalType === "dni" || finalNumber.length === 8) {
      setDocType("BOLETA");
    } else {
      setDocType("NTV");
    }

    // Guardar en clientes registrados o actualizar si ya existía con otro nombre
    setRegisteredClients((prev) => {
      const filtered = prev.filter((c) => c.docNumber !== finalNumber);
      const updated = [
        {
          name: client.name,
          docNumber: finalNumber,
          docType: finalType,
          phone: finalPhone || undefined,
          address: client.address,
        },
        ...filtered,
      ];
      if (typeof window !== "undefined") {
        localStorage.setItem("komi_pos_clients", JSON.stringify(updated));
      }
      return updated;
    });

    // Persistir en la base de datos (CRM) para evitar duplicados entre dispositivos
    if (finalPhone || (finalNumber && finalNumber !== "00000000")) {
      fetch(`/api/waiter/customers${tenantQs}`, {
        method: "POST",
        headers: tenantHeaders,
        body: JSON.stringify({
          name: client.name,
          phone: finalPhone,
          doc_type: finalType,
          doc_number: finalNumber === "00000000" ? "" : finalNumber,
          address: client.address,
        }),
      }).catch(() => {});
    }

    setIsSearchClientInline(false);
    clearLookupPosClient();
    setSearchClientQuery("");
    showToast("success", `Cliente creado y asignado - ${client.name}`);
  };

  const handleRemoveAssignedClient = () => {
    setAssignedClientDoc(null);
    setCustomerName("Cliente sin registrar");
    setDocType("NTV");
    clearLookupPosClient();
    setSearchClientQuery("");
  };

  // Clientes locales filtrados por texto (o todos los registrados si la consulta está vacía)
  const filteredLocalClients = useMemo(() => {
    const q = searchClientQuery.trim().toLowerCase();
    const cleanDigits = q.replace(/\D/g, "");
    // Si ya completó 8 u 11 dígitos, se debe priorizar la consulta en vivo de RENIEC/SUNAT
    if (cleanDigits.length === 8 || cleanDigits.length === 11) {
      return [];
    }
    if (!q) {
      return registeredClients;
    }
    return registeredClients.filter(
      (c) => c.name.toLowerCase().includes(q) || c.docNumber.includes(q)
    );
  }, [searchClientQuery, registeredClients]);

  // Cargar clientes desde la base de datos (CRM) para búsqueda entre dispositivos
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/waiter/customers${tenantQs}`, { headers: tenantHeaders })
      .then((r) => r.json())
      .then((res) => {
        if (cancelled || !Array.isArray(res?.data) || res.data.length === 0) return;
        setRegisteredClients((prev) => {
          const map = new Map<string, { name: string; docNumber: string; docType: 'dni' | 'ruc'; phone?: string; address?: string }>();
          for (const c of prev) map.set(c.docNumber, c);
          for (const c of res.data) {
            const key = c.doc_number || c.phone || c.id;
            map.set(key, {
              name: c.name,
              docNumber: c.doc_number || c.phone || "",
              docType: (c.doc_type === "ruc" ? "ruc" : "dni") as 'dni' | 'ruc',
              phone: c.phone || undefined,
              address: c.address || undefined,
            });
          }
          return Array.from(map.values());
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantQs]);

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
  }, [tenantQs]);

  // Initialize store and auth check
  useEffect(() => {
    if (!isHydrated) return;
    if (!isLoggedIn || !user) {
      router.replace("/login");
      return;
    }
    const tenantTarget = user?.storeSlug || user?.restaurantId || user?.accountId;
    refreshProducts(tenantTarget);
  }, [isHydrated, isLoggedIn, user, router, refreshProducts]);

  // Combined product list (store products + fallback default dishes)
  const allProducts = useMemo(() => {
    if (storeProducts && storeProducts.length > 0) {
      return storeProducts;
    }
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

  // Helper to normalize strings for robust fuzzy comparison
  const normalizeFilterText = (text: string) =>
    (text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  // Dynamic Categories from allProducts
  const categories = useMemo(() => {
    const list: Array<{ name: string; slug: string }> = [
      { name: "Todos", slug: "all" },
    ];

    const slugSet = new Set<string>();

    allProducts.forEach((p) => {
      const rawCat = p.category?.trim();
      if (rawCat) {
        const slug = (p.category_slug || rawCat.toLowerCase().replace(/\s+/g, "-")).trim();
        if (!slugSet.has(slug)) {
          slugSet.add(slug);
          list.push({ name: rawCat, slug });
        }
      }
    });

    return list;
  }, [allProducts]);

  // Filtered products by search & category with intelligent normalization
  const filteredProducts = useMemo(() => {
    const q = normalizeFilterText(searchTerm);
    const catQ = normalizeFilterText(selectedCategory);

    return allProducts.filter((p) => {
      const pTitle = normalizeFilterText(p.title);
      const pDesc = normalizeFilterText(p.description || "");
      const pCat = normalizeFilterText(p.category || "");
      const pSlug = normalizeFilterText(p.category_slug || "");

      const matchSearch =
        !q ||
        pTitle.includes(q) ||
        pDesc.includes(q) ||
        pCat.includes(q) ||
        pSlug.includes(q);

      let matchCategory = selectedCategory === "all";

      if (!matchCategory) {
        // Direct exact match
        if (pSlug === catQ || pCat === catQ) {
          matchCategory = true;
        }
        // Normalize "broaster" <-> "broster"
        else if (catQ.includes("broast") || catQ.includes("brost")) {
          matchCategory =
            pSlug.includes("broast") ||
            pSlug.includes("brost") ||
            pCat.includes("broast") ||
            pCat.includes("brost") ||
            pTitle.includes("broast") ||
            pTitle.includes("brost");
        }
        // Normalize "hamburguesa" <-> "hamburguesas"
        else if (catQ.includes("hamburgue")) {
          matchCategory =
            pSlug.includes("hamburgue") ||
            pCat.includes("hamburgue") ||
            pTitle.includes("hamburgue");
        }
        // Normalize "salchipapa" <-> "salchipapas"
        else if (catQ.includes("salchipapa")) {
          matchCategory =
            pSlug.includes("salchipapa") ||
            pCat.includes("salchipapa") ||
            pTitle.includes("salchipapa");
        }
        // Normalize "bebidas" / "gaseosas" / "cervezas"
        else if (catQ === "bebidas") {
          matchCategory =
            pSlug.includes("bebid") ||
            pSlug.includes("gaseos") ||
            pSlug.includes("cervez") ||
            pCat.includes("bebid") ||
            pCat.includes("gaseos") ||
            pCat.includes("cervez") ||
            /bebida|gaseosa|cerveza|refresco|agua|mikes/i.test(pTitle);
        } else {
          matchCategory = pSlug.includes(catQ) || pCat.includes(catQ);
        }
      }

      return matchSearch && matchCategory;
    });
  }, [allProducts, searchTerm, selectedCategory]);

  // Cargar una comanda pendiente a la venta actual
  const handleLoadPendingOrder = (order: any) => {
    const items: CartItem[] = (order.items || []).map((it: any) => {
      const found = allProducts.find(
        (p) =>
          p.id === it.product_id ||
          p.title.toLowerCase().trim() === (it.title || "").toLowerCase().trim()
      );
      return {
        product: found || {
          id: it.product_id || `prod_${Date.now()}_${Math.random()}`,
          title: it.title,
          price: Number(it.price || 0),
          image: it.image || "/logo_que_bravazo.png",
          category: "Platos",
          stock: 99,
          is_active: true,
        },
        quantity: it.quantity || 1,
      };
    });

    setCart(items);
    setTableNumber(String(order.table_number || "1"));
    setOrderType(order.order_type === "llevar" ? "llevar" : order.order_type === "delivery" ? "delivery" : "mesa");
    if (order.customer_name) {
      setCustomerName(order.customer_name);
    }
    setAssignedPendingOrderId(order.id);
    setIsPendingTablesModalOpen(false);
    showToast("success", `Cuenta de Mesa ${order.table_number || "Actual"} (S/${Number(order.total).toFixed(2)}) cargada a Caja.`);
  };

  const showToast = (type: "success" | "error" | "info", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 3500);
  };

  // Add Product to Cart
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

    // Trigger highlight badge and auto-scroll to cart item
    setRecentlyAddedId(product.id);
    setTimeout(() => {
      const el = document.getElementById(`pos-cart-item-${product.id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 50);
    setTimeout(() => {
      setRecentlyAddedId(null);
    }, 1200);
  };

  // Stepper quantity update
  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  // Delete item from cart
  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Clear current order
  const handleClearCart = async () => {
    if (cart.length === 0) return;
    const ok = await komiConfirm({
      title: "¿Limpiar comanda actual?",
      message: "¿Seguro que deseas vaciar todos los productos cargados en esta venta?",
      type: "danger",
      confirmText: "Sí, vaciar",
      cancelText: "Cancelar",
    });
    if (ok) {
      setCart([]);
      setCashReceived("");
      setOrderNotes("");
      setOrderType("llevar");
      setCustomerName("Cliente sin registrar");
      setAssignedClientDoc(null);
      setAssignedPendingOrderId(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("pos_current_cart_draft");
      }
      showToast("success", "Comanda vaciada.");
    }
  };

  // Totals calculations
  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  }, [cart]);

  const takeawayCharge = useMemo(() => {
    if (orderType !== "llevar") return 0.00;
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

  const total = useMemo(() => {
    if (isStaffConsumption) return 0;
    return subtotal + takeawayCharge;
  }, [subtotal, takeawayCharge, isStaffConsumption]);

  const totalUnits = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const totalDifferent = cart.length;

  // Change / Vuelto calculation & cash validations
  const cashNum = parseFloat(cashReceived) || 0;
  const isCashProvided = cashReceived.trim() !== "";
  const isCashMissing = !isCashProvided || cashNum <= 0;
  const isCashInsufficient = isCashProvided && cashNum < total;

  const vuelto = useMemo(() => {
    const received = Number(cashReceived);
    if (isNaN(received) || received < total) return 0;
    return received - total;
  }, [cashReceived, total]);

  // Set cash received to exact total
  const handleSetExactCash = () => {
    setCashReceived(total.toFixed(2));
  };

  // Cálculos y acciones de Pago Mixto (Exacto a Imagen 2)
  const mixedTotalEntered = useMemo(() => {
    return mixedLines.reduce((acc, l) => acc + (Number(l.amount) || 0), 0);
  }, [mixedLines]);

  const mixedDifference = useMemo(() => {
    return Math.round((total - mixedTotalEntered) * 100) / 100;
  }, [total, mixedTotalEntered]);

  const selectPaymentMethod = (method: PaymentMethod) => {
    setPaymentMethod(method);
    if (method === "Mixto" && mixedTotalEntered === 0 && total > 0) {
      const half = Math.round((total / 2) * 100) / 100;
      const remainder = Math.round((total - half) * 100) / 100;
      setMixedLines([
        { id: "1", method: "Efectivo", amount: half },
        { id: "2", method: "Yape", amount: remainder },
      ]);
    }
  };

  const handleSetFiftyFifty = () => {
    const half = Math.round((total / 2) * 100) / 100;
    const remainder = Math.round((total - half) * 100) / 100;
    setMixedLines([
      { id: "1", method: "Efectivo", amount: half },
      { id: "2", method: "Yape", amount: remainder },
    ]);
  };

  const handleSetAllCash = () => {
    setMixedLines([
      { id: "1", method: "Efectivo", amount: total },
      { id: "2", method: "Yape", amount: 0 },
    ]);
  };

  const handleSetAllDigital = () => {
    setMixedLines([
      { id: "1", method: "Efectivo", amount: 0 },
      { id: "2", method: "Yape", amount: total },
    ]);
  };

  const addMixedLine = () => {
    const availableMethods: Array<MixedPaymentLine["method"]> = ["Efectivo", "Yape", "Plin", "Tarjeta", "Transferencia"];
    const used = mixedLines.map((l) => l.method);
    const nextMethod = availableMethods.find((m) => !used.includes(m)) || "Tarjeta";
    const remainingDiff = Math.max(0, mixedDifference);
    setMixedLines((prev) => [
      ...prev,
      { id: String(Date.now()), method: nextMethod, amount: remainingDiff },
    ]);
  };

  const removeMixedLine = (id: string) => {
    if (mixedLines.length <= 1) return;
    setMixedLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateMixedLineMethod = (id: string, method: MixedPaymentLine["method"]) => {
    setMixedLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, method } : l))
    );
  };

  const updateMixedLineAmount = (id: string, val: string) => {
    const num = parseFloat(val) || 0;
    setMixedLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, amount: num, amountRaw: val } : l))
    );
  };

  // Pause Order (soporta múltiples comandas en espera: llevar, contraentrega y mesas sin sobreescribir)
  const handlePauseOrder = () => {
    if (cart.length === 0) {
      showToast("error", "No hay productos en la comanda para pausar.");
      return;
    }

    const pauseId = `pause_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
    const currentOrderType = orderType;
    const currentTableNumber = currentOrderType === "mesa" ? tableNumber : null;
    const currentCustomer = customerName && customerName.trim() ? customerName.trim() : "Cliente sin registrar";

    const newPausedOrder = {
      id: pauseId,
      orderType: currentOrderType,
      tableNumber: currentTableNumber,
      cart: [...cart],
      customer: currentCustomer,
      customerDoc: assignedClientDoc,
      notes: orderNotes,
      total: total,
      pausedAt: new Date().toISOString(),
    };

    setPausedOrders((prev: any) => ({
      ...prev,
      [pauseId]: newPausedOrder,
    }));

    setCart([]);
    setCashReceived("");
    setOrderNotes("");
    setIsStaffConsumption(false);
    setOrderType("llevar"); // Restablecer al predeterminado Llevar
    setCustomerName("Cliente sin registrar");
    setAssignedClientDoc(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("pos_current_cart_draft");
    }

    const typeLabel =
      currentOrderType === "mesa"
        ? `Mesa ${currentTableNumber || "1"}`
        : currentOrderType === "delivery"
        ? "Contraentrega"
        : "Para Llevar";

    showToast("success", `Comanda (${typeLabel}) guardada en pausa.`);
  };

  // Reanudar comanda en pausa
  const handleResumeOrder = (id: string) => {
    const paused = (pausedOrders as any)[id];
    if (paused) {
      setCart(paused.cart || []);
      const restoredType = paused.orderType || (paused.tableNumber ? "mesa" : "llevar");
      setOrderType(restoredType);
      if (paused.tableNumber) {
        setTableNumber(String(paused.tableNumber));
      }
      setCustomerName(paused.customer || "Cliente sin registrar");
      if (paused.customerDoc) {
        setAssignedClientDoc(paused.customerDoc);
      }
      setOrderNotes(paused.notes || "");
      setPausedOrders((prev: any) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setIsPausedOrdersModalOpen(false);

      const typeLabel =
        restoredType === "mesa"
          ? `Mesa ${paused.tableNumber || tableNumber}`
          : restoredType === "delivery"
          ? "Contraentrega"
          : "Para Llevar";

      showToast("success", `Comanda (${typeLabel}) reanudada en caja.`);
    }
  };

  // Descartar / eliminar comanda en pausa
  const handleDeletePausedOrder = (id: string) => {
    setPausedOrders((prev: any) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    showToast("success", "Comanda pausada eliminada.");
  };

  // Process / Submit Order
  const handleProcessOrder = async (
    isFastSale = false,
    paymentOverride?: {
      paymentMethod: PaymentMethod;
      docType: DocumentType;
      cashReceived?: number;
      vuelto?: number;
      customerName?: string;
      customerDoc?: {
        type: 'dni' | 'ruc' | 'ninguno';
        number: string;
        name: string;
        address?: string;
      };
      referenceCode?: string;
      issuedInvoice?: any;
    }
  ) => {
    if (cart.length === 0) {
      showToast("error", "Agrega al menos un producto a la comanda.");
      return;
    }

    const finalMethod = paymentOverride?.paymentMethod || paymentMethod;
    let finalDocType = paymentOverride?.docType || docType;
    const isPaid = isFastSale || !!paymentOverride;

    const activeCustomerDoc = paymentOverride?.customerDoc || assignedClientDoc;
    const hasValidDni = Boolean(
      activeCustomerDoc &&
      (activeCustomerDoc.type === 'dni' || activeCustomerDoc.number?.length === 8) &&
      activeCustomerDoc.number !== '00000000'
    );
    const hasValidRuc = Boolean(
      activeCustomerDoc &&
      (activeCustomerDoc.type === 'ruc' || activeCustomerDoc.number?.length === 11) &&
      (activeCustomerDoc.number?.startsWith('10') || activeCustomerDoc.number?.startsWith('20'))
    );

    // Si la facturación SUNAT no está habilitada para el negocio, forzar NTV
    if (!hasBillingPermission && (finalDocType === "BOLETA" || finalDocType === "FACTURA")) {
      finalDocType = "NTV";
    }

    if (isFastSale) {
      // Si es Venta Rápida y el comprobante seleccionado requiere datos fiscales no ingresados,
      // se ajusta automáticamente a NTV (Nota de Venta) para no bloquear la compra rápida.
      if (finalDocType === "FACTURA" && !hasValidRuc) {
        finalDocType = "NTV";
      }
    } else if (hasBillingPermission) {
      if (finalDocType === "BOLETA" && total > 700 && !hasValidDni) {
        showToast("error", "Normativa SUNAT: Boletas superiores a S/ 700.00 requieren DNI obligatorio.");
        return;
      }
      if (finalDocType === "FACTURA" && !hasValidRuc) {
        showToast("error", "Para emitir Factura debes asignar una empresa con RUC válido (11 dígitos).");
        return;
      }
    }

    if (finalMethod === "Mixto" && isPaid && Math.abs(mixedDifference) > 0.01) {
      showToast("error", `El total en pago mixto (S/${mixedTotalEntered.toFixed(2)}) no coincide con el total de la comanda (S/${total.toFixed(2)}).`);
      return;
    }

    if (finalMethod === "Efectivo" && isPaid) {
      const parsedCash = paymentOverride?.cashReceived !== undefined
        ? Number(paymentOverride.cashReceived)
        : (parseFloat(cashReceived) || 0);

      if (parsedCash <= 0) {
        showToast("error", "Ingresa con cuánto efectivo paga el cliente (o presiona 'Exacto').");
        return;
      }
      if (parsedCash < total) {
        const missing = (total - parsedCash).toFixed(2);
        showToast("error", `Efectivo insuficiente: El cliente entregó S/ ${parsedCash.toFixed(2)} y el total es S/ ${total.toFixed(2)} (Faltan S/ ${missing}).`);
        return;
      }
    }

    setSubmitting(true);

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const validWaiterId = user?.uid && uuidRegex.test(user.uid) ? user.uid : undefined;

    const resolvedCustomerName = paymentOverride?.customerName ||
      (activeCustomerDoc?.name) ||
      (customerName && customerName.trim() ? customerName.trim() : "Cliente General");

    const parsedCashReceived = paymentOverride?.cashReceived !== undefined
      ? Number(paymentOverride.cashReceived)
      : (parseFloat(cashReceived) || 0);

    const parsedVuelto = paymentOverride?.vuelto !== undefined
      ? Number(paymentOverride.vuelto)
      : (parsedCashReceived > total ? parsedCashReceived - total : 0);

    const orderPayload = {
      waiter_id: validWaiterId,
      waiter_name: user?.name || "Cajero Principal",
      table_number: orderType === "mesa" ? tableNumber : null,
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
      subtotal,
      takeaway_charge: takeawayCharge,
      total,
      is_staff_consumption: isStaffConsumption,
      customer_name: resolvedCustomerName,
      customer_doc: activeCustomerDoc?.number || clientForm.docNumber || undefined,
      customer_phone: clientForm.phone || undefined,
      cash_received: parsedCashReceived > 0 ? parsedCashReceived : undefined,
      vuelto: parsedCashReceived > 0 && parsedVuelto > 0 ? parsedVuelto : undefined,
      payment_method: finalMethod.toLowerCase(),
      payment_status: isPaid ? "paid" : "pending",
      doc_type: finalDocType,
      mixed_breakdown: finalMethod === "Mixto" ? mixedLines : undefined,
      reference_code: paymentOverride?.referenceCode || referenceCode || undefined,
      created_at: new Date().toISOString(),
    };

    try {
      const res = await fetch(`/api/waiter/orders${tenantQs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify(orderPayload),
      });

      const json = await res.json();
      const completedOrder = (res.ok && json.data) ? json.data : {
        ...orderPayload,
        id: `ord_${Math.floor(100000 + Math.random() * 900000)}`,
      };

      if (assignedPendingOrderId && isPaid) {
        pendingMirrorRef.current = pendingMirrorRef.current.filter((o: any) => o.id !== assignedPendingOrderId);
        setPendingOrders((prev) => prev.filter((o) => o.id !== assignedPendingOrderId));
        fetch(`/api/admin/orders${tenantQs}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...tenantHeaders },
          body: JSON.stringify({
            id: assignedPendingOrderId,
            payment_status: "paid",
            status: "served",
            archived: orderType === "mesa",
            payment_method: finalMethod.toLowerCase(),
          }),
        }).catch(() => {});
        setAssignedPendingOrderId(null);
        fetchPendingOrders();
      }

      // Notificar a cocina, mozos y caja en tiempo real (<150ms)
      broadcastRestaurantEvent(tenantTarget, isPaid ? "order_paid" : "order_created", {
        orderId: completedOrder.id,
        tableNumber: tableNumber || null,
        orderType: orderType,
        total: total,
      });

      if (typeof window !== "undefined") {
        localStorage.removeItem("pos_current_cart_draft");
      }

      // Descontar stock inmediatamente en memoria local (0 ms)
      try {
        useProductStore.getState().decreaseStock(
          cart.map((c) => ({
            id: c.product.id,
            title: c.product.title,
            quantity: c.quantity,
          }))
        );
      } catch {}

      // Abrir el comprobante de forma instantánea
      setLastCompletedOrder(completedOrder);
      setIsReceiptModalOpen(true);
      setCart([]);
      setCashReceived("");
      setPaymentMethod("Yape");
      setOrderNotes("");
      setIsStaffConsumption(false);
      setOrderType("llevar");
      setCustomerName("Cliente sin registrar");
      setAssignedClientDoc(null);
      setMobileCartOpen(false);
      showToast("success", isFastSale ? "¡Venta rápida registrada y cobrada!" : "¡Venta cobrada exitosamente!");

      // Sincronizar catálogo con el backend en segundo plano sin congelar la interfaz
      try {
        const tenantTarget = user?.storeSlug || user?.restaurantId || user?.accountId;
        setTimeout(() => {
          refreshProducts(tenantTarget);
        }, 1200);
      } catch {}
    } catch {
      // Offline fallback: save locally and show receipt
      const fallbackOrder = {
        ...orderPayload,
        id: `ord_${Math.floor(100000 + Math.random() * 900000)}`,
      };
      if (assignedPendingOrderId && isPaid) {
        setAssignedPendingOrderId(null);
      }
      if (typeof window !== "undefined") {
        localStorage.removeItem("pos_current_cart_draft");
      }

      // Descontar stock localmente en modo fallback
      try {
        useProductStore.getState().decreaseStock(
          cart.map((c) => ({
            id: c.product.id,
            title: c.product.title,
            quantity: c.quantity,
          }))
        );
      } catch {}

      setLastCompletedOrder(fallbackOrder);
      setIsReceiptModalOpen(true);
      setCart([]);
      setCashReceived("");
      setOrderNotes("");
      setIsStaffConsumption(false);
      setOrderType("llevar");
      setCustomerName("Cliente sin registrar");
      setAssignedClientDoc(null);
      setMobileCartOpen(false);
      showToast("success", "Comanda procesada exitosamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 bg-stone-950 text-white overflow-hidden select-none p-2 sm:p-3 gap-2.5 sm:gap-3">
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

      {/* ============================================================== */}
      {/* --- LEFT & CENTER: SELECCIONAR PRODUCTOS (CATÁLOGO POS) --- */}
      {/* ============================================================== */}
      <div className="w-full lg:w-1/2 flex-1 flex flex-col min-w-0 min-h-0 rounded-2xl border border-stone-800/80 bg-stone-900/60 overflow-hidden shadow-lg">
        {/* Top Header Bar */}
        <div className="p-4 bg-stone-900/60 border-b border-stone-800/80 sticky top-0 z-20 backdrop-blur-md space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Title with Cube Icon */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20">
                <Package size={17} />
              </div>
              <h1 className="text-base font-bold text-white tracking-tight">Seleccionar Productos</h1>
            </div>

            {/* Sucursal Indicator */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-stone-400 font-medium">Sucursal:</span>
              <div className="px-3 py-1 bg-stone-950 border border-stone-800 rounded-xl text-xs font-semibold text-stone-200 flex items-center gap-1.5 shadow-sm">
                <Building2 size={13} className="text-amber-400" />
                <span>{user?.branch || (user as any)?.restaurantName || "SUCURSAL PRINCIPAL"}</span>
              </div>

              {/* Paused Tables Trigger */}
              {Object.keys(pausedOrders).length > 0 && (
                <button
                  onClick={() => setIsPausedOrdersModalOpen(true)}
                  className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                  title="Ver mesas en pausa"
                >
                  <Pause size={12} />
                  <span>{Object.keys(pausedOrders).length} Pausada{Object.keys(pausedOrders).length > 1 ? "s" : ""}</span>
                </button>
              )}
            </div>
          </div>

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
              placeholder="Buscar por nombre o SKU..."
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

          {/* Categories Pill Navigation con Scroll Horizontal Natural por Rueda */}
          <div
            onWheel={(e) => {
              if (e.deltaY !== 0) {
                e.currentTarget.scrollLeft += e.deltaY;
              }
            }}
            className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-thin scrollbar-thumb-stone-800 text-xs select-none touch-pan-x cursor-grab"
          >
            {categories.map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`px-3 py-1.5 rounded-xl font-semibold transition-all shrink-0 border cursor-pointer ${
                    active
                      ? "bg-amber-500 text-black border-amber-500 shadow-md shadow-amber-500/10 font-bold"
                      : "bg-stone-950/80 text-stone-400 border-stone-800 hover:border-stone-700 hover:text-white"
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Cards Grid - Scrolleable verticalmente */}
        <div className="p-3 sm:p-4 flex-1 overflow-y-auto min-h-0 overscroll-contain">
          {!isCashOpen && (
            <div className="mb-3.5 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-3 text-rose-300">
              <div className="flex items-center gap-2.5">
                <Lock size={18} className="shrink-0 text-rose-400" />
                <div>
                  <p className="text-xs font-bold text-white">Caja Cerrada - Selección Bloqueada</p>
                  <p className="text-[11px] text-rose-300/80">Debes aperturar un turno de caja para poder elegir productos y vender.</p>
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
              <UtensilsCrossed size={36} className="mx-auto text-stone-600 mb-2" />
              <p className="text-stone-400 font-semibold text-sm">No se encontraron productos</p>
              <p className="text-stone-500 text-xs mt-0.5">Prueba buscando con otro término.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-2.5">
              {filteredProducts.map((p) => {
                const isJustAdded = recentlyAddedId === p.id;
                const inCartItem = cart.find((c) => c.product.id === p.id);

                return (
                  <div
                    key={p.id}
                    onClick={() => handleAddToCart(p)}
                    className={`relative bg-stone-900/90 border rounded-2xl p-2.5 flex flex-col justify-between transition-all duration-200 group shadow-sm ${
                      !isCashOpen
                        ? "opacity-60 cursor-not-allowed border-stone-800"
                        : isJustAdded
                        ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-500/5 cursor-pointer active:scale-[0.98]"
                        : inCartItem
                        ? "border-amber-500/50 bg-stone-900 cursor-pointer active:scale-[0.98]"
                        : "border-stone-800/90 hover:border-stone-700 hover:bg-stone-900 cursor-pointer active:scale-[0.98]"
                    }`}
                  >
                    {/* Top image & quantity in cart badge */}
                    <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-stone-950 mb-2.5">
                      <Image
                        src={p.image || "/logo_que_bravazo.png"}
                        alt={p.title}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                        unoptimized={!shouldOptimizeImage(p.image)}
                      />

                      {/* Quantity in cart badge */}
                      {inCartItem && (
                        <div className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-amber-500 text-black font-extrabold text-xs flex items-center justify-center shadow-md">
                          {inCartItem.quantity}
                        </div>
                      )}

                      {/* ¡Agregado! Flash Badge (Image 2 Match) */}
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

                    {/* Dish Info */}
                    <div>
                      <h3 className="font-bold text-white text-xs leading-snug line-clamp-1 group-hover:text-amber-400 transition-colors">
                        {p.title}
                      </h3>
                      <div className="mt-1.5 flex items-baseline justify-between">
                        <span className="text-sm font-extrabold text-amber-400 font-mono">
                          S/{Number(p.price).toFixed(2)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium">
                        {p.track_stock === false || p.stock === null ? (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                            <span className="text-amber-400">Cocina (Ilimitado)</span>
                          </>
                        ) : (
                          <>
                            <span className={`w-1.5 h-1.5 rounded-full ${(p.stock !== undefined ? p.stock : 50) > 0 ? "bg-emerald-400" : "bg-rose-400"}`} />
                            <span className={(p.stock !== undefined ? p.stock : 50) > 0 ? "text-emerald-400" : "text-rose-400 font-bold"}>
                              {(p.stock !== undefined ? p.stock : 50) > 0 ? `Disponible: ${p.stock}` : "Agotado (0)"}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* --- RIGHT: VENTA ACTUAL / COMANDA (POS CHECKOUT PANEL) --- */}
      {/* ============================================================== */}
      <div
        className={`w-full lg:w-1/2 flex-1 min-w-0 bg-stone-900/90 rounded-2xl border border-stone-800/80 flex flex-col h-full overflow-hidden shadow-xl ${
          mobileCartOpen ? "fixed inset-0 z-50 rounded-none bg-stone-900 flex flex-col h-[100dvh] max-h-[100dvh]" : "hidden lg:flex"
        }`}
      >
        {/* Panel Header */}
        <div className="px-4 py-3 border-b border-stone-800/80 flex items-center justify-between bg-stone-900/95 sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <ShoppingBag size={14} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white tracking-tight">Venta Actual</span>
                <span className="px-1.5 py-0.2 bg-amber-500 text-black font-extrabold text-[10px] rounded-md">
                  {totalDifferent}
                </span>
              </div>
              <span className="text-[10px] text-stone-400 block truncate">
                • {orderType === "mesa" ? `Mesa ${tableNumber}` : orderType === "delivery" ? "Contraentrega" : "Para Llevar"} ({user?.name || "Mesero"})
              </span>
            </div>
          </div>

          {/* Quick Header Actions: Modalidad + Mesas Pendientes */}
          <div className="flex items-center gap-1.5">
            {/* 1. Selector de Modalidad (Mesa / Llevar / Contraentrega) */}
            <div className="relative" ref={orderTypeDropdownRef}>
              <button
                type="button"
                onClick={() => setIsOrderTypeDropdownOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer shadow-sm ${
                  orderType === "llevar"
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                    : orderType === "delivery"
                    ? "bg-purple-500/15 border-purple-500/40 text-purple-400"
                    : "bg-stone-950 border-stone-800 text-stone-200 hover:border-stone-700"
                }`}
                title="Elegir si es para mesa, llevar o contraentrega"
              >
                {orderType === "mesa" ? (
                  <>
                    <UtensilsCrossed size={12} className="text-orange-400" />
                    <span>Mesa</span>
                  </>
                ) : orderType === "llevar" ? (
                  <>
                    <ShoppingBag size={12} className="text-amber-400" />
                    <span>Llevar</span>
                  </>
                ) : (
                  <>
                    <Truck size={12} className="text-purple-400" />
                    <span>Contraentrega</span>
                  </>
                )}
                <ChevronDown size={11} className="text-stone-400" />
              </button>

              {isOrderTypeDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-48 bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl py-1.5 z-40 text-xs font-semibold animate-in fade-in zoom-in-95">
                  <button
                    type="button"
                    onClick={() => {
                      setOrderType("mesa");
                      setIsOrderTypeDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-stone-800 transition cursor-pointer ${
                      orderType === "mesa" ? "text-orange-400 bg-orange-500/10 font-bold" : "text-stone-200"
                    }`}
                  >
                    <UtensilsCrossed size={14} className="text-orange-400" />
                    <div>
                      <div className="font-bold">Comer en Mesa</div>
                      <div className="text-[10px] text-stone-400">Mesa {tableNumber}</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOrderType("llevar");
                      setIsOrderTypeDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-stone-800 transition cursor-pointer ${
                      orderType === "llevar" ? "text-amber-400 bg-amber-500/10 font-bold" : "text-stone-200"
                    }`}
                  >
                    <ShoppingBag size={14} className="text-amber-400" />
                    <div>
                      <div className="font-bold">Para Llevar</div>
                      <div className="text-[10px] text-stone-400">Retiro en barra</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOrderType("delivery");
                      setIsOrderTypeDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-stone-800 transition cursor-pointer ${
                      orderType === "delivery" ? "text-purple-400 bg-purple-500/10 font-bold" : "text-stone-200"
                    }`}
                  >
                    <Truck size={14} className="text-purple-400" />
                    <div>
                      <div className="font-bold">Contraentrega</div>
                      <div className="text-[10px] text-stone-400">Delivery / Cobro al recibir</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* 2. Botón Ver Mesas con Cuentas Pendientes por Cobrar */}
            <button
              type="button"
              onClick={() => {
                fetchPendingOrders();
                setIsPendingTablesModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-stone-950 border border-stone-800 hover:border-amber-500/50 rounded-xl text-xs font-bold text-stone-200 hover:text-white transition-all cursor-pointer shadow-sm group"
              title="Ver mesas con pedidos pendientes por cobrar"
            >
              <Grid2X2 size={13} className="text-amber-400 group-hover:scale-110 transition-transform" />
              <span>{orderType === "mesa" ? `Mesa ${tableNumber}` : "Mesas"}</span>
              {pendingOrders.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-black font-extrabold text-[10px] animate-pulse">
                  {pendingOrders.length}
                </span>
              )}
            </button>

            {/* Clear Cart Button */}
            <button
              type="button"
              onClick={handleClearCart}
              disabled={cart.length === 0}
              className="p-1.5 text-stone-500 hover:text-rose-400 disabled:opacity-40 rounded-lg hover:bg-stone-800 transition-colors cursor-pointer"
              title="Limpiar comanda"
            >
              <Trash2 size={16} />
            </button>

            {/* Exit / Close Cart Modal Button */}
            {mobileCartOpen && (
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer border border-stone-700/60 shadow-sm"
                title="Volver al catálogo de productos"
              >
                <X size={16} />
                <span>Volver</span>
              </button>
            )}
          </div>
        </div>

        {/* Client & Document Selector Section (Exacto a las capturas) */}
        <div className="p-3 bg-stone-950/70 border-b border-stone-800 space-y-2">
          {/* Row: Buscar Cliente Input + Botón Plus + Pills de Comprobante */}
          <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
            {/* Input Trigger para Búsqueda Inline */}
            <button
              type="button"
              onClick={() => {
                if (!assignedClientDoc) {
                  setIsSearchClientInline((prev) => !prev);
                  if (!isSearchClientInline) {
                    setSearchClientQuery("");
                    clearLookupPosClient();
                  }
                }
              }}
              className={`w-full sm:w-[320px] max-w-[320px] shrink-0 flex items-center justify-between px-3 py-1.5 bg-stone-950 border rounded-xl text-xs transition text-left cursor-pointer group shadow-inner ${
                isSearchClientInline ? "border-amber-500 ring-1 ring-amber-500/50" : "border-stone-800 hover:border-stone-700"
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <Search size={13} className="text-stone-500 shrink-0 group-hover:text-amber-400 transition-colors" />
                {assignedClientDoc ? (
                  <span className="font-bold text-white text-[11px] truncate flex items-center gap-1">
                    <User size={12} className="text-amber-400 shrink-0" />
                    <span className="truncate">{assignedClientDoc.name}</span>
                    <span className="text-[10px] text-stone-400 font-mono">({assignedClientDoc.number})</span>
                  </span>
                ) : customerName && customerName !== "Cliente sin registrar" && customerName !== "Cliente General" ? (
                  <span className="font-bold text-white text-[11px] truncate">{customerName}</span>
                ) : (
                  <span className="text-stone-500 font-medium text-[11px]">Buscar Cliente...</span>
                )}
              </div>
              {(assignedClientDoc || (customerName && customerName !== "Cliente sin registrar" && customerName !== "Cliente General")) && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveAssignedClient();
                    setCustomerName("Cliente sin registrar");
                  }}
                  className="p-0.5 text-stone-500 hover:text-rose-400 rounded transition-colors ml-1 cursor-pointer"
                  title="Quitar cliente"
                >
                  <X size={12} />
                </span>
              )}
            </button>

            {/* Botón [+] para abrir búsqueda inline (solo si no hay cliente asignado) */}
            {!assignedClientDoc && (
              <button
                type="button"
                onClick={() => {
                  setIsSearchClientInline(true);
                  setSearchClientQuery("");
                  clearLookupPosClient();
                }}
                className="w-7 h-7 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white border border-stone-700/60 flex items-center justify-center transition shrink-0 cursor-pointer"
                title="Buscar o registrar cliente"
              >
                <Plus size={13} />
              </button>
            )}

            {/* Document Type Pills con Validación Fiscal (BOLETA, FACTURA, NOTA DE VENTA, COTIZACIÓN) */}
            <div className="flex items-center gap-1 text-[10px] font-bold shrink-0">
              {(["BOLETA", "FACTURA", "NTV", "COTIZACIÓN"] as DocumentType[]).map((type) => {
                const active = docType === type;
                const isFiscal = type === "BOLETA" || type === "FACTURA";
                const isDocDisabled = !hasBillingPermission && isFiscal;

                const disabledTitle =
                  !hasBillingPermission && isFiscal
                    ? "Módulo de Facturación SUNAT no contratado para este negocio"
                    : type === "FACTURA" && !hasAssignedRuc
                    ? "Factura requiere RUC de 11 dígitos (haz clic para buscar o asignar)"
                    : `Emitir ${type === "NTV" ? "Nota de Venta" : type}`;

                return (
                  <button
                    key={type}
                    type="button"
                    disabled={isDocDisabled}
                    onClick={() => {
                      if (!isDocDisabled) {
                        setDocType(type);
                        if (type === "FACTURA" && !hasAssignedRuc) {
                          setIsSearchClientInline(true);
                        }
                      }
                    }}
                    title={disabledTitle}
                    className={`px-2 py-1 rounded-lg border transition-all text-center whitespace-nowrap ${
                      isDocDisabled
                        ? "opacity-30 cursor-not-allowed border-stone-800/80 bg-stone-900/40 text-stone-500"
                        : active
                        ? type === "BOLETA"
                          ? "bg-sky-500/20 text-sky-300 border-sky-400 font-black shadow-sm cursor-pointer"
                          : type === "FACTURA"
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-400 font-black shadow-sm cursor-pointer"
                          : type === "NTV"
                          ? "bg-purple-600/30 text-purple-200 border-purple-400 font-black shadow-sm cursor-pointer"
                          : "bg-amber-500/20 text-amber-300 border-amber-400 font-black shadow-sm cursor-pointer"
                        : "bg-stone-900/80 text-stone-400 border-stone-800 hover:text-stone-200 hover:border-stone-700 cursor-pointer"
                    }`}
                  >
                    {type === "NTV" ? "NOTA DE VENTA" : type}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* --- INLINE BUSCAR CLIENTE (Imágenes 2 y 3) O COMANDA CART --- */}
        {/* ============================================================== */}
        {isSearchClientInline ? (
          <div className="flex-1 overflow-y-auto p-3.5 animate-in fade-in duration-150 flex flex-col">
            <div className="w-full sm:w-[320px] max-w-[320px] space-y-3 flex-1 flex flex-col">
              <div className="flex items-center justify-between pb-1">
                <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                <Search size={15} className="text-amber-400" />
                <span>Buscar Cliente</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsSearchClientInline(false);
                  clearLookupPosClient();
                }}
                className="p-1 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 transition cursor-pointer"
                title="Cerrar búsqueda y volver a la comanda"
              >
                <X size={16} />
              </button>
            </div>

            {/* Input de Búsqueda principal */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
              <input
                type="text"
                autoFocus
                value={searchClientQuery}
                onChange={(e) => handleSearchClientInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (lookupPosData) {
                      handleAssignClient({
                        name: lookupPosData.name,
                        number: lookupPosData.number,
                        type: lookupPosData.type,
                        address: lookupPosData.address,
                      });
                    } else if (filteredLocalClients.length > 0) {
                      handleAssignClient(filteredLocalClients[0]);
                    }
                  }
                }}
                placeholder="Buscar por nombre, DNI, teléfono o email..."
                className="w-full pl-10 pr-9 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs placeholder-stone-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-mono"
              />
              {searchClientQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchClientQuery("");
                    clearLookupPosClient();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-stone-500 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Buscando en RENIEC o SUNAT (Exacto a Imagen 3) */}
            {isLookingUpPosClient && (
              <div className="flex items-center gap-2 text-xs text-stone-400 py-2.5 px-3 bg-stone-950/60 rounded-xl border border-stone-800/80 animate-pulse">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                <span>
                  Buscando <strong className="text-white font-mono">{searchClientQuery.replace(/\D/g, "")}</strong> en{" "}
                  <strong className="text-amber-400">
                    {searchClientQuery.replace(/\D/g, "").length === 11 ? "SUNAT" : "RENIEC"}
                  </strong>...
                </span>
              </div>
            )}

            {/* Resultado Encontrado en Vivo de RENIEC/SUNAT (Exacto a Imagen 2 y 4) */}
            {lookupPosData && !isLookingUpPosClient && (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 animate-in fade-in duration-200">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                    {lookupPosData.type === "ruc" ? <Building2 size={16} /> : <User size={16} />}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-extrabold text-white uppercase tracking-tight truncate">
                      {lookupPosData.name}
                    </h4>
                    <p className="text-[10px] text-stone-400 font-medium">
                      {lookupPosData.type === "ruc" ? "RUC" : "DNI"}: {lookupPosData.number} ·{" "}
                      <span className="text-amber-300 font-bold">
                        {lookupPosData.type === "ruc" ? "SUNAT" : "RENIEC"}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleAssignClient({
                      name: lookupPosData.name,
                      number: lookupPosData.number,
                      type: lookupPosData.type,
                      address: lookupPosData.address,
                    });
                  }}
                  className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-extrabold rounded-xl text-xs shrink-0 transition cursor-pointer shadow-md shadow-amber-500/20"
                >
                  Crear y asignar
                </button>
              </div>
            )}

            {/* Error / No encontrado en RENIEC o SUNAT */}
            {lookupPosError && !isLookingUpPosClient && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 text-xs text-amber-300 animate-in fade-in duration-200">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle size={16} className="text-amber-400 shrink-0" />
                  <span className="leading-tight text-[11px]">{lookupPosError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsSearchClientInline(false);
                    setClientForm({ name: "", docNumber: searchClientQuery.replace(/\D/g, ""), phone: "" });
                    setIsAddClientModalOpen(true);
                  }}
                  className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold rounded-lg shrink-0 text-[10px] cursor-pointer"
                >
                  Registrar
                </button>
              </div>
            )}

            {/* Asignar directamente el texto ingresado como nombre de cliente (Opcional sin DNI/RUC) */}
            {searchClientQuery.trim() !== "" && (
              <button
                type="button"
                onClick={() => {
                  setCustomerName(searchClientQuery.trim());
                  setAssignedClientDoc(null);
                  setIsSearchClientInline(false);
                  showToast("success", `Cliente establecido como: "${searchClientQuery.trim()}"`);
                }}
                className="w-full py-2 px-3 bg-stone-900 hover:bg-stone-850 border border-amber-500/40 rounded-xl text-left flex items-center justify-between text-xs transition cursor-pointer text-amber-300 shadow-sm"
              >
                <div className="flex items-center gap-2 truncate min-w-0">
                  <User size={13} className="text-amber-400 shrink-0" />
                  <span className="truncate">Usar <strong>"{searchClientQuery.trim()}"</strong> como cliente</span>
                </div>
                <span className="text-[10px] font-bold text-amber-400 underline shrink-0 ml-1">Asignar</span>
              </button>
            )}

            {/* Clientes Locales Filtrados (Exacto a Imagen 2) */}
            {!isLookingUpPosClient && !lookupPosData && filteredLocalClients.length > 0 && (
              <div className="space-y-1.5 flex-1 overflow-y-auto pr-1">
                <p className="text-[11px] text-stone-400 font-medium px-1">
                  {filteredLocalClients.length} {filteredLocalClients.length === 1 ? "cliente encontrado" : "clientes encontrados"}
                </p>
                {filteredLocalClients.map((c) => (
                  <div
                    key={c.docNumber + c.name}
                    onClick={() => handleAssignClient(c)}
                    className="p-2.5 bg-stone-950 hover:bg-stone-800/80 border border-stone-800 hover:border-stone-700 rounded-xl flex items-center justify-between gap-2.5 cursor-pointer transition group"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 text-xs">
                        {c.docType === "ruc" ? <Building2 size={14} /> : <User size={14} />}
                      </div>
                      <div className="truncate">
                        <p className="text-xs font-bold text-white uppercase truncate group-hover:text-amber-300 transition-colors">
                          {c.name}
                        </p>
                        <p className="text-[10px] text-stone-400 font-mono">
                          {c.docType.toUpperCase()}: {c.docNumber}
                        </p>
                        <p className="text-[9px] text-stone-500">0 compras • S/0.00 gastado</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-amber-400 group-hover:text-amber-300 hover:underline shrink-0">
                      Asignar
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Botón Principal: Crear Nuevo Cliente */}
            <button
              type="button"
              onClick={() => {
                setIsSearchClientInline(false);
                setClientForm({ name: "", docNumber: searchClientQuery.replace(/\D/g, ""), phone: "" });
                setIsAddClientModalOpen(true);
              }}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow-md shadow-amber-500/20 active:scale-[0.99] cursor-pointer mt-auto"
            >
              <Plus size={15} />
              <span>Crear Nuevo Cliente</span>
            </button>

            {/* Continuar sin cliente */}
            <button
              type="button"
              onClick={() => {
                setCustomerName("Cliente General");
                setAssignedClientDoc(null);
                setDocType("NTV");
                setIsSearchClientInline(false);
              }}
              className="block w-full text-center text-xs text-stone-400 hover:text-stone-200 font-medium hover:underline cursor-pointer pt-0.5"
            >
              Continuar sin cliente
            </button>
            </div>
          </div>
        ) : (
          <>
            {/* Cart Items List (Scrollable) */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-stone-500">
              <ShoppingBag size={40} className="stroke-1 mb-2 text-stone-700" />
              <p className="text-xs font-semibold text-stone-400">Comanda vacía</p>
              <p className="text-[11px] text-stone-600 mt-0.5">
                Haz clic en cualquier platillo del menú para agregarlo.
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const itemSubtotal = item.product.price * item.quantity;
              const isHighlight = recentlyAddedId === item.product.id;

              return (
                <div
                  id={`pos-cart-item-${item.product.id}`}
                  key={item.product.id}
                  className={`px-3 py-2 rounded-xl border transition-all duration-200 flex items-center justify-between gap-2.5 ${
                    isHighlight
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

        {/* Summary Details & Promos */}
        {cart.length > 0 && (
          <div className="px-3.5 pt-2 pb-1 border-t border-stone-800/60 bg-stone-950/30">
            {/* Units counter matching screenshot */}
            <p className="text-[11px] text-rose-400 text-center font-medium">
              {totalUnits} unidade{totalUnits > 1 ? "s" : ""} • {totalDifferent} producto{totalDifferent > 1 ? "s" : ""} diferente{totalDifferent > 1 ? "s" : ""}
            </p>

            {/* Notes / Promo Toggle Button */}
            <button
              onClick={() => setShowNotes(!showNotes)}
              className="mt-1.5 w-full py-1 text-[11px] text-stone-400 hover:text-stone-200 border border-dashed border-stone-800 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              <Gift size={13} className="text-amber-400" />
              <span>{orderNotes ? "Nota de cocina agregada" : "Promociones y Notas de Cocina"}</span>
            </button>

            {showNotes && (
              <div className="mt-2 animate-in fade-in">
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ej: Sin cebolla, cremas aparte, bien dorado..."
                  className="w-full px-3 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50"
                />
              </div>
            )}
          </div>
        )}
      </>
    )}

        {/* Payment & Checkout Section (Bottom - Selector limpio sin botones redundantes) */}
        <div className="p-3.5 bg-stone-950 border-t border-stone-800 space-y-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {!isCashOpen && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center justify-between gap-3 text-rose-300 text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-semibold leading-tight">
                  Caja Cerrada: Requiere apertura de turno para procesar cobros y ventas.
                </span>
              </div>
              <button
                type="button"
                onClick={() => router.push("/admin/cashier")}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] rounded-lg shrink-0 transition-colors cursor-pointer"
              >
                Abrir Caja
              </button>
            </div>
          )}

          {/* Grid de 2 Columnas: Detalle de Pago (Izquierda) + Total y Acciones (Derecha) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-start">
            {/* COLUMNA IZQUIERDA: Selector Dropdown + Inputs de Pago */}
            <div className="space-y-2">
              {/* Dropup de Método Activo (Se abre HACIA ARRIBA con logos PNG reales) */}
              <div className="relative" ref={paymentDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsPaymentDropdownOpen((prev) => !prev)}
                  className={`w-full py-2 px-3 bg-stone-900 border rounded-xl text-xs font-bold text-white flex items-center justify-between cursor-pointer focus:outline-none transition-all shadow-inner ${
                    isPaymentDropdownOpen
                      ? "border-amber-500/80 ring-1 ring-amber-500/40"
                      : paymentMethod === "Mixto"
                      ? "border-amber-500 ring-1 ring-amber-500/50"
                      : "border-stone-800 hover:border-stone-700"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {availablePaymentOptions.find((o) => o.id === paymentMethod)?.renderIcon() ||
                      PAYMENT_OPTIONS.find((o) => o.id === paymentMethod)?.renderIcon()}
                    <span className="truncate">
                      {availablePaymentOptions.find((o) => o.id === paymentMethod)?.name || paymentMethod}
                    </span>
                  </div>
                  {isPaymentDropdownOpen ? (
                    <ChevronDown size={14} className="text-stone-400 shrink-0" />
                  ) : (
                    <ChevronUp size={14} className="text-stone-400 shrink-0" />
                  )}
                </button>

                {/* Menú Flotante que se abre HACIA ARRIBA */}
                {isPaymentDropdownOpen && (
                  <div className="absolute bottom-full mb-1.5 left-0 w-full bg-stone-900/98 border border-stone-700 rounded-2xl shadow-2xl p-1.5 z-50 backdrop-blur-md space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
                    <p className="text-[10px] font-bold text-stone-500 uppercase px-2.5 py-1">
                      Método de Pago
                    </p>
                    {availablePaymentOptions.map((option) => {
                      const isSelected = paymentMethod === option.id;
                      return (
                        <div
                          key={option.id}
                          onClick={() => {
                            selectPaymentMethod(option.id);
                            setIsPaymentDropdownOpen(false);
                          }}
                          className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between cursor-pointer transition text-xs font-bold ${
                            isSelected
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-xs"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            {option.renderIcon()}
                            <span>{option.name}</span>
                          </div>
                          {isSelected && <Check size={14} className="text-amber-400 shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Si es Efectivo: [ Monto ] [ Exacto ] Billetes rápidos y estado de vuelto/faltante */}
              {paymentMethod === "Efectivo" && (
                <div className={`p-2.5 rounded-xl border space-y-2 transition-all ${
                  isCashInsufficient
                    ? "bg-rose-950/30 border-rose-500/60 ring-1 ring-rose-500/30"
                    : isCashMissing
                    ? "bg-stone-900/80 border-amber-500/30"
                    : "bg-stone-900/80 border-emerald-500/40"
                }`}>
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1 min-w-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500 font-mono text-xs">
                        S/
                      </span>
                      <input
                        type="number"
                        step="0.10"
                        min="0"
                        value={cashReceived}
                        onChange={(e) => setCashReceived(e.target.value)}
                        onFocus={(e) => {
                          if (parseFloat(cashReceived) === total || cashReceived === "0" || cashReceived === "0.00") {
                            setCashReceived("");
                          } else {
                            e.target.select();
                          }
                        }}
                        onClick={() => {
                          if (parseFloat(cashReceived) === total) {
                            setCashReceived("");
                          }
                        }}
                        placeholder="0.00"
                        className={`w-full pl-7 pr-2.5 py-1.5 bg-stone-950 border rounded-lg text-white font-mono text-xs text-right focus:outline-none ${
                          isCashInsufficient
                            ? "border-rose-500 focus:border-rose-400"
                            : isCashMissing
                            ? "border-stone-800 focus:border-amber-500"
                            : "border-emerald-500/50 focus:border-emerald-400"
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSetExactCash}
                      className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-[10px] text-amber-300 font-bold rounded-lg border border-stone-700 shrink-0 cursor-pointer"
                      title="Cobrar monto exacto"
                    >
                      Exacto
                    </button>
                  </div>

                  {/* Sugerencias de billetes rápidos */}
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[10px] text-stone-500">Billetes:</span>
                    {[10, 20, 50, 100]
                      .filter((b) => b >= total)
                      .slice(0, 3)
                      .map((bill) => (
                        <button
                          key={bill}
                          type="button"
                          onClick={() => setCashReceived(bill.toFixed(2))}
                          className="px-2 py-0.5 rounded bg-stone-950 hover:bg-stone-800 text-stone-300 hover:text-amber-400 text-[10px] font-mono border border-stone-800 cursor-pointer"
                        >
                          S/{bill}
                        </button>
                      ))}
                  </div>

                  {/* Estado del pago en efectivo: Falta / Vuelto */}
                  <div className="flex items-center justify-between text-xs px-1 pt-1 border-t border-stone-800/60">
                    <span className="text-stone-400">
                      {isCashMissing
                        ? "Estado:"
                        : isCashInsufficient
                        ? "Faltan para cobrar:"
                        : "Vuelto a entregar:"}
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        isCashMissing
                          ? "text-amber-400 text-[11px]"
                          : isCashInsufficient
                          ? "text-rose-400 font-black"
                          : "text-emerald-400 font-black"
                      }`}
                    >
                      {isCashMissing
                        ? "Ingresa efectivo recibido"
                        : isCashInsufficient
                        ? `Faltan S/ ${(total - cashNum).toFixed(2)}`
                        : `S/ ${vuelto.toFixed(2)}`}
                    </span>
                  </div>
                </div>
              )}

              {/* Si es Mixto: Exacto a Imagen 2 */}
              {paymentMethod === "Mixto" && (
                <div className="bg-stone-900/90 p-3 rounded-2xl border border-amber-500/30 space-y-2.5 shadow-lg">
                  <div className="text-xs font-bold text-white flex items-center justify-between">
                    <span>Distribución del pago (Total: S/{total.toFixed(2)})</span>
                  </div>

                  {/* Filas de Pago Mixto */}
                  <div className="space-y-1.5">
                    {mixedLines.map((line) => (
                      <div key={line.id} className="flex items-center gap-1.5">
                        <select
                          value={line.method}
                          onChange={(e) => updateMixedLineMethod(line.id, e.target.value as any)}
                          className="flex-1 min-w-0 bg-stone-950 border border-stone-800 rounded-xl px-2 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500 font-medium"
                        >
                          <option value="Efectivo">Efectivo</option>
                          <option value="Yape">Yape</option>
                          <option value="Plin">Plin</option>
                          <option value="Tarjeta">Tarjeta (POS)</option>
                          <option value="Transferencia">Transferencia</option>
                        </select>

                        <div className="relative w-24 shrink-0">
                          <input
                            type="number"
                            step="0.10"
                            min="0"
                            value={line.amountRaw !== undefined ? line.amountRaw : line.amount === 0 ? "" : line.amount}
                            onChange={(e) => updateMixedLineAmount(line.id, e.target.value)}
                            placeholder="0.00"
                            className="w-full px-2 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white font-mono text-right focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        {mixedLines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeMixedLine(line.id)}
                            className="p-1.5 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
                            title="Eliminar fila"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Botones de Reparto Rápido */}
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={handleSetAllCash}
                      className="py-1 px-1 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-[10px] font-bold text-stone-300 transition-colors text-center cursor-pointer"
                    >
                      Todo Efectivo
                    </button>
                    <button
                      type="button"
                      onClick={handleSetAllDigital}
                      className="py-1 px-1 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-[10px] font-bold text-stone-300 transition-colors text-center cursor-pointer"
                    >
                      Todo Digital
                    </button>
                    <button
                      type="button"
                      onClick={handleSetFiftyFifty}
                      className="py-1 px-1 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-[10px] font-bold text-stone-300 transition-colors text-center cursor-pointer"
                    >
                      50/50
                    </button>
                  </div>

                  {/* Botón Agregar Fila */}
                  <button
                    type="button"
                    onClick={addMixedLine}
                    className="w-full py-1.5 bg-stone-950 hover:bg-stone-800 border border-stone-800 text-stone-300 hover:text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Agregar</span>
                  </button>

                  {/* Resumen y Diferencia */}
                  <div className="pt-2 border-t border-stone-800/80 space-y-1 text-xs">
                    <div className="flex justify-between text-stone-400">
                      <span>Total a pagar:</span>
                      <span className="font-mono font-bold text-white">S/{total.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-stone-400">
                      <span>Total ingresado:</span>
                      <span className="font-mono font-bold text-white">S/{mixedTotalEntered.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-rose-400">
                      <span>Diferencia:</span>
                      <span className="font-mono">S/{Math.abs(mixedDifference).toFixed(2)}</span>
                    </div>
                    {Math.abs(mixedDifference) > 0.01 && (
                      <p className="text-[11px] text-rose-400 font-medium leading-tight pt-1">
                        El total de los pagos ({mixedTotalEntered.toFixed(2)}) no coincide con el total de la venta ({total.toFixed(2)})
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Si es Yape / Plin / Tarjeta / Transferencia */}
              {["Yape", "Plin", "Tarjeta", "Transferencia"].includes(paymentMethod) && (
                <div className="bg-stone-900/80 p-2.5 rounded-xl border border-stone-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-stone-400 font-medium">Nro. de Operación:</span>
                    <input
                      type="text"
                      value={referenceCode}
                      onChange={(e) => setReferenceCode(e.target.value)}
                      placeholder="Opcional"
                      className="w-28 px-2 py-1 bg-stone-950 border border-stone-800 rounded-lg text-white font-mono text-xs text-right focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* COLUMNA DERECHA: Total + Consumo Personal + Acciones */}
            <div className="space-y-2">
              {/* Total display */}
              <div className="flex items-baseline justify-between pt-0.5">
                <span className="text-xs font-bold text-stone-400">Total</span>
                <span className="text-lg font-black text-white font-mono tracking-tight">S/{total.toFixed(2)}</span>
              </div>

              {/* Consumo de personal checkbox */}
              <div className="space-y-1 pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer text-[11px] text-stone-400">
                  <input
                    type="checkbox"
                    checked={isStaffConsumption}
                    onChange={(e) => setIsStaffConsumption(e.target.checked)}
                    className="rounded bg-stone-900 border-stone-700 text-amber-500 focus:ring-0 cursor-pointer"
                  />
                  <span className={isStaffConsumption ? "font-bold text-amber-400" : ""}>
                    Consumo de personal (Descuento 100%)
                  </span>
                </label>

                {isStaffConsumption && (
                  <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10.5px] font-bold flex items-center justify-between animate-in fade-in">
                    <span>Cuenta fijada en S/0.00</span>
                    <button
                      type="button"
                      onClick={() => setIsStaffConsumption(false)}
                      className="text-[10px] text-white hover:text-amber-200 underline cursor-pointer"
                    >
                      Cobrar normal
                    </button>
                  </div>
                )}
              </div>

              {/* Botones: Pausar y Enviar KDS / Reserva */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handlePauseOrder}
                  disabled={cart.length === 0}
                  className="py-2 px-2 bg-stone-900 hover:bg-stone-800 text-stone-300 disabled:opacity-50 border border-stone-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <Pause size={12} className="text-amber-400" />
                  <span>Pausar</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleProcessOrder(false)}
                  disabled={cart.length === 0 || submitting}
                  className="py-2 px-2 bg-stone-900 hover:bg-stone-800 text-stone-300 disabled:opacity-50 border border-stone-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <FileText size={12} className="text-sky-400" />
                  <span>Enviar KDS</span>
                </button>
              </div>

              {/* Botón Venta Rápida (1 Clic) - Visible solo si está habilitado en configuración */}
              {paymentConfig.allowFastSale && (
                <button
                  type="button"
                  onClick={() => {
                    if (!isCashOpen) {
                      showToast("error", "La caja está cerrada. Debes abrir turno de caja para procesar ventas.");
                      return;
                    }
                    if (paymentMethod === "Efectivo") {
                      const parsedCash = parseFloat(cashReceived) || 0;
                      if (!cashReceived.trim() || parsedCash <= 0) {
                        showToast("error", "Ingresa con cuánto paga en efectivo o presiona 'Exacto'.");
                        return;
                      }
                      if (parsedCash < total) {
                        const missing = (total - parsedCash).toFixed(2);
                        showToast("error", `Efectivo insuficiente: Faltan S/ ${missing} para completar el cobro.`);
                        return;
                      }
                    }
                    handleProcessOrder(true);
                  }}
                  disabled={!isCashOpen || cart.length === 0 || submitting || (paymentMethod === "Mixto" && Math.abs(mixedDifference) > 0.01)}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-[0.99] cursor-pointer ${
                    !isCashOpen
                      ? "bg-stone-800 text-stone-500 border border-stone-700/60 cursor-not-allowed opacity-60"
                      : paymentMethod === "Mixto" && Math.abs(mixedDifference) > 0.01
                      ? "bg-stone-800 text-stone-500 border border-stone-700/60 cursor-not-allowed"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20"
                  }`}
                >
                  <Zap size={13} className="fill-current" />
                  <span>Venta Rápida</span>
                </button>
              )}

              {/* Botón Principal: Cobrar S/XX.XX • DocType */}
              <button
                type="button"
                onClick={async () => {
                  if (!isCashOpen) {
                    showToast("error", "No se puede cobrar porque la caja está cerrada. Por favor apertura un turno.");
                    return;
                  }
                  if (paymentMethod === "Efectivo") {
                    const parsedCash = parseFloat(cashReceived) || 0;
                    if (!cashReceived.trim() || parsedCash <= 0) {
                      showToast("error", "Ingresa con cuánto paga el cliente en efectivo (o presiona 'Exacto').");
                      return;
                    }
                    if (parsedCash < total) {
                      const missing = (total - parsedCash).toFixed(2);
                      showToast("error", `Monto insuficiente: El cliente entregó S/ ${parsedCash.toFixed(2)} de un total de S/ ${total.toFixed(2)} (Faltan S/ ${missing}).`);
                      return;
                    }
                  }

                  if (paymentMethod === "Mixto" && Math.abs(mixedDifference) > 0.01) {
                    showToast("error", `La distribución del pago mixto (S/${mixedTotalEntered.toFixed(2)}) no coincide con el total (S/${total.toFixed(2)}).`);
                    return;
                  }

                  // Si el comprobante requiere datos fiscales obligatorios que aún no se ingresaron (SUNAT)
                  const needsFiscalData = hasBillingPermission && (
                    (docType === "FACTURA" && (!assignedClientDoc?.number || assignedClientDoc.number.length !== 11)) ||
                    (docType === "BOLETA" && total > 700 && (!assignedClientDoc?.number || assignedClientDoc.number.length !== 8))
                  );

                  if (needsFiscalData) {
                    setIsPaymentModalOpen(true);
                  } else {
                    // En el POS el cajero ya seleccionó el método de pago en el sidebar.
                    // Procesa directamente y abre de inmediato el ticket emitido.
                    await handleProcessOrder(false);
                  }
                }}
                disabled={!isCashOpen || cart.length === 0 || submitting}
                className={`w-full py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg active:scale-[0.99] cursor-pointer ${
                  !isCashOpen
                    ? "bg-stone-800 text-stone-500 border border-stone-700/60 cursor-not-allowed opacity-60"
                    : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-black shadow-amber-500/25"
                }`}
              >
                <Receipt size={14} className={!isCashOpen ? "text-stone-500" : "text-black"} />
                <span>
                  Cobrar S/{total.toFixed(2)} • {docType === "NTV" ? "NTV" : docType === "BOLETA" ? "BOL" : docType === "FACTURA" ? "FAC" : "COT"}
                </span>
              </button>

              {mobileCartOpen && (
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  className="w-full py-2 rounded-xl bg-stone-850 hover:bg-stone-800 text-stone-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-stone-800"
                >
                  <ArrowLeft size={13} />
                  <span>Seguir Agregando Productos</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* --- MOBILE FLOATING BAR (When on small screens) --- */}
      {/* ============================================================== */}
      {cart.length > 0 && !mobileCartOpen && (
        <div className="lg:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-40">
          <button
            onClick={() => setMobileCartOpen(true)}
            className="w-full py-3.5 px-4 bg-amber-500 text-black font-bold rounded-2xl flex items-center justify-between shadow-2xl shadow-black/80 active:scale-95 transition-all"
          >
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-black text-amber-400 text-xs flex items-center justify-center font-extrabold">
                {totalUnits}
              </span>
              <span className="text-xs">Ver Comanda</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono font-extrabold">S/{total.toFixed(2)}</span>
              <ArrowRight size={16} />
            </div>
          </button>
        </div>
      )}


      {/* ============================================================== */}
      {/* --- MODAL: AGREGAR CLIENTE --- */}
      {/* ============================================================== */}
      {isAddClientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-sm p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <UserPlus size={16} className="text-amber-400" />
                <span>Registrar Cliente</span>
              </h3>
              <button
                onClick={() => setIsAddClientModalOpen(false)}
                className="text-stone-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  DNI (8 dígitos) o RUC (11 dígitos)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={clientForm.docNumber}
                    onChange={(e) => setClientForm({ ...clientForm, docNumber: e.target.value.replace(/\D/g, "") })}
                    maxLength={11}
                    placeholder="Ej. 72345678 / 20601234567"
                    className="flex-1 px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500/50 font-mono"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const clean = clientForm.docNumber.trim();
                      if (clean.length === 8 || clean.length === 11) {
                        const type = clean.length === 11 ? "ruc" : "dni";
                        const res = await lookupPosClient(type, clean);
                        if (res && res.name) {
                          setClientForm((prev) => ({ ...prev, name: res.name }));
                          setDocType(type === "ruc" ? "FACTURA" : "BOLETA");
                          showToast("success", `Datos encontrados: ${res.name}`);
                        }
                      }
                    }}
                    disabled={isLookingUpPosClient || (clientForm.docNumber.length !== 8 && clientForm.docNumber.length !== 11)}
                    className="px-3 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-bold text-xs rounded-xl flex items-center gap-1 shrink-0 cursor-pointer transition-all"
                  >
                    {isLookingUpPosClient ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
                    <span>Consultar</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Nombre completo / Razón Social *
                </label>
                <input
                  type="text"
                  value={clientForm.name}
                  onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                  placeholder="Ej: Inversiones Los Andes S.A.C."
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">Teléfono (WhatsApp)</label>
                <input
                  type="text"
                  value={clientForm.phone}
                  onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                  placeholder="999 888 777"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500/50"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddClientModalOpen(false)}
                className="px-3 py-2 text-xs font-semibold text-stone-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (clientForm.name.trim()) {
                    handleAssignClient({
                      name: clientForm.name.trim(),
                      number: clientForm.docNumber.trim(),
                      type: clientForm.docNumber.length === 11 ? "ruc" : "dni",
                      phone: clientForm.phone.trim(),
                    });
                    setIsAddClientModalOpen(false);
                  }
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl"
              >
                Guardar Cliente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* --- MODAL: COMANDAS EN PAUSA --- */}
      {/* ============================================================== */}
      {isPausedOrdersModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-lg p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Pause size={16} className="text-amber-400" />
                <span>Comandas en Pausa ({Object.keys(pausedOrders).length})</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsPausedOrdersModalOpen(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto">
              {Object.keys(pausedOrders).length === 0 ? (
                <div className="p-6 text-center text-stone-500 text-xs">
                  No hay comandas en pausa actualmente.
                </div>
              ) : (
                Object.entries(pausedOrders).map(([id, data]: [string, any]) => {
                  const itemsCount = data.cart?.reduce((acc: number, it: any) => acc + (it.quantity || 1), 0) || data.cart?.length || 0;
                  const orderTotal = data.total !== undefined
                    ? Number(data.total)
                    : data.cart?.reduce((s: number, i: any) => s + (i.product?.price || 0) * (i.quantity || 1), 0) || 0;

                  const isMesa = data.orderType === "mesa" || (data.tableNumber && !data.orderType);
                  const isDelivery = data.orderType === "delivery";
                  const typeLabel = isMesa
                    ? `Mesa ${data.tableNumber || id}`
                    : isDelivery
                    ? "Contraentrega"
                    : "Para Llevar";

                  return (
                    <div
                      key={id}
                      className="p-3 bg-stone-950 rounded-2xl border border-stone-800 flex items-center justify-between hover:border-amber-500/50 transition-colors gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border ${
                              isMesa
                                ? "bg-orange-500/15 border-orange-500/40 text-orange-400"
                                : isDelivery
                                ? "bg-purple-500/15 border-purple-500/40 text-purple-400"
                                : "bg-amber-500/15 border-amber-500/40 text-amber-400"
                            }`}
                          >
                            {typeLabel}
                          </span>
                          <span className="font-bold text-white text-xs truncate">
                            {data.customer || "Cliente sin registrar"}
                          </span>
                        </div>
                        <span className="text-[11px] text-stone-400 block">
                          {itemsCount} platillo{itemsCount !== 1 ? "s" : ""} • <strong className="text-stone-200">S/ {orderTotal.toFixed(2)}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeletePausedOrder(id)}
                          className="p-2 bg-stone-900 hover:bg-rose-500/20 text-stone-400 hover:text-rose-400 rounded-xl transition cursor-pointer border border-stone-800"
                          title="Descartar comanda pausada"
                        >
                          <Trash2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResumeOrder(id)}
                          className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 active:scale-95 text-black font-bold text-xs rounded-xl transition cursor-pointer shadow-sm"
                        >
                          Reanudar
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* --- MODAL: MESAS & CUENTAS POR COBRAR --- */}
      {/* ============================================================== */}
      {isPendingTablesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-2xl p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-stone-800 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                  <Grid2X2 size={17} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Mesas y Cuentas por Cobrar</span>
                    {pendingOrders.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-extrabold">
                        {pendingOrders.length} {pendingOrders.length === 1 ? "pendiente" : "pendientes"}
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    Gestiona pedidos abiertos en salón o asigna mesa a la venta actual
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fetchPendingOrders()}
                  disabled={loadingPendingOrders}
                  className="p-2 text-stone-400 hover:text-white rounded-xl hover:bg-stone-800 transition"
                  title="Actualizar cuentas"
                >
                  <RefreshCw size={15} className={loadingPendingOrders ? "animate-spin text-amber-400" : ""} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPendingTablesModalOpen(false)}
                  className="p-2 text-stone-400 hover:text-white rounded-xl hover:bg-stone-800 transition"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* Modal Tabs */}
            <div className="flex items-center gap-2 bg-stone-950 p-1 rounded-2xl border border-stone-800/80 shrink-0">
              <button
                type="button"
                onClick={() => setPendingTablesTab("cuentas")}
                className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  pendingTablesTab === "cuentas"
                    ? "bg-amber-500 text-black shadow-sm"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <Zap size={13} className={pendingTablesTab === "cuentas" ? "fill-black" : ""} />
                <span>Cuentas por Cobrar ({pendingOrders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingTablesTab("mesas")}
                className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  pendingTablesTab === "mesas"
                    ? "bg-amber-500 text-black shadow-sm"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <UtensilsCrossed size={13} />
                <span>Salón / Asignar Mesa</span>
              </button>
            </div>

            {/* Modal Tab Content */}
            <div className="flex-1 overflow-y-auto pr-1">
              {pendingTablesTab === "cuentas" ? (
                loadingPendingOrders ? (
                  <div className="flex flex-col items-center justify-center py-12 text-stone-400 gap-2">
                    <Loader2 size={24} className="animate-spin text-amber-400" />
                    <span className="text-xs">Consultando cuentas de salón...</span>
                  </div>
                ) : pendingOrders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                      <Check size={24} strokeWidth={2.5} />
                    </div>
                    <div className="font-bold text-white text-sm">¡Todas las cuentas al día!</div>
                    <p className="text-xs text-stone-400 max-w-sm">
                      No hay pedidos con pago pendiente en salón. Puedes iniciar una nueva venta directa o seleccionar una mesa.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingOrders.map((order) => {
                      const isCurrent = assignedPendingOrderId === order.id;
                      const orderMesa = order.table_number || "S/N";
                      const totalFormatted = Number(order.total || 0).toFixed(2);
                      const itemsList = order.items || [];

                      return (
                        <div
                          key={order.id}
                          className={`p-3.5 bg-stone-950 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isCurrent
                              ? "border-amber-500/70 bg-amber-500/5 ring-1 ring-amber-500/30"
                              : "border-stone-800/80 hover:border-stone-700"
                          }`}
                        >
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-400 text-xs font-black border border-amber-500/30">
                                {order.order_type === "llevar"
                                  ? "Para Llevar"
                                  : order.order_type === "delivery"
                                  ? "Contraentrega"
                                  : `Mesa ${orderMesa}`}
                              </span>
                              <span className="text-xs font-bold text-white truncate max-w-[200px]">
                                {order.customer_name || "Cliente salón"}
                              </span>
                              {order.waiter_name && (
                                <span className="text-[10px] text-stone-400 bg-stone-800/70 px-2 py-0.5 rounded-md">
                                  Mozo: {order.waiter_name}
                                </span>
                              )}
                              {isCurrent && (
                                <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/30">
                                  ● En caja ahora
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] text-stone-400 flex flex-wrap gap-1 items-center">
                              <span className="font-semibold text-stone-300">{itemsList.length} items:</span>
                              {itemsList.slice(0, 3).map((it: any, idx: number) => (
                                <span key={idx} className="text-stone-300">
                                  {it.quantity}x {it.title}
                                  {idx < Math.min(itemsList.length - 1, 2) ? "," : ""}
                                </span>
                              ))}
                              {itemsList.length > 3 && (
                                <span className="text-amber-400/90 font-medium">
                                  +{itemsList.length - 3} más
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-800">
                            <div className="text-left sm:text-right">
                              <div className="text-sm font-black text-white">
                                S/ {totalFormatted}
                              </div>
                              <div className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">
                                {order.payment_status === "unpaid" ? "Por Cobrar" : order.payment_status}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleLoadPendingOrder(order)}
                              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                            >
                              <Zap size={14} className="fill-black" />
                              <span>Cargar a Caja</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                /* Tab 2: Matriz de Mesas */
                <div className="space-y-3">
                  <p className="text-xs text-stone-400">
                    Selecciona una mesa para cambiar la asignación de la venta en curso o abrir una nueva comanda:
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {effectiveTables.map((table) => {
                      const mesaNum = String(table.number);
                      const activeOrder = pendingOrders.find(
                        (o) => String(o.table_number) === mesaNum
                      );
                      const isSelected = orderType === "mesa" && String(tableNumber) === mesaNum;

                      return (
                        <button
                          key={table.id || mesaNum}
                          type="button"
                          onClick={() => {
                            if (activeOrder) {
                              handleLoadPendingOrder(activeOrder);
                            } else {
                              setTableNumber(mesaNum);
                              setOrderType("mesa");
                              setIsPendingTablesModalOpen(false);
                              showToast("success", `${table.label || `Mesa ${mesaNum}`} seleccionada.`);
                            }
                          }}
                          className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-1 min-h-[82px] ${
                            isSelected
                              ? "bg-amber-500/20 border-amber-500 text-white ring-2 ring-amber-500/40"
                              : activeOrder
                              ? "bg-amber-950/20 border-amber-600/50 hover:border-amber-500 text-white"
                              : "bg-stone-950 border-stone-800 hover:border-stone-700 text-stone-300"
                          }`}
                        >
                          <div className="font-black text-sm">{table.label || `Mesa ${mesaNum}`}</div>
                          {table.zone && table.zone !== "Salón Principal" && (
                            <span className="text-[9px] text-stone-500 font-medium truncate block max-w-full">
                              {table.zone}
                            </span>
                          )}
                          {activeOrder ? (
                            <div className="space-y-0.5">
                              <span className="inline-block px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-400 text-[9px] font-bold">
                                Ocupada
                              </span>
                              <div className="text-[10px] font-extrabold text-white">
                                S/ {Number(activeOrder.total || 0).toFixed(2)}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-block px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                              Libre
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* --- MODAL: PROCESAR VENTA / COBRO DE CAJA --- */}
      {/* ============================================================== */}
      <ProcessPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        total={total}
        subtotal={subtotal}
        orderTitle={orderType === "mesa" ? `Mesa ${tableNumber}` : "Venta en Caja"}
        customerName={customerName}
        hasBillingPermission={hasBillingPermission}
        initialCustomerDoc={assignedClientDoc}
        initialDocType={docType}
        initialPaymentMethod={paymentMethod}
        lockPaymentMethod={true}
        items={cart.map((i) => ({
          name: i.product.title,
          price: i.product.price,
          quantity: i.quantity,
        }))}
        isSubmitting={submitting}
        onConfirm={async (data) => {
          await handleProcessOrder(false, {
            paymentMethod: data.paymentMethod as PaymentMethod,
            docType: data.docType,
            cashReceived: data.cashReceived,
            vuelto: data.vuelto,
            customerName: data.customerDoc?.name,
            customerDoc: data.customerDoc,
            referenceCode: data.referenceCode,
            issuedInvoice: data.issuedInvoice,
          });
          setIsPaymentModalOpen(false);
        }}
      />

      {/* ============================================================== */}
      {/* --- MODAL: COMPROBANTE / TICKET POS EMITIDO --- */}
      {/* ============================================================== */}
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
                    ¡Comprobante Emitido con Éxito!
                  </h3>
                  <p className="text-[11px] sm:text-xs text-amber-400 font-semibold truncate">
                    {restaurantName || "Mi Restaurante"}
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
                    restaurantName: restaurantName || "Komi Restobar",
                    tableNumber: lastCompletedOrder.table_number,
                    orderType: lastCompletedOrder.order_type,
                    customerName: lastCompletedOrder.customer_name,
                    customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
                    customerDoc: lastCompletedOrder.customer_doc,
                    docType: lastCompletedOrder.doc_type,
                    paymentMethod: lastCompletedOrder.payment_method,
                    createdAt: lastCompletedOrder.created_at,
                    items: lastCompletedOrder.items,
                    total: (lastCompletedOrder.total && Number(lastCompletedOrder.total) > 0)
                      ? Number(lastCompletedOrder.total)
                      : ((lastCompletedOrder.items || []).reduce((acc: number, it: any) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0) + (Number(lastCompletedOrder.takeaway_charge) || 0)),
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
                    restaurantName: restaurantName || "Komi Restobar",
                    tableNumber: lastCompletedOrder.table_number,
                    orderType: lastCompletedOrder.order_type,
                    customerName: lastCompletedOrder.customer_name,
                    customerPhone: receiptWhatsAppPhone || lastCompletedOrder.customer_phone,
                    customerDoc: lastCompletedOrder.customer_doc,
                    docType: lastCompletedOrder.doc_type,
                    paymentMethod: lastCompletedOrder.payment_method,
                    createdAt: lastCompletedOrder.created_at,
                    items: lastCompletedOrder.items,
                    total: (lastCompletedOrder.total && Number(lastCompletedOrder.total) > 0) ? Number(lastCompletedOrder.total) : 0,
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
