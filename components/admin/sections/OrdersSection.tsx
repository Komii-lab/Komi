"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  History,
  Search,
  Filter,
  RotateCcw,
  ShoppingBag,
  CookingPot,
  Calendar,
  Eye,
  Receipt,
  Copy,
  Check,
  Undo2,
  DollarSign,
  Package,
  QrCode,
  CreditCard,
  Banknote,
  Wallet,
  Smartphone,
  X,
  Printer,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  ChevronDown,
  Archive,
  MoreVertical,
  Download,
  Camera,
  MessageCircle,
  FileText,
  Maximize2,
} from "lucide-react";
import ProcessPaymentModal from "@/components/pos/ProcessPaymentModal";
import RealisticThermalTicket from "@/components/pos/RealisticThermalTicket";
import { useAuthStore } from "@/lib/stores/auth";
import { broadcastRestaurantEvent } from "@/lib/realtime/restaurant-realtime";
import {
  shareTicketImageOrWhatsApp,
  copyTicketImageToClipboard,
  shareTicketPdfNative,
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

interface OrderItem {
  product_id?: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
}

interface Order {
  id: string;
  waiter_id?: string;
  waiter_name?: string;
  table_number?: string | null;
  order_type?: "mesa" | "llevar" | "delivery";
  items: OrderItem[];
  subtotal: number;
  takeaway_charge?: number;
  total: number;
  status: string;
  payment_method?: string | null;
  payment_status: string;
  archived?: boolean;
  created_at: string;
  updated_at?: string;
  customer_name?: string;
  customer_phone?: string;
  customer_doc?: string;
  doc_type?: string;
  notes?: string;
  refund_reason?: string;
}

// Generador de número de 6 dígitos consistente
function getOrderNumber(order: Order): string {
  // Si el id tiene números, extraer 6 dígitos
  const digits = order.id.replace(/\D/g, "");
  if (digits.length >= 6) return digits.slice(-6);
  // Si no, hash simple del UUID
  let hash = 0;
  for (let i = 0; i < order.id.length; i++) {
    hash = (hash << 5) - hash + order.id.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash % 900000 + 100000).toString();
}

// Transacciones demo iniciales si no hay en la base de datos
const DEMO_ORDERS: Order[] = [
  {
    id: "ord_830965",
    customer_name: "Cliente sin registrar",
    table_number: "4",
    order_type: "mesa",
    waiter_name: "Marlon Pecho",
    items: [{ title: "Agua Cielo 2.5 lt", quantity: 1, price: 4.00 }],
    subtotal: 4.00,
    total: 4.00,
    status: "completed",
    payment_method: "Efectivo",
    payment_status: "paid",
    created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: "ord_910428",
    customer_name: "Cajero 1",
    table_number: null,
    order_type: "llevar",
    waiter_name: "Cajero Principal",
    items: [{ title: "Papitas Lays Clásicas", quantity: 1, price: 4.00 }],
    subtotal: 4.00,
    total: 4.00,
    status: "completed",
    payment_method: "Efectivo",
    payment_status: "paid",
    created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: "ord_582673",
    customer_name: "Cliente sin registrar",
    table_number: "2",
    order_type: "mesa",
    waiter_name: "Cajero Principal",
    items: [{ title: "Cuates picante", quantity: 2, price: 2.00 }],
    subtotal: 4.00,
    total: 4.00,
    status: "completed",
    payment_method: "Efectivo",
    payment_status: "paid",
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
  {
    id: "ord_520351",
    customer_name: "Cliente sin registrar",
    table_number: "6",
    order_type: "mesa",
    waiter_name: "Marlon Pecho",
    items: [{ title: "Carapulcra con Sopa Seca", quantity: 1, price: 15.00 }],
    subtotal: 15.00,
    total: 15.00,
    status: "completed",
    payment_method: "Efectivo",
    payment_status: "paid",
    created_at: new Date(Date.now() - 3600000 * 48).toISOString(),
  },
  {
    id: "ord_517823",
    customer_name: "Cliente sin registrar",
    table_number: "1",
    order_type: "mesa",
    waiter_name: "Marlon Pecho",
    items: [{ title: "Salchipapas Especial", quantity: 1, price: 16.20 }],
    subtotal: 16.20,
    total: 16.20,
    status: "completed",
    payment_method: "Efectivo",
    payment_status: "paid",
    created_at: new Date(Date.now() - 3600000 * 72).toISOString(),
  },
  {
    id: "ord_711554",
    customer_name: "Cliente sin registrar",
    table_number: "8",
    order_type: "mesa",
    waiter_name: "Marlon Pecho",
    items: [
      { title: "Carapulcra con Sopa Seca Familiar", quantity: 4, price: 45.00 },
      { title: "Jarra Chicha Morada", quantity: 2, price: 18.00 },
      { title: "Salchibroster", quantity: 1, price: 16.00 }
    ],
    subtotal: 232.00,
    total: 232.00,
    status: "completed",
    payment_method: "Mixto",
    payment_status: "paid",
    created_at: new Date(Date.now() - 3600000 * 120).toISOString(),
  }
];

export interface AdminOrdersSectionProps {
  onOpenYape?: () => void;
  showNavButtons?: boolean;
  title?: string;
  subtitle?: string;
  onlyCurrentUser?: boolean;
  hideFinancials?: boolean;
}

export default function AdminOrdersSection({
  onOpenYape,
  showNavButtons = false,
  title,
  subtitle,
  onlyCurrentUser,
  hideFinancials,
}: AdminOrdersSectionProps) {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "admin" || user?.role === "owner";
  const isChef = user?.role === "chef";
  const shouldHideFinancials = hideFinancials ?? isChef;
  // Si onlyCurrentUser no fue especificado, es true para meseros/cajeros/personal y false para admin, dueño y cocinero
  const filterByCurrentUser = onlyCurrentUser !== undefined ? onlyCurrentUser : (!isAdmin && !isChef);

  const defaultTitle = filterByCurrentUser ? "Historial de Mis Ventas" : "Historial de Transacciones";
  const defaultSubtitle = filterByCurrentUser
    ? "Visualiza y gestiona únicamente las ventas y pedidos realizados en tu turno."
    : "Gestiona todas las ventas realizadas: busca, filtra, ve detalles y procesa devoluciones.";

  const effectiveTitle = title || defaultTitle;
  const effectiveSubtitle = subtitle || defaultSubtitle;

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [selectedMethod, setSelectedMethod] = useState("all");
  const [sortBy, setSortBy] = useState<"recent" | "oldest" | "highest" | "lowest">("recent");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [archiveFilter, setArchiveFilter] = useState<"all" | "active" | "archived">("all");
  const [updatingArchiveId, setUpdatingArchiveId] = useState<string | null>(null);
  const [showKpis, setShowKpis] = useState(false);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

  const singleBranchLabel = useMemo(() => {
    const name = (user?.restaurantName || "").trim();
    return name || "Sucursal Principal";
  }, [user?.restaurantName]);

  const isOrderArchived = useCallback((order: Order) => {
    return Boolean(order.archived || order.status === "completed");
  }, []);

  // Modales
  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState("Cliente solicitó cancelación");
  const [processingRefund, setProcessingRefund] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [receiptPhone, setReceiptPhone] = useState("");
  const [isWhatsAppSectionOpen, setIsWhatsAppSectionOpen] = useState(false);
  const [isExpandedPreviewOpen, setIsExpandedPreviewOpen] = useState(false);
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);
  const [printerStatus, setPrinterStatus] = useState(() => getPrinterConnectionStatus());
  const [isSharingReceipt, setIsSharingReceipt] = useState(false);
  const [receiptFeedback, setReceiptFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (receiptOrder) {
      setReceiptPhone(receiptOrder.customer_phone || "");
      setReceiptFeedback(null);
    }
  }, [receiptOrder]);

  // Configuración del negocio para comprobantes / tickets
  const [restaurantSettings, setRestaurantSettings] = useState<{
    name?: string;
    ruc?: string;
    description?: string;
    address?: string;
    phone?: string;
    logo_url?: string;
    ticket_footer?: string;
    ticket_legal?: string;
  }>({
    name: user?.restaurantName || "Mi Restaurante",
    ruc: "",
    description: "",
    address: "",
    ticket_footer: "¡GRACIAS POR SU PREFERENCIA! VUELVA PRONTO.",
    ticket_legal: "Comprobante sin valor tributario",
  });

  useEffect(() => {
    const tenantTarget = user?.storeSlug || user?.restaurantId || user?.accountId;
    const isQueBravazo = tenantTarget === "quebravazo" || tenantTarget === "acc_que_bravazo";
    try {
      const localKey = tenantTarget ? `restaurant_settings_${tenantTarget}` : "restaurant_settings";
      const local = tenantTarget
        ? localStorage.getItem(localKey) || (isQueBravazo ? localStorage.getItem("restaurant_settings") : null)
        : (isQueBravazo ? localStorage.getItem("restaurant_settings") : null);
      if (local) {
        const parsed = JSON.parse(local);
        setRestaurantSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch {}

    const slugQuery = tenantTarget ? `&slug=${encodeURIComponent(tenantTarget)}` : "";
    fetch(`/api/admin/settings?key=restaurant_settings${slugQuery}`, {
      headers: tenantTarget ? { "x-restaurant-id": tenantTarget } : {}
    })
      .then((r) => r.json())
      .then((res) => {
        if (res?.value) {
          setRestaurantSettings((prev) => ({ ...prev, ...res.value }));
        }
      })
      .catch(() => {});
  }, [user]);

  // Carga de órdenes con filtrado estricto por usuario para mesero/cajero
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      let url = "/api/admin/orders";
      const params = new URLSearchParams();
      if (filterByCurrentUser && user) {
        if (user.uid) params.set("waiter_id", user.uid);
        if (user.name) params.set("waiter_name", user.name);
      }
      const rawTenant = user?.storeSlug || user?.restaurantId || user?.accountId;
      const slugAliases: Record<string, string> = {
        'acc_el_bajonero': 'el-bajonero',
        'acc_arrecife_marino': 'el-arrecife',
        'acc_rincon_criollo': 'el-rincon-criollo',
        'acc_que_bravazo': 'quebravazo',
      };
      const tenantTarget = rawTenant ? (slugAliases[rawTenant] || rawTenant.replace(/^acc_/, '').replace(/_/g, '-')) : '';

      if (tenantTarget) {
        params.set("slug", tenantTarget);
      }
      const queryStr = params.toString();
      if (queryStr) url += `?${queryStr}`;

      const res = await fetch(url, {
        headers: tenantTarget ? { "x-restaurant-id": tenantTarget } : {}
      });
      const json = await res.json();
      const list: Order[] = json.data || [];

      let finalOrders: Order[] = [];

      if (filterByCurrentUser && user) {
        // Filtrar exclusivamente los pedidos creados por este usuario
        finalOrders = list.filter((order: Order) => {
          const matchId = order.waiter_id && (order.waiter_id === user.uid || order.waiter_id === (user as any).id);
          const matchName = user.name && order.waiter_name && order.waiter_name.toLowerCase().trim() === user.name.toLowerCase().trim();
          const matchEmail = user.email && order.waiter_name && order.waiter_name.toLowerCase().trim() === user.email.toLowerCase().trim();
          return Boolean(matchId || matchName || matchEmail);
        });
      } else {
        // Modo Admin / Dueño: ve todos los pedidos del negocio
        if (list.length > 0) {
          finalOrders = list;
        } else {
          // Solo mostrar DEMO_ORDERS si el usuario pertenece estrictamente a Que Bravazo
          const isExplicitlyOther =
            (user?.restaurantId && !['acc_que_bravazo', 'quebravazo', '00000000-0000-4000-a000-000000000001'].includes(user.restaurantId)) ||
            (user?.storeSlug && user.storeSlug !== 'quebravazo') ||
            (user?.accountId && !['acc_que_bravazo', 'quebravazo'].includes(user.accountId)) ||
            (user?.restaurantName && !user.restaurantName.toLowerCase().includes('bravazo')) ||
            (user?.email && !user.email.toLowerCase().includes('quebravazo') && !user.email.toLowerCase().includes('marlonpecho'));

          const isQueBravazo = !isExplicitlyOther && (user?.restaurantId === 'acc_que_bravazo' || user?.restaurantId === 'quebravazo' || user?.storeSlug === 'quebravazo' || !user?.restaurantId);
          finalOrders = isQueBravazo ? DEMO_ORDERS : [];
        }
      }

      setOrders(finalOrders);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [filterByCurrentUser, user]);

  const handlePrintTicket = () => {
    // iOS Safari / modo app (standalone) bloquea window.open y no tiene window.print:
    // se usa la ventana emergente cuando es posible y se avisa en caso contrario.
    const isIOS = typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isStandalone =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(display-mode: standalone)").matches ||
        (window.navigator as any)?.standalone === true);
    const el = document.getElementById("ticket-pos-print");
    if (!el) {
      window.print();
      return;
    }
    try {
      const win = window.open("", "_blank", "width=380,height=600");
      if (!win) {
        if (isIOS || isStandalone) {
          alert("En iPhone usa Safari y el botón Compartir > Imprimir para imprimir el ticket.");
        } else {
          window.print();
        }
        return;
      }
    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Ticket POS</title>
          <style>
            @page { margin: 0; size: 80mm auto; }
            body { font-family: monospace; font-size: 11px; margin: 0; padding: 12px; color: #000; background: #fff; }
            .text-center { text-align: center; }
            .uppercase { text-transform: uppercase; }
            .font-extrabold { font-weight: 800; }
            .font-bold { font-weight: 700; }
            .flex { display: flex; justify-content: space-between; }
            .border-t { border-top: 1px dashed #666; margin: 6px 0; }
          </style>
        </head>
        <body>
          ${el.innerHTML}
          <script>
            window.onload = function() {
              window.focus();
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    win.document.close();
    } catch {
      window.print();
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Limpiar filtros
  const handleClearFilters = () => {
    setSearchTerm("");
    setSelectedBranch("all");
    setSelectedMethod("all");
    setSortBy("recent");
    setDateFrom("");
    setDateTo("");
    setArchiveFilter("all");
  };

  // Conteo reactivo de comandas activas vs archivadas
  const archiveCounts = useMemo(() => {
    let active = 0;
    let archived = 0;
    orders.forEach((o) => {
      if (isOrderArchived(o)) {
        archived++;
      } else {
        active++;
      }
    });
    return { all: orders.length, active, archived };
  }, [orders, isOrderArchived]);

  // Filtrado y ordenamiento reactivo
  const filteredOrders = useMemo(() => {
    return orders
      .filter((order) => {
        // Búsqueda por número, cliente, mesero o plato
        const q = searchTerm.toLowerCase().trim();
        const orderNum = getOrderNumber(order);
        const matchSearch = q === "" ||
          orderNum.includes(q) ||
          order.id.toLowerCase().includes(q) ||
          (order.customer_name && order.customer_name.toLowerCase().includes(q)) ||
          (order.waiter_name && order.waiter_name.toLowerCase().includes(q)) ||
          (order.table_number && order.table_number.toLowerCase().includes(q)) ||
          order.items?.some((i) => i.title.toLowerCase().includes(q));

        // Filtro por tipo/sucursal
        const matchBranch = selectedBranch === "all" ||
          (selectedBranch === "mesa" && order.order_type === "mesa") ||
          (selectedBranch === "llevar" && order.order_type === "llevar") ||
          (selectedBranch === "delivery" && order.order_type === "delivery");

        // Filtro por método de pago
        const pm = (order.payment_method || "efectivo").toLowerCase();
        const matchMethod = selectedMethod === "all" || pm === selectedMethod.toLowerCase();

        // Filtro por rango de fechas
        let matchDate = true;
        if (dateFrom) {
          const from = new Date(dateFrom);
          from.setHours(0, 0, 0, 0);
          matchDate = matchDate && new Date(order.created_at) >= from;
        }
        if (dateTo) {
          const to = new Date(dateTo);
          to.setHours(23, 59, 59, 999);
          matchDate = matchDate && new Date(order.created_at) <= to;
        }

        // Filtro por archivo (comandas activas vs archivadas)
        const isArchived = isOrderArchived(order);
        const matchArchive =
          archiveFilter === "all" ||
          (archiveFilter === "active" && !isArchived) ||
          (archiveFilter === "archived" && isArchived);

        return matchSearch && matchBranch && matchMethod && matchDate && matchArchive;
      })
      .sort((a, b) => {
        if (sortBy === "recent") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (sortBy === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (sortBy === "highest") return b.total - a.total;
        if (sortBy === "lowest") return a.total - b.total;
        return 0;
      });
  }, [orders, searchTerm, selectedBranch, selectedMethod, sortBy, dateFrom, dateTo, archiveFilter, isOrderArchived]);

  // Cálculos para KPIs superiores
  const stats = useMemo(() => {
    const count = filteredOrders.length;
    const totalRevenue = filteredOrders
      .filter((o) => o.status !== "refunded" && o.status !== "cancelled")
      .reduce((acc, o) => acc + (o.total || 0), 0);
    const totalProductsSold = filteredOrders
      .filter((o) => o.status !== "refunded" && o.status !== "cancelled")
      .reduce((acc, o) => acc + (o.items?.reduce((s, i) => s + (i.quantity || 1), 0) || 0), 0);

    return { count, totalRevenue, totalProductsSold };
  }, [filteredOrders]);

  // Copiar resumen de la transacción
  const handleCopyTransaction = (order: Order) => {
    const num = getOrderNumber(order);
    const client = order.customer_name || (order.order_type === "mesa" ? `Mesa ${order.table_number || "?"}` : "Cliente");
    const date = new Date(order.created_at).toLocaleDateString("es-PE");
    const text = `Transacción #${num} | ${client} | S/ ${order.total.toFixed(2)} | ${order.payment_method || "Efectivo"} | ${date}`;
    navigator.clipboard.writeText(text);
    setCopiedId(order.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Procesar Devolución / Anulación
  const handleConfirmRefund = async () => {
    if (!refundOrder) return;
    setProcessingRefund(true);
    try {
      const refundNote = `${refundOrder.notes || ""} [Devolución: ${refundReason}]`.trim();

      // Las órdenes demo (id ord_*) no existen en la BD: aplicar solo cambio local
      const isDemoOrder = refundOrder.id.startsWith("ord_");
      if (!isDemoOrder) {
        const res = await fetch(`/api/waiter/orders/${refundOrder.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "refunded",
            payment_status: "refunded",
            notes: refundNote,
            refund_reason: refundReason,
          }),
        });

        if (!res.ok) {
          let serverMsg = "";
          try {
            const errJson = await res.json();
            serverMsg = errJson?.error ? `: ${errJson.error}` : "";
          } catch {}
          throw new Error(`HTTP ${res.status}${serverMsg}`);
        }
      }

      // Actualizar estado local
      setOrders((prev) =>
        prev.map((o) =>
          o.id === refundOrder.id
            ? { ...o, status: "refunded", payment_status: "refunded", notes: refundNote, refund_reason: refundReason }
            : o
        )
      );
      setRefundOrder(null);
    } catch (err) {
      console.error("Error al procesar la devolución:", err);
      alert("Error al procesar la devolución. Si el problema persiste, ejecuta la migración sql/migration_order_refunds.sql en Supabase.");
    } finally {
      setProcessingRefund(false);
    }
  };

  // Archivar o Desarchivar / Reactivar comanda de Cocina (KDS)
  const handleToggleArchiveOrder = async (order: Order, targetArchived: boolean) => {
    setUpdatingArchiveId(order.id);
    try {
      const newStatus = targetArchived ? "completed" : "served";
      const res = await fetch(`/api/waiter/orders/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          archived: targetArchived,
          status: newStatus,
        }),
      });

      if (!res.ok) throw new Error();

      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, archived: targetArchived, status: newStatus }
            : o
        )
      );

      setViewingOrder((prev) =>
        prev && prev.id === order.id
          ? { ...prev, archived: targetArchived, status: newStatus }
          : prev
      );

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_new_order_created"));
      }

      const tenantTarget = user?.storeSlug || user?.restaurantId || user?.accountId || "";
      broadcastRestaurantEvent(tenantTarget, "order_status_updated", {
        orderId: order.id,
        status: newStatus,
        archived: targetArchived,
      });
    } catch {
      alert("Error al actualizar estado de la comanda");
    } finally {
      setUpdatingArchiveId(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Botones de acceso rápido (sin repetir título que ya está en el header) */}
      {showNavButtons && (
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/waiter"
            className="flex items-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md shadow-emerald-600/20 active:scale-95"
            title="Abrir Comandero / Punto de Venta"
          >
            <ShoppingBag size={16} />
            <span>Punto de Venta (POS)</span>
          </Link>

          <Link
            href="/chef"
            className="flex items-center gap-2 px-3.5 py-2.5 bg-orange-600/90 hover:bg-orange-500 text-white rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md shadow-orange-600/20 active:scale-95"
            title="Abrir Pantalla KDS de Cocina"
          >
            <CookingPot size={16} />
            <span>Cocina (KDS)</span>
          </Link>

          {onOpenYape && (
            <button
              type="button"
              onClick={onOpenYape}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-800 rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer"
            >
              <Smartphone size={16} className="text-sky-400" />
              <span>Configurar Yape</span>
            </button>
          )}
        </div>
      )}

      {/* 2. Filtros y Búsqueda (1 sola fila compacta en desktop, 2 filas en móvil) */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3 sm:p-3.5 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          {/* Buscador + acciones rápidas en móvil */}
          <div className="flex items-center gap-2 lg:flex-1 lg:min-w-[220px]">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar transacciones..."
                className="w-full pl-9 pr-3 py-2 h-[40px] bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>

            {/* En móvil, los botones de Limpiar y Resumen van junto al buscador */}
            <div className="flex items-center gap-2 lg:hidden shrink-0">
              <button
                type="button"
                onClick={handleClearFilters}
                title="Limpiar filtros"
                aria-label="Limpiar filtros"
                className="w-[40px] h-[40px] rounded-xl border bg-stone-950 hover:bg-stone-800 border-stone-800 text-stone-300 hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <RotateCcw size={15} />
              </button>

              <button
                type="button"
                onClick={() => setShowKpis((prev) => !prev)}
                aria-expanded={showKpis}
                title={showKpis ? "Ocultar resumen de ventas" : "Ver transacciones, ventas y productos"}
                aria-label="Mostrar u ocultar resumen de ventas"
                className={`w-[40px] h-[40px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  showKpis
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                    : "bg-stone-950 hover:bg-stone-800 border-stone-800 text-stone-300 hover:text-white"
                }`}
              >
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${showKpis ? "rotate-180" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* Selectores y Fechas */}
          <div className="grid grid-cols-2 lg:flex lg:items-center gap-2 shrink-0">
            <div className="relative min-w-0 lg:w-40 xl:w-44">
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                aria-label="Sucursal"
                className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-stone-300 focus:outline-none focus:border-amber-500 transition-colors appearance-none cursor-pointer h-[40px] pr-7 truncate"
              >
                <option value="all">{singleBranchLabel}</option>
                <option value="mesa">Salón / Mesas</option>
                <option value="llevar">Para Llevar</option>
                <option value="delivery">Delivery Online</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative min-w-0 lg:w-32 xl:w-36">
              <select
                value={selectedMethod}
                onChange={(e) => setSelectedMethod(e.target.value)}
                aria-label="Métodos"
                className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-stone-300 focus:outline-none focus:border-amber-500 transition-colors appearance-none cursor-pointer h-[40px] pr-7 truncate"
              >
                <option value="all">Métodos</option>
                <option value="efectivo">Efectivo</option>
                <option value="yape">Yape</option>
                <option value="plin">Plin</option>
                <option value="tarjeta">Tarjeta</option>
                <option value="mixto">Mixto</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative min-w-0 lg:w-36">
              <Calendar className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full pl-8 pr-2 py-2 h-[40px] bg-stone-950 border border-stone-800 rounded-xl text-xs text-stone-300 focus:outline-none focus:border-amber-500 transition-colors [color-scheme:dark]"
              />
            </div>

            <div className="relative min-w-0 lg:w-36">
              <Calendar className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full pl-8 pr-2 py-2 h-[40px] bg-stone-950 border border-stone-800 rounded-xl text-xs text-stone-300 focus:outline-none focus:border-amber-500 transition-colors [color-scheme:dark]"
              />
            </div>
          </div>

          {/* En desktop, Limpiar y Flecha KPIs van al final de la misma fila */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClearFilters}
              title="Limpiar filtros"
              aria-label="Limpiar filtros"
              className="w-[40px] h-[40px] rounded-xl border bg-stone-950 hover:bg-stone-800 border-stone-800 text-stone-300 hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <RotateCcw size={15} />
            </button>

            <button
              type="button"
              onClick={() => setShowKpis((prev) => !prev)}
              aria-expanded={showKpis}
              title={showKpis ? "Ocultar resumen de ventas" : "Ver transacciones, ventas y productos"}
              aria-label="Mostrar u ocultar resumen de ventas"
              className={`w-[40px] h-[40px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                showKpis
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                  : "bg-stone-950 hover:bg-stone-800 border-stone-800 text-stone-300 hover:text-white"
              }`}
            >
              <ChevronDown
                size={16}
                className={`transition-transform duration-200 ${showKpis ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Tarjetas KPI (DESPACHOS / VENTAS / PLATOS — visibles solo al desplegar) */}
      {showKpis && (
      <div className={`grid grid-cols-1 ${shouldHideFinancials ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"} gap-3 sm:gap-4 animate-in fade-in slide-in-from-top-2 duration-150`}>
        {/* TRANSACCIONES / DESPACHOS */}
        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-md">
          <div>
            <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
              {isChef ? "COMANDAS ATENDIDAS" : "TRANSACCIONES"}
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-orange-400 mt-1">
              {stats.count}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {isChef ? "Despachadas con éxito" : "Encontradas"}
            </p>
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-orange-400 flex items-center justify-center">
            {isChef ? <CookingPot size={20} /> : <History size={20} />}
          </div>
        </div>

        {/* VENTAS (Oculto para el Cocinero) */}
        {!shouldHideFinancials && (
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-md">
            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">VENTAS</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-400 mt-1">
                S/{stats.totalRevenue.toFixed(2)}
              </p>
              <p className="text-xs text-stone-500 mt-0.5">Total facturado</p>
            </div>
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-lg">
              $
            </div>
          </div>
        )}

        {/* PRODUCTOS / PLATILLOS */}
        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-md">
          <div>
            <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
              {isChef ? "PLATILLOS DESPACHADOS" : "PRODUCTOS VENDIDOS"}
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-amber-400 mt-1">
              {stats.totalProductsSold}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {isChef ? "Porciones elaboradas" : "Total unidades"}
            </p>
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
            <Package size={20} />
          </div>
        </div>
      </div>
      )}

      {/* 3.5. Filtro de Pestañas: Todos / Activos / Archivados */}
      <div className="bg-stone-900/90 border border-stone-800 p-2 sm:px-3 sm:py-2 rounded-2xl flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div className="grid grid-cols-3 md:flex md:items-center gap-1.5">
          <button
            type="button"
            onClick={() => setArchiveFilter("all")}
            className={`min-w-0 w-full md:w-auto px-2 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              archiveFilter === "all"
                ? "bg-amber-500 text-stone-950 shadow-sm shadow-amber-500/20"
                : "bg-stone-950 text-stone-400 hover:text-white hover:bg-stone-800"
            }`}
          >
            <span className="truncate">Todos</span>
            <span className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] ${archiveFilter === "all" ? "bg-black/20 text-black font-black" : "bg-stone-800 text-stone-300"}`}>
              {archiveCounts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setArchiveFilter("active")}
            className={`min-w-0 w-full md:w-auto px-2 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              archiveFilter === "active"
                ? "bg-amber-500 text-stone-950 shadow-sm shadow-amber-500/20"
                : "bg-stone-950 text-stone-400 hover:text-white hover:bg-stone-800"
            }`}
          >
            <CookingPot size={13} className="shrink-0" />
            <span className="truncate sm:hidden">Activos</span>
            <span className="truncate hidden sm:inline">Activos en Cocina / Sala</span>
            <span className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] ${archiveFilter === "active" ? "bg-black/20 text-black font-black" : "bg-stone-800 text-stone-300"}`}>
              {archiveCounts.active}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setArchiveFilter("archived")}
            className={`min-w-0 w-full md:w-auto px-2 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              archiveFilter === "archived"
                ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                : "bg-stone-950 text-stone-400 hover:text-white hover:bg-stone-800"
            }`}
          >
            <Archive size={13} className="shrink-0" />
            <span className="truncate sm:hidden">Archivados</span>
            <span className="truncate hidden sm:inline">Archivados / Despachados</span>
            <span className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] ${archiveFilter === "archived" ? "bg-white/20 text-white font-black" : "bg-purple-500/20 text-purple-300"}`}>
              {archiveCounts.archived}
            </span>
          </button>
        </div>

        <div className="text-[11px] text-stone-400 text-center md:text-right md:pr-1 font-medium">
          {archiveFilter === "archived"
            ? "Mostrando comandas archivadas o finalizadas de cocina"
            : archiveFilter === "active"
            ? "Mostrando comandas vivas en cocina y salón"
            : "Mostrando todas las comandas"}
        </div>
      </div>

      {/* 4. Tabla de Transacciones (Desktop >= 768px) */}
      <div className="hidden md:block bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-stone-800 bg-stone-950/70 text-stone-400 font-semibold">
                <th className="px-4 py-3.5">Número</th>
                <th className="px-4 py-3.5">Cliente</th>
                <th className="px-4 py-3.5">Total</th>
                <th className="px-4 py-3.5">Método</th>
                <th className="px-4 py-3.5">Fecha</th>
                <th className="px-4 py-3.5">Estado (Pago / Cocina)</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-stone-500">
                    <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Cargando transacciones...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-stone-500">
                    <p className="text-sm font-medium">No se encontraron transacciones con los filtros seleccionados.</p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const orderNum = getOrderNumber(order);
                  const isRefunded = order.status === "refunded" || order.payment_status === "refunded";
                  const isPaid = order.payment_status === "paid" || order.status === "completed" || order.status === "paid";
                  const isArchived = isOrderArchived(order);
                  const method = (order.payment_method || "Efectivo").toLowerCase();

                  // Nombre del cliente
                  const customerDisplay =
                    order.customer_name ||
                    (order.order_type === "mesa"
                      ? `Mesa ${order.table_number || "?"}`
                      : order.waiter_name || "Cliente sin registrar");

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-stone-800/40 transition-colors group"
                    >
                      {/* Número */}
                      <td className="px-4 py-3.5 font-mono text-white font-bold">
                        #{orderNum}
                      </td>

                      {/* Cliente */}
                      <td className="px-4 py-3.5 text-stone-300 font-medium max-w-[180px] truncate">
                        {customerDisplay}
                      </td>

                      {/* Total */}
                      <td className="px-4 py-3.5 font-bold text-white whitespace-nowrap">
                        S/{order.total.toFixed(2)}
                      </td>

                      {/* Método */}
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                            method === "yape"
                              ? "bg-purple-500/10 text-purple-400 border border-purple-500/20"
                              : method === "plin"
                              ? "bg-teal-500/10 text-teal-400 border border-teal-500/20"
                              : method === "tarjeta"
                              ? "bg-violet-500/10 text-violet-400 border border-violet-500/20"
                              : method === "mixto"
                              ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                              : "bg-stone-800 text-stone-300 border border-stone-700"
                          }`}
                        >
                          {method === "yape" && <Image src="/icono-yape.png" alt="Yape" width={13} height={13} className="w-3.5 h-3.5 object-contain shrink-0" />}
                          {method === "plin" && <Image src="/icono-plin.png" alt="Plin" width={13} height={13} className="w-3.5 h-3.5 object-contain shrink-0" />}
                          {method === "tarjeta" && <CreditCard size={11} />}
                          {method === "efectivo" && <Banknote size={11} />}
                          {method === "mixto" && <Wallet size={11} />}
                          {order.payment_method || "Efectivo"}
                        </span>
                      </td>

                      {/* Fecha */}
                      <td className="px-4 py-3.5 text-stone-400 whitespace-nowrap">
                        {new Date(order.created_at).toLocaleDateString("es-PE", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric"
                        })}
                      </td>

                      {/* Estado (Pago / Cocina) */}
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1 items-start">
                          {isRefunded ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/25">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                              Devolución
                            </span>
                          ) : isPaid ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              Cobrado (Pagado)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                              Por Cobrar (Caja)
                            </span>
                          )}

                          {isArchived ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                              <Archive size={11} />
                              Archivado de Cocina
                            </span>
                          ) : order.status === "served" ? (
                            <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              Cocina: Despachado
                            </span>
                          ) : order.status === "preparing" ? (
                            <span className="text-[10px] font-semibold text-amber-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                              Cocina: En preparación
                            </span>
                          ) : order.status === "cancelled" ? (
                            <span className="text-[10px] text-rose-400">
                              Comanda cancelada
                            </span>
                          ) : (
                            <span className="text-[10px] text-stone-500">
                              Cocina: En cola
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Botones de Acción (2 principales + menú de 3 puntitos) */}
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5 relative">
                          {!isPaid && !isRefunded ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setPayingOrder(order);
                                }}
                                title="Cobrar pedido pendiente"
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors shadow-sm shadow-emerald-600/25 cursor-pointer whitespace-nowrap"
                              >
                                <DollarSign size={13} />
                                <span>Cobrar</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setRefundOrder(order);
                                }}
                                title="Procesar devolución"
                                className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors shadow-sm shadow-rose-600/25 cursor-pointer whitespace-nowrap"
                              >
                                <Undo2 size={13} />
                                <span>Devolución</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setViewingOrder(order);
                                }}
                                title="Ver detalles de la orden"
                                className="px-3 py-1.5 rounded-xl border border-stone-800 hover:border-stone-700 bg-stone-950/80 hover:bg-stone-800 text-stone-200 hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Eye size={13} />
                                <span>Ver</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setReceiptOrder(order);
                                }}
                                title="Ver e imprimir ticket POS"
                                className="px-3 py-1.5 rounded-xl border border-stone-800 hover:border-stone-700 bg-stone-950/80 hover:bg-stone-800 text-stone-200 hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Receipt size={13} />
                                <span>Recibo</span>
                              </button>
                            </>
                          )}

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenActionMenuId((prev) =>
                                  prev === `dt_${order.id}` ? null : `dt_${order.id}`
                                )
                              }
                              aria-expanded={openActionMenuId === `dt_${order.id}`}
                              aria-label="Más acciones"
                              title="Más acciones"
                              className={`w-8 h-8 rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                openActionMenuId === `dt_${order.id}`
                                  ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                                  : "bg-stone-950/80 hover:bg-stone-800 border-stone-800 text-stone-300 hover:text-white"
                              }`}
                            >
                              <MoreVertical size={15} />
                            </button>

                            {openActionMenuId === `dt_${order.id}` && (
                              <>
                                <div
                                  className="fixed inset-0 z-30"
                                  onClick={() => setOpenActionMenuId(null)}
                                />
                                <div className="absolute right-0 top-full mt-1.5 w-44 rounded-2xl bg-stone-900 border border-stone-700/80 shadow-2xl p-1.5 z-40 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-150">
                                  {!isPaid && !isRefunded ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          setViewingOrder(order);
                                        }}
                                        className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-stone-200 hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Eye size={13} className="text-stone-400" />
                                        <span>Ver detalle</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          setReceiptOrder(order);
                                        }}
                                        className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-stone-200 hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Receipt size={13} className="text-stone-400" />
                                        <span>Recibo</span>
                                      </button>
                                    </>
                                  ) : (
                                    !isRefunded && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          setRefundOrder(order);
                                        }}
                                        className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Undo2 size={13} />
                                        <span>Devolución</span>
                                      </button>
                                    )
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      handleCopyTransaction(order);
                                    }}
                                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-stone-200 hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    {copiedId === order.id ? (
                                      <>
                                        <Check size={13} className="text-emerald-400" />
                                        <span className="text-emerald-400">Copiado</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={13} className="text-stone-400" />
                                        <span>Copiar resumen</span>
                                      </>
                                    )}
                                  </button>

                                  {isArchived ? (
                                    <button
                                      type="button"
                                      disabled={updatingArchiveId === order.id}
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        handleToggleArchiveOrder(order, false);
                                      }}
                                      className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-purple-300 hover:bg-purple-500/15 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                    >
                                      <RotateCcw size={13} />
                                      <span>Reactivar (KDS)</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={updatingArchiveId === order.id}
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        handleToggleArchiveOrder(order, true);
                                      }}
                                      className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-stone-300 hover:bg-stone-800 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                    >
                                      <Archive size={13} className="text-stone-400" />
                                      <span>Archivar</span>
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Tarjetas de Transacciones (Móvil < 768px) */}
      <div className="block md:hidden space-y-3">
        {loading ? (
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-8 text-center text-stone-500">
            <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Cargando transacciones...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-8 text-center text-stone-500">
            <p className="text-sm font-medium">No se encontraron transacciones con los filtros seleccionados.</p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const orderNum = getOrderNumber(order);
            const isRefunded = order.status === "refunded" || order.payment_status === "refunded";
            const isPaid = order.payment_status === "paid" || order.status === "completed" || order.status === "paid";
            const isArchived = isOrderArchived(order);
            const method = (order.payment_method || "Efectivo").toLowerCase();

            const customerDisplay =
              order.customer_name ||
              (order.order_type === "mesa"
                ? `Mesa ${order.table_number || "?"}`
                : order.waiter_name || "Cliente sin registrar");

            return (
              <div
                key={order.id}
                className="bg-stone-900 border border-stone-800/90 rounded-2xl p-4 shadow-sm space-y-3"
              >
                {/* Cabecera Móvil: #Orden, Fecha y Estado */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-white font-black text-sm">#{orderNum}</span>
                    <span className="text-stone-400 text-xs">
                      {new Date(order.created_at).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit" })}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    {isRefunded ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/25">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                        Devolución
                      </span>
                    ) : isPaid ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Cobrado (Pagado)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        Por Cobrar (Caja)
                      </span>
                    )}

                    {isArchived ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        <Archive size={11} />
                        Archivado Cocina
                      </span>
                    ) : order.status === "served" ? (
                      <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Cocina: Despachado
                      </span>
                    ) : order.status === "preparing" ? (
                      <span className="text-[10px] font-semibold text-amber-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        Cocina: En preparación
                      </span>
                    ) : order.status === "cancelled" ? (
                      <span className="text-[10px] text-rose-400">
                        Cancelada
                      </span>
                    ) : (
                      <span className="text-[10px] text-stone-500">
                        Cocina: En cola
                      </span>
                    )}
                  </div>
                </div>

                {/* Cliente / Canal y Total */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-800/50">
                  <div className="min-w-0">
                    <span className="text-xs text-stone-400 block">Cliente / Canal</span>
                    <span className="text-sm font-semibold text-stone-200 truncate block">
                      {customerDisplay}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs text-stone-400 block">Monto Total</span>
                    <span className="text-base font-black text-amber-400 font-mono">
                      S/{order.total.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Método de pago */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                      method === "yape"
                        ? "bg-purple-500/10 text-purple-400 border border-purple-500/20"
                        : method === "plin"
                        ? "bg-teal-500/10 text-teal-400 border border-teal-500/20"
                        : method === "tarjeta"
                        ? "bg-violet-500/10 text-violet-400 border border-violet-500/20"
                        : method === "mixto"
                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                        : "bg-stone-800 text-stone-300 border border-stone-700"
                    }`}
                  >
                    {method === "yape" && <Image src="/icono-yape.png" alt="Yape" width={13} height={13} className="w-3.5 h-3.5 object-contain shrink-0" />}
                    {method === "plin" && <Image src="/icono-plin.png" alt="Plin" width={13} height={13} className="w-3.5 h-3.5 object-contain shrink-0" />}
                    {method === "tarjeta" && <CreditCard size={11} />}
                    {method === "efectivo" && <Banknote size={11} />}
                    {method === "mixto" && <Wallet size={11} />}
                    {order.payment_method || "Efectivo"}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleCopyTransaction(order)}
                    className="p-1 text-stone-400 hover:text-white transition-colors cursor-pointer"
                    title="Copiar transacción"
                  >
                    {copiedId === order.id ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  </button>
                </div>

                {/* Botones de acción móviles: 2 botones principales + menú de 3 puntitos */}
                <div className="flex items-center gap-2 pt-2 border-t border-stone-800/60 relative">
                  {!isPaid && !isRefunded ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionMenuId(null);
                          setPayingOrder(order);
                        }}
                        className="flex-1 py-2 px-3 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <DollarSign size={13} />
                        <span>Cobrar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionMenuId(null);
                          setRefundOrder(order);
                        }}
                        className="flex-1 py-2 px-3 min-h-[42px] rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Undo2 size={13} />
                        <span>Devolución</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionMenuId(null);
                          setViewingOrder(order);
                        }}
                        className="flex-1 py-2 px-3 min-h-[42px] rounded-xl border border-stone-800 bg-stone-950/80 hover:bg-stone-800 text-stone-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Eye size={13} />
                        <span>Ver</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionMenuId(null);
                          setReceiptOrder(order);
                        }}
                        className="flex-1 py-2 px-3 min-h-[42px] rounded-xl border border-stone-800 bg-stone-950/80 hover:bg-stone-800 text-stone-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Receipt size={13} />
                        <span>Recibo</span>
                      </button>
                    </>
                  )}

                  {/* Botón de 3 puntitos para las demás acciones */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenActionMenuId((prev) => (prev === order.id ? null : order.id))
                      }
                      aria-expanded={openActionMenuId === order.id}
                      aria-label="Más acciones"
                      title="Más acciones"
                      className={`w-[42px] h-[42px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                        openActionMenuId === order.id
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                          : "bg-stone-950/80 hover:bg-stone-800 border-stone-800 text-stone-300 hover:text-white"
                      }`}
                    >
                      <MoreVertical size={16} />
                    </button>

                    {openActionMenuId === order.id && (
                      <>
                        <div
                          className="fixed inset-0 z-30"
                          onClick={() => setOpenActionMenuId(null)}
                        />
                        <div className="absolute right-0 bottom-full mb-2 w-44 rounded-2xl bg-stone-900 border border-stone-700/80 shadow-2xl p-1.5 z-40 space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
                          {!isPaid && !isRefunded ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setViewingOrder(order);
                                }}
                                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-stone-200 hover:bg-stone-800 flex items-center gap-2 text-left cursor-pointer"
                              >
                                <Eye size={13} className="text-stone-400" />
                                <span>Ver detalle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setReceiptOrder(order);
                                }}
                                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-stone-200 hover:bg-stone-800 flex items-center gap-2 text-left cursor-pointer"
                              >
                                <Receipt size={13} className="text-stone-400" />
                                <span>Recibo</span>
                              </button>
                            </>
                          ) : (
                            !isRefunded && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setRefundOrder(order);
                                }}
                                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/15 flex items-center gap-2 text-left cursor-pointer"
                              >
                                <Undo2 size={13} />
                                <span>Devolución</span>
                              </button>
                            )
                          )}

                          {isArchived ? (
                            <button
                              type="button"
                              disabled={updatingArchiveId === order.id}
                              onClick={() => {
                                setOpenActionMenuId(null);
                                handleToggleArchiveOrder(order, false);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-purple-300 hover:bg-purple-500/15 flex items-center gap-2 text-left cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw size={13} />
                              <span>Reactivar (KDS)</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={updatingArchiveId === order.id}
                              onClick={() => {
                                setOpenActionMenuId(null);
                                handleToggleArchiveOrder(order, true);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-stone-300 hover:bg-stone-800 flex items-center gap-2 text-left cursor-pointer disabled:opacity-50"
                            >
                              <Archive size={13} className="text-stone-400" />
                              <span>Archivar</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: VER DETALLE DE LA TRANSACCIÓN */}
      {/* ========================================================================= */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setViewingOrder(null)}
          />
          <div className="relative bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-2xl w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150 pb-[env(safe-area-inset-bottom)] sm:pb-0">
            {/* Cabecera Modal */}
            <div className="flex items-center justify-between p-5 border-b border-stone-800 bg-stone-950/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                  <Receipt size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Detalle de Transacción #{getOrderNumber(viewingOrder)}
                  </h3>
                  <p className="text-xs text-stone-400">
                    {new Date(viewingOrder.created_at).toLocaleString("es-PE")}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingOrder(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Datos de cliente / mesero */}
            <div className="p-5 border-b border-stone-800 bg-stone-950/30 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-stone-500 font-medium">Cliente</p>
                <p className="text-white font-semibold mt-0.5 truncate">
                  {viewingOrder.customer_name || "Cliente General"}
                </p>
              </div>
              <div>
                <p className="text-stone-500 font-medium">Modalidad</p>
                <p className="text-white font-semibold mt-0.5 uppercase">
                  {viewingOrder.order_type === "mesa" ? `Mesa ${viewingOrder.table_number || "?"}` : viewingOrder.order_type || "Salón"}
                </p>
              </div>
              <div>
                <p className="text-stone-500 font-medium">Atendido por</p>
                <p className="text-white font-semibold mt-0.5 truncate">
                  {viewingOrder.waiter_name || "Cajero Principal"}
                </p>
              </div>
              <div>
                <p className="text-stone-500 font-medium">Método de pago</p>
                <p className="text-amber-400 font-semibold mt-0.5 capitalize">
                  {viewingOrder.payment_method || "Efectivo"}
                </p>
              </div>
            </div>

            {/* Estado en Cocina / Archivo */}
            <div className="px-5 py-2.5 border-b border-stone-800 bg-stone-950/50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-stone-400 font-medium">Cocina:</span>
                {isOrderArchived(viewingOrder) ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                    <Archive size={12} />
                    Archivado de Cocina
                  </span>
                ) : viewingOrder.status === "served" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 size={12} />
                    Despachado / Listo
                  </span>
                ) : viewingOrder.status === "preparing" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                    <Clock size={12} className="animate-spin" />
                    En preparación
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-stone-800 text-stone-400 border border-stone-700">
                    En cola de cocina
                  </span>
                )}
              </div>

              {/* Botón de acción para alternar archivo */}
              {isOrderArchived(viewingOrder) ? (
                <button
                  type="button"
                  disabled={updatingArchiveId === viewingOrder.id}
                  onClick={() => handleToggleArchiveOrder(viewingOrder, false)}
                  className="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw size={12} className={updatingArchiveId === viewingOrder.id ? "animate-spin" : ""} />
                  <span>Reactivar en KDS</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={updatingArchiveId === viewingOrder.id}
                  onClick={() => handleToggleArchiveOrder(viewingOrder, true)}
                  className="px-3 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white border border-stone-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Archive size={12} />
                  <span>Archivar de Cocina</span>
                </button>
              )}
            </div>

            {/* Lista de Productos */}
            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              <p className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-2">
                Productos Comprados ({viewingOrder.items?.length || 0})
              </p>
              {viewingOrder.items?.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-stone-950/50 border border-stone-800/80 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 font-bold flex items-center justify-center">
                      {item.quantity}×
                    </span>
                    <div>
                      <p className="text-white font-semibold text-sm">{item.title}</p>
                      <p className="text-stone-400">S/{item.price.toFixed(2)} c/u</p>
                    </div>
                  </div>
                  <p className="font-bold text-white text-sm">
                    S/{(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>

            {/* Resumen Total */}
            <div className="p-5 border-t border-stone-800 bg-stone-950/70 space-y-2">
              <div className="flex justify-between text-xs text-stone-400">
                <span>Subtotal</span>
                <span>S/{viewingOrder.subtotal.toFixed(2)}</span>
              </div>
              {(viewingOrder.takeaway_charge || 0) > 0 && (
                <div className="flex justify-between text-xs text-stone-400">
                  <span>Empaque / Envases</span>
                  <span>S/{viewingOrder.takeaway_charge?.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-white pt-2 border-t border-stone-800">
                <span>TOTAL FACTURADO</span>
                <span className="text-amber-400">S/{viewingOrder.total.toFixed(2)}</span>
              </div>

              <div className="flex items-center gap-2.5 pt-3">
                {viewingOrder.payment_status !== "paid" && viewingOrder.status !== "refunded" && (
                  <button
                    type="button"
                    onClick={() => {
                      const o = viewingOrder;
                      setViewingOrder(null);
                      setPayingOrder(o);
                    }}
                    className="flex-1 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-600/25"
                  >
                    <DollarSign size={14} />
                    Cobrar S/{viewingOrder.total.toFixed(2)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const o = viewingOrder;
                    setViewingOrder(null);
                    setReceiptOrder(o);
                  }}
                  className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Receipt size={14} />
                  Ver Recibo Térmico
                </button>
                <button
                  type="button"
                  onClick={() => setViewingOrder(null)}
                  className="py-2.5 px-5 bg-amber-500 hover:bg-amber-400 text-black rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>

          {isExpandedPreviewOpen && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
              onClick={() => setIsExpandedPreviewOpen(false)}
            >
              <div
                className="relative w-full max-w-[380px] max-h-[92vh] overflow-y-auto rounded-2xl bg-white text-black p-6 font-mono text-xs shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setIsExpandedPreviewOpen(false)}
                  className="sticky top-0 float-right z-10 w-8 h-8 rounded-full bg-stone-900/90 border border-stone-700 text-white flex items-center justify-center cursor-pointer shadow-lg"
                  title="Cerrar vista ampliada"
                >
                  <X size={16} />
                </button>
                <div
                  dangerouslySetInnerHTML={{
                    __html: typeof document !== "undefined" ? (document.getElementById("ticket-pos-print")?.innerHTML || "") : "",
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: RECIBO TÉRMICO POS (Imprimible) */}
      {/* ========================================================================= */}
      {receiptOrder && (() => {
        const ticketData: TicketData = {
          orderId: receiptOrder.id,
          restaurantName: restaurantSettings.name || user?.restaurantName || "Komi Restobar",
          tableNumber: receiptOrder.table_number,
          orderType: receiptOrder.order_type,
          customerName: receiptOrder.customer_name,
          customerPhone: receiptPhone || receiptOrder.customer_phone,
          customerDoc: receiptOrder.customer_doc,
          docType: receiptOrder.doc_type,
          paymentMethod: receiptOrder.payment_method || "Efectivo",
          createdAt: receiptOrder.created_at,
          items: (receiptOrder.items || []).map((it, i) => ({
            id: it.product_id || String(i),
            title: it.title,
            price: it.price,
            quantity: it.quantity,
          })),
          total: receiptOrder.total,
        };
        const customStoreSettings: Partial<StoreTicketSettings> = {
          nombreComercial: restaurantSettings.name || user?.restaurantName || undefined,
          ruc: restaurantSettings.ruc || undefined,
          direccion: restaurantSettings.address || undefined,
          logoUrl: restaurantSettings.logo_url || undefined,
          ticketFooter: restaurantSettings.ticket_footer || undefined,
          ticketLegal: restaurantSettings.ticket_legal || undefined,
        };

        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <div
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setReceiptOrder(null)}
            />
            <div className="relative bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150 pb-[env(safe-area-inset-bottom)] sm:pb-0">
              {/* Header Modal (idéntico al de Mesas / POS) */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-stone-800 bg-stone-950/90 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
                    <CheckCircle2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-white leading-tight truncate">
                      Comprobante de Venta
                    </h3>
                    <p className="text-[11px] font-bold text-amber-400 truncate">
                      {restaurantSettings.name || user?.restaurantName || "Restaurante"} · #{getOrderNumber(receiptOrder)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsPrinterModalOpen(true)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                      printerStatus.activeType !== "none"
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-stone-900 border-stone-700 text-stone-300 hover:border-amber-500/40"
                    }`}
                    title="Configurar impresora / tiquetera Bluetooth o USB"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        printerStatus.activeType !== "none" ? "bg-emerald-400 animate-pulse" : "bg-stone-500"
                      }`}
                    />
                    <Printer size={13} />
                    <span className="hidden sm:inline max-w-[120px] truncate">
                      {printerStatus.activeType === "bluetooth"
                        ? `BT: ${printerStatus.deviceName}`
                        : printerStatus.activeType === "usb"
                        ? "USB Vinculada"
                        : "Sin tiquetera"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReceiptOrder(null)}
                    className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    title="Cerrar modal"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Contenido: 2 Columnas en PC, 1 Columna en Móvil */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 min-h-0">
                {/* Columna Izquierda: Vista previa del Ticket Térmico 80mm */}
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
                    data={ticketData}
                    customStoreSettings={customStoreSettings}
                  />
                </div>

                {/* Columna Derecha: Enviar por WhatsApp (plegable) + Feedback */}
                <div className="md:col-span-6 lg:col-span-7 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    {receiptFeedback && (
                      <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                        {receiptFeedback}
                      </div>
                    )}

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
                          {receiptPhone && (
                            <span className="text-[11px] font-mono text-stone-300 bg-stone-900 border border-stone-800 px-2 py-0.5 rounded-md">
                              {receiptPhone}
                            </span>
                          )}
                          <ChevronDown
                            size={15}
                            className={`text-emerald-400 transition-transform duration-200 ${isWhatsAppSectionOpen ? "rotate-180" : ""}`}
                          />
                        </div>
                      </button>

                      {isWhatsAppSectionOpen && (
                        <div className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-emerald-500/15">
                          <label className="block text-[11px] text-stone-400 font-medium">
                            Número de teléfono (con código o 9 dígitos):
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 text-xs font-bold font-mono">
                              +51
                            </span>
                            <input
                              type="tel"
                              value={receiptPhone}
                              onChange={(e) => setReceiptPhone(e.target.value)}
                              placeholder="Ej: 999 888 777"
                              className="w-full pl-12 pr-3 py-2.5 bg-stone-900 border border-stone-800 focus:border-emerald-500/60 rounded-xl text-xs text-white font-mono placeholder:text-stone-600 outline-none"
                            />
                          </div>
                          <p className="text-[10.5px] text-stone-400 leading-snug">
                            Al presionar <strong>WhatsApp</strong>, se abrirá el chat directo con este destinatario y el resumen del comprobante.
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

              {/* Botonera Inferior Fija (idéntica a Mesas / POS) */}
              <div className="px-4 sm:px-5 py-3.5 border-t border-stone-800 bg-stone-950/95 grid grid-cols-2 sm:grid-cols-5 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setReceiptOrder(null)}
                  className="py-2.5 px-2.5 bg-white hover:bg-stone-100 text-stone-900 border border-stone-300 font-extrabold text-xs rounded-xl transition-all cursor-pointer text-center"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  disabled={isSharingReceipt}
                  onClick={async () => {
                    setIsSharingReceipt(true);
                    try {
                      const res = await shareTicketPdfNative(ticketData, customStoreSettings);
                      setReceiptFeedback(res.message);
                    } finally {
                      setIsSharingReceipt(false);
                    }
                  }}
                  className="py-2.5 px-2.5 bg-stone-800 hover:bg-stone-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-stone-700 shadow-sm"
                  title="Compartir comprobante en archivo PDF"
                >
                  <FileText size={14} className="text-amber-400" />
                  <span>Compartir PDF</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await smartPrintTicket(ticketData, customStoreSettings);
                      setReceiptFeedback("Impresión enviada a tiquetera.");
                    } catch {
                      handlePrintTicket();
                    }
                  }}
                  className="py-2.5 px-2.5 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-amber-500/25"
                  title="Imprimir ticket en tiquetera"
                >
                  <Printer size={15} />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  disabled={isSharingReceipt}
                  onClick={async () => {
                    setIsSharingReceipt(true);
                    try {
                      const res = await copyTicketImageToClipboard(ticketData, customStoreSettings);
                      setReceiptFeedback(res.message);
                    } finally {
                      setIsSharingReceipt(false);
                    }
                  }}
                  className="py-2.5 px-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md"
                  title="Copiar foto PNG del comprobante al portapapeles"
                >
                  <Copy size={14} />
                  <span>Copiar Foto</span>
                </button>
                <button
                  type="button"
                  disabled={isSharingReceipt}
                  onClick={async () => {
                    setIsSharingReceipt(true);
                    try {
                      const res = await shareTicketImageOrWhatsApp(ticketData, receiptPhone, customStoreSettings);
                      setReceiptFeedback(res.message);
                    } finally {
                      setIsSharingReceipt(false);
                    }
                  }}
                  className="col-span-2 sm:col-span-1 py-2.5 px-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-emerald-600/25"
                  title="Abrir WhatsApp con el resumen del comprobante"
                >
                  <Image src="/Wspicono.png" alt="WhatsApp" width={15} height={15} className="w-[15px] h-[15px] object-contain shrink-0" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>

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
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <Printer size={16} className="text-amber-400" />
                      Vincular Tiquetera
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
                          try {
                            await connectBluetoothPrinter();
                            setPrinterStatus(getPrinterConnectionStatus());
                            setIsPrinterModalOpen(false);
                          } catch {}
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
                          try {
                            await connectUsbSerialPrinter();
                            setPrinterStatus(getPrinterConnectionStatus());
                            setIsPrinterModalOpen(false);
                          } catch {}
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
                    data={ticketData}
                    customStoreSettings={customStoreSettings}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 3: PROCESAR DEVOLUCIÓN */}
      {/* ========================================================================= */}
      {refundOrder && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => !processingRefund && setRefundOrder(null)}
          />
          <div className="relative bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Confirmar Devolución
                </h3>
                <p className="text-xs text-stone-400">
                  Transacción #{getOrderNumber(refundOrder)}
                </p>
              </div>
            </div>

            <p className="text-stone-300 text-xs sm:text-sm leading-relaxed mb-4">
              ¿Estás seguro de registrar la devolución de la transacción por un total de{" "}
              <span className="text-amber-400 font-bold">
                S/{refundOrder.total.toFixed(2)}
              </span>
              ? La orden cambiará su estado a <strong>Devolución</strong> y los reportes de ventas se actualizarán.
            </p>

            <div className="space-y-1.5 mb-5">
              <label className="text-xs text-stone-400 font-medium">Motivo de la devolución</label>
              <select
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] bg-stone-950 border border-stone-800 rounded-xl text-base sm:text-xs text-stone-200 focus:outline-none focus:border-rose-500 cursor-pointer"
              >
                <option value="Cliente solicitó cancelación">Cliente solicitó cancelación</option>
                <option value="Error en digitación o cobro">Error en digitación o cobro</option>
                <option value="Inconformidad con el plato">Inconformidad con el plato</option>
                <option value="Demora excesiva en entrega">Demora excesiva en entrega</option>
                <option value="Otro motivo administrativo">Otro motivo administrativo</option>
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={processingRefund}
                onClick={() => setRefundOrder(null)}
                className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={processingRefund}
                onClick={handleConfirmRefund}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {processingRefund ? (
                  <span>Procesando...</span>
                ) : (
                  <>
                    <Undo2 size={14} />
                    Confirmar Devolución
                  </>
                )}
              </button>
            </div>
          </div>

          {isExpandedPreviewOpen && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
              onClick={() => setIsExpandedPreviewOpen(false)}
            >
              <div
                className="relative w-full max-w-[380px] max-h-[92vh] overflow-y-auto rounded-2xl bg-white text-black p-6 font-mono text-xs shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setIsExpandedPreviewOpen(false)}
                  className="sticky top-0 float-right z-10 w-8 h-8 rounded-full bg-stone-900/90 border border-stone-700 text-white flex items-center justify-center cursor-pointer shadow-lg"
                  title="Cerrar vista ampliada"
                >
                  <X size={16} />
                </button>
                <div
                  dangerouslySetInnerHTML={{
                    __html: typeof document !== "undefined" ? (document.getElementById("ticket-pos-print")?.innerHTML || "") : "",
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: COBRO DE PEDIDO PENDIENTE */}
      {/* ========================================================================= */}
      {payingOrder && (
        <ProcessPaymentModal
          isOpen={!!payingOrder}
          onClose={() => setPayingOrder(null)}
          total={payingOrder.total}
          subtotal={payingOrder.subtotal}
          orderTitle={payingOrder.order_type === "mesa" ? `Mesa ${payingOrder.table_number || "?"}` : "Para Llevar"}
          customerName={payingOrder.customer_name}
          onConfirm={async (data) => {
            try {
              const res = await fetch(`/api/waiter/orders/${payingOrder.id}/payment`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ payment_method: data.paymentMethod.toLowerCase() }),
              });
              if (!res.ok) throw new Error();
              setPayingOrder(null);
              fetchOrders();
            } catch {
              alert("Error al registrar el cobro");
            }
          }}
        />
      )}
    </div>
  );
}
