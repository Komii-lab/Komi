"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuthStore } from "@/lib/stores/auth";
import {
  Users,
  Search,
  Plus,
  RefreshCw,
  Phone,
  IdCard,
  X,
  Pencil,
  Trash2,
  ShoppingBag,
  DollarSign,
  Clock,
  Loader2,
  AlertTriangle,
  Save,
  MessageCircle,
  ShieldCheck,
  Download,
  Crown,
  Building2,
  Eye,
  Copy,
  Check,
  ArrowUpDown,
  MapPin,
  FileText,
} from "lucide-react";
import { useDniRucLookup } from "@/hooks/useDniRucLookup";

interface Customer {
  id: string;
  name: string;
  phone: string;
  doc_type: string;
  doc_number: string;
  address?: string;
  notes?: string;
  created_at: string;
  orders_count?: number;
  total_spent?: number;
  last_order_at?: string | null;
}

interface OrderRow {
  id: string;
  total: number;
  status: string;
  payment_status?: string;
  order_type?: string;
  table_number?: string;
  created_at: string;
  customer_name?: string;
}

type FormState = {
  name: string;
  phone: string;
  doc_type: string;
  doc_number: string;
  address: string;
  notes: string;
};

type SegmentFilter = "all" | "vip" | "whatsapp" | "ruc" | "new";
type SortOption = "spent_desc" | "orders_desc" | "recent" | "name_asc";

const emptyForm: FormState = {
  name: "",
  phone: "",
  doc_type: "dni",
  doc_number: "",
  address: "",
  notes: "",
};

function formatMoney(value: number) {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function getInitials(name: string): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function CustomersSection() {
  const { user } = useAuthStore();
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || "";
  const tenantHeaders: Record<string, string> = { "Content-Type": "application/json" };
  if (tenantTarget) tenantHeaders["x-restaurant-id"] = tenantTarget;
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);
  const [query, setQuery] = useState("");
  const [segment, setSegment] = useState<SegmentFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("spent_desc");
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detail, setDetail] = useState<Customer | null>(null);
  const [detailOrders, setDetailOrders] = useState<OrderRow[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const { lookup: lookupSunat, loading: sunatLoading, error: sunatError, clear: clearSunat } = useDniRucLookup();

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/customers${tenantQs}`, { headers: tenantHeaders });
      const json = await res.json();
      if (json.migration_pending) {
        setMigrationPending(true);
        setCustomers([]);
      } else if (json.data) {
        setMigrationPending(false);
        setCustomers(json.data);
      }
    } catch {
      showToast("error", "No se pudo cargar la lista de clientes.");
    } finally {
      setLoading(false);
    }
  }, [tenantQs]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleSunatLookup = async (docTypeVal?: string, docNumVal?: string) => {
    const t = (docTypeVal ?? form.doc_type).toLowerCase();
    const num = (docNumVal ?? form.doc_number).replace(/\D/g, "");
    if (t !== "dni" && t !== "ruc") return;
    const res = await lookupSunat(t, num);
    if (res) {
      setForm((prev) => ({
        ...prev,
        name: res.name || prev.name,
        address: res.address || prev.address,
      }));
      showToast("success", `${t.toUpperCase()} encontrado en ${t === "dni" ? "RENIEC" : "SUNAT"}`);
    }
  };

  const getWhatsAppHref = (rawPhone?: string) => {
    const digits = (rawPhone || "").replace(/\D/g, "");
    if (!digits) return null;
    const clean = digits.length === 9 ? `51${digits}` : digits;
    return `https://wa.me/${clean}`;
  };

  const handleCopyPhone = (id: string, phone: string) => {
    if (!phone) return;
    navigator.clipboard?.writeText(phone).catch(() => {});
    setCopiedPhoneId(id);
    setTimeout(() => setCopiedPhoneId(null), 1800);
  };

  const segmentCounts = useMemo(() => {
    return {
      all: customers.length,
      vip: customers.filter((c) => (c.orders_count || 0) >= 2 || (c.total_spent || 0) >= 100).length,
      whatsapp: customers.filter((c) => Boolean(c.phone && c.phone.trim())).length,
      ruc: customers.filter((c) => (c.doc_type || "").toLowerCase() === "ruc" || (c.doc_number || "").length === 11).length,
      new: customers.filter((c) => (c.orders_count || 0) === 0).length,
    };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (segment === "vip" && !((c.orders_count || 0) >= 2 || (c.total_spent || 0) >= 100)) return false;
      if (segment === "whatsapp" && !(c.phone && c.phone.trim())) return false;
      if (segment === "ruc" && !((c.doc_type || "").toLowerCase() === "ruc" || (c.doc_number || "").length === 11)) return false;
      if (segment === "new" && (c.orders_count || 0) > 0) return false;
      if (!q) return true;
      return `${c.name} ${c.phone} ${c.doc_number} ${c.address || ""} ${c.notes || ""}`
        .toLowerCase()
        .includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "spent_desc") return (b.total_spent || 0) - (a.total_spent || 0);
      if (sortBy === "orders_desc") return (b.orders_count || 0) - (a.orders_count || 0);
      if (sortBy === "name_asc") return (a.name || "").localeCompare(b.name || "", "es");
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [customers, query, segment, sortBy]);

  const kpis = useMemo(() => {
    const totalCustomers = customers.length;
    const withWhatsapp = customers.filter((c) => Boolean(c.phone && c.phone.trim())).length;
    const withOrders = customers.filter((c) => (c.orders_count || 0) > 0).length;
    const totalSpent = customers.reduce((sum, c) => sum + (Number(c.total_spent) || 0), 0);
    const avgPerCustomer = withOrders > 0 ? totalSpent / withOrders : 0;
    const recurrent = customers.filter((c) => (c.orders_count || 0) >= 2).length;
    const whatsappPct = totalCustomers > 0 ? Math.round((withWhatsapp / totalCustomers) * 100) : 0;
    return { totalCustomers, withOrders, totalSpent, avgPerCustomer, recurrent, whatsappPct };
  }, [customers]);

  const handleExportCSV = () => {
    if (filtered.length === 0) {
      showToast("error", "No hay clientes para exportar.");
      return;
    }
    const escape = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Nombre",
      "WhatsApp",
      "Tipo Documento",
      "Documento",
      "Dirección",
      "Pedidos",
      "Consumo Total (S/)",
      "Último Pedido",
      "Notas",
    ];
    const rows = filtered.map((c) =>
      [
        escape(c.name),
        escape(c.phone),
        escape((c.doc_type || "").toUpperCase()),
        escape(c.doc_number),
        escape(c.address),
        escape(c.orders_count || 0),
        escape(Number(c.total_spent || 0).toFixed(2)),
        escape(formatDate(c.last_order_at)),
        escape(c.notes),
      ].join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clientes-komi-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("success", `${filtered.length} clientes exportados en CSV.`);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    clearSunat();
    setFormOpen(true);
  };

  const openEdit = (customer: Customer) => {
    setEditing(customer);
    setForm({
      name: customer.name || "",
      phone: customer.phone || "",
      doc_type: customer.doc_type || "dni",
      doc_number: customer.doc_number || "",
      address: customer.address || "",
      notes: customer.notes || "",
    });
    setFormError(null);
    clearSunat();
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      setFormError("El nombre del cliente es obligatorio.");
      return;
    }
    if (!form.phone.trim() && !form.doc_number.trim()) {
      setFormError("Ingresa al menos un WhatsApp o un documento (DNI/RUC).");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const url = editing ? `/api/admin/customers/${editing.id}${tenantQs}` : `/api/admin/customers${tenantQs}`;
      const res = await fetch(url, {
        method: editing ? "PUT" : "POST",
        headers: tenantHeaders,
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "No se pudo guardar el cliente.");
        return;
      }
      showToast("success", editing ? "Cliente actualizado." : "Cliente registrado.");
      setFormOpen(false);
      await loadCustomers();
    } catch {
      setFormError("Error de conexión al guardar el cliente.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (customer: Customer) => {
    if (!window.confirm(`¿Eliminar al cliente "${customer.name}"? Esta acción no borra sus pedidos.`)) return;
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}${tenantQs}`, {
        method: "DELETE",
        headers: tenantHeaders,
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        showToast("error", json.error || "No se pudo eliminar el cliente.");
        return;
      }
      showToast("success", "Cliente eliminado.");
      if (detail?.id === customer.id) setDetail(null);
      await loadCustomers();
    } catch {
      showToast("error", "Error al eliminar el cliente.");
    }
  };

  const openDetail = async (customer: Customer) => {
    setDetail(customer);
    setDetailOrders([]);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}${tenantQs}`, { headers: tenantHeaders });
      const json = await res.json();
      if (json.data) {
        setDetail(json.data);
        setDetailOrders(json.data.orders || []);
      }
    } catch {
      showToast("error", "No se pudo cargar el detalle del cliente.");
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="w-full space-y-5 pb-20">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-2">
              <Users className="w-6 h-6 text-amber-400" />
              Clientes
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
              <ShieldCheck size={12} />
              SUNAT / RENIEC Activo
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-400 mt-0.5">
            Directorio CRM conectado a tus pedidos de salón, POS y tienda web.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
            title="Descargar lista en Excel / CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={loadCustomers}
            disabled={loading}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-semibold border border-stone-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-amber-400" : ""}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Cliente</span>
          </button>
        </div>
      </div>

      {migrationPending && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <p className="font-bold text-amber-300">Falta ejecutar la migración de base de datos.</p>
            <p className="mt-1">
              Ejecuta el archivo <span className="font-mono">sql/migration_customers.sql</span> en el SQL Editor de
              Supabase para habilitar el módulo de clientes.
            </p>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] text-stone-400 font-semibold uppercase tracking-wider">Registrados</div>
            <div className="text-2xl font-black text-white mt-1 font-mono">{kpis.totalCustomers}</div>
            <div className="text-[11px] text-emerald-400 mt-1 font-medium">{kpis.whatsappPct}% con WhatsApp</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-stone-800 text-stone-300 flex items-center justify-center shrink-0">
            <Users size={17} />
          </div>
        </div>

        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] text-stone-400 font-semibold uppercase tracking-wider">Con Pedidos</div>
            <div className="text-2xl font-black text-emerald-400 mt-1 font-mono">{kpis.withOrders}</div>
            <div className="text-[11px] text-stone-400 mt-1 font-medium">Activos en últimos 90d</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <ShoppingBag size={17} />
          </div>
        </div>

        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] text-stone-400 font-semibold uppercase tracking-wider">Consumo Total</div>
            <div className="text-xl sm:text-2xl font-black text-amber-400 mt-1 font-mono">{formatMoney(kpis.totalSpent)}</div>
            <div className="text-[11px] text-stone-400 mt-1 font-medium">Prom. {formatMoney(kpis.avgPerCustomer)} / cli.</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <DollarSign size={17} />
          </div>
        </div>

        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] text-stone-400 font-semibold uppercase tracking-wider">Clientes VIP</div>
            <div className="text-2xl font-black text-orange-400 mt-1 font-mono">{kpis.recurrent}</div>
            <div className="text-[11px] text-stone-400 mt-1 font-medium">2 o más pedidos</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 flex items-center justify-center shrink-0">
            <Crown size={17} />
          </div>
        </div>
      </div>

      {/* Barra de Filtros, Segmentos y Orden */}
      <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, WhatsApp, DNI/RUC, dirección o notas..."
              className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl focus:outline-none focus:border-amber-500 h-10"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ArrowUpDown size={14} className="text-stone-500 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-stone-950 border border-stone-800 text-stone-200 text-xs font-semibold px-3 py-2 rounded-xl focus:outline-none focus:border-amber-500 h-10 cursor-pointer"
            >
              <option value="spent_desc">Orden: Mayor consumo</option>
              <option value="orders_desc">Orden: Más pedidos</option>
              <option value="recent">Orden: Más recientes</option>
              <option value="name_asc">Orden: Nombre (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Segmentos rápidos */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: "all", label: "Todos", count: segmentCounts.all },
              { id: "vip", label: "VIP", count: segmentCounts.vip },
              { id: "whatsapp", label: "Con WhatsApp", count: segmentCounts.whatsapp },
              { id: "ruc", label: "Con RUC", count: segmentCounts.ruc },
              { id: "new", label: "Sin pedidos", count: segmentCounts.new },
            ] as const
          ).map((tab) => {
            const active = segment === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSegment(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer border ${
                  active
                    ? "bg-amber-500 text-black border-amber-500 shadow-sm"
                    : "bg-stone-950/70 hover:bg-stone-800 text-stone-300 border-stone-800"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono ${
                    active ? "bg-black/20 text-black font-black" : "bg-stone-800 text-stone-400"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista */}
      <div className="bg-stone-900/80 border border-stone-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center gap-3 text-stone-400">
            <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            <span className="text-xs">Cargando clientes...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-stone-800/40 text-stone-400 flex items-center justify-center">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-white">No hay clientes para mostrar</h3>
            <p className="text-xs text-stone-400">
              {query || segment !== "all"
                ? "Prueba limpiando el buscador o cambiando el filtro."
                : "Los clientes se guardarán automáticamente cuando hagan pedidos o puedes registrarlos aquí."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-stone-300">
                <thead className="bg-stone-950 uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-stone-800">
                  <tr>
                    <th className="py-3.5 px-4">Cliente</th>
                    <th className="py-3.5 px-4">WhatsApp</th>
                    <th className="py-3.5 px-4">Documento</th>
                    <th className="py-3.5 px-4 text-center">Pedidos</th>
                    <th className="py-3.5 px-4 text-right">Consumo</th>
                    <th className="py-3.5 px-4">Último pedido</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {filtered.map((c) => {
                    const isVip = (c.orders_count || 0) >= 2 || (c.total_spent || 0) >= 100;
                    const isRuc = (c.doc_type || "").toLowerCase() === "ruc" || (c.doc_number || "").length === 11;
                    const avgOrder = (c.orders_count || 0) > 0 ? (c.total_spent || 0) / (c.orders_count || 1) : 0;
                    const waHref = getWhatsAppHref(c.phone);

                    return (
                      <tr key={c.id} className="hover:bg-stone-800/30 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => openDetail(c)}
                              className={`w-9 h-9 rounded-xl font-black text-xs flex items-center justify-center shrink-0 border cursor-pointer ${
                                isVip
                                  ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                                  : "bg-stone-800 border-stone-700 text-stone-200"
                              }`}
                            >
                              {getInitials(c.name)}
                            </button>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => openDetail(c)}
                                  className="font-bold text-white hover:text-amber-400 text-left cursor-pointer truncate max-w-[220px]"
                                >
                                  {c.name}
                                </button>
                                {isVip && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[9px] font-black">
                                    <Crown size={9} />
                                    VIP
                                  </span>
                                )}
                                {isRuc && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[9px] font-bold">
                                    <Building2 size={9} />
                                    RUC
                                  </span>
                                )}
                              </div>
                              {(c.address || c.notes) && (
                                <div className="text-[10px] text-stone-500 truncate max-w-[260px] mt-0.5">
                                  {c.notes ? c.notes : c.address}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {c.phone ? (
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-stone-200">{c.phone}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyPhone(c.id, c.phone)}
                                className="p-1 rounded text-stone-500 hover:text-white cursor-pointer"
                                title="Copiar número"
                              >
                                {copiedPhoneId === c.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                              </button>
                            </div>
                          ) : (
                            <span className="text-stone-500">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {c.doc_number ? (
                            <span className="px-2 py-0.5 rounded-lg bg-stone-950 border border-stone-800 text-stone-300 font-mono text-[11px]">
                              {(c.doc_type || "doc").toUpperCase()} {c.doc_number}
                            </span>
                          ) : (
                            <span className="text-stone-500">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-stone-800 text-stone-100 font-bold font-mono text-[11px]">
                            {c.orders_count || 0}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="font-black text-amber-400 font-mono">{formatMoney(c.total_spent || 0)}</div>
                          {avgOrder > 0 && (
                            <div className="text-[10px] text-stone-500 font-mono">
                              Prom: {formatMoney(avgOrder)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-stone-400">{formatDate(c.last_order_at)}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDetail(c)}
                              className="p-1.5 rounded-lg border border-stone-700 text-stone-300 hover:bg-stone-800 cursor-pointer"
                              title="Ver ficha y pedidos"
                            >
                              <Eye size={14} />
                            </button>
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15"
                                title="Escribir por WhatsApp"
                              >
                                <MessageCircle size={14} />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openEdit(c)}
                              className="p-1.5 rounded-lg border border-stone-700 text-stone-300 hover:bg-stone-800 cursor-pointer"
                              title="Editar"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(c)}
                              className="p-1.5 rounded-lg border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              title="Eliminar"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <div className="md:hidden divide-y divide-stone-800/70">
              {filtered.map((c) => {
                const isVip = (c.orders_count || 0) >= 2 || (c.total_spent || 0) >= 100;
                const waHref = getWhatsAppHref(c.phone);
                return (
                  <div key={c.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" onClick={() => openDetail(c)} className="flex items-center gap-2.5 text-left min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl font-black text-xs flex items-center justify-center shrink-0 border ${
                            isVip
                              ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                              : "bg-stone-800 border-stone-700 text-stone-200"
                          }`}
                        >
                          {getInitials(c.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white truncate">{c.name}</span>
                            {isVip && <Crown size={12} className="text-amber-400 shrink-0" />}
                          </div>
                          <div className="text-[11px] text-stone-400">Último: {formatDate(c.last_order_at)}</div>
                        </div>
                      </button>
                      <span className="font-black text-amber-400 text-sm font-mono shrink-0">
                        {formatMoney(c.total_spent || 0)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-stone-300">
                        <Phone size={12} className="text-stone-500" />
                        {c.phone || "Sin WhatsApp"}
                      </div>
                      <div className="flex items-center gap-1.5 text-stone-300">
                        <IdCard size={12} className="text-stone-500" />
                        {c.doc_number || "Sin documento"}
                      </div>
                      <div className="flex items-center gap-1.5 text-stone-300">
                        <ShoppingBag size={12} className="text-stone-500" />
                        {c.orders_count || 0} pedidos
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDetail(c)}
                        className="flex-1 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold cursor-pointer"
                      >
                        Ver ficha
                      </button>
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15"
                          title="Escribir por WhatsApp"
                        >
                          <MessageCircle size={14} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-lg border border-stone-700 text-stone-300 cursor-pointer"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="p-1.5 rounded-lg border border-rose-500/40 text-rose-400 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Modal Formulario */}
      {formOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800 bg-stone-950">
              <h2 className="text-sm font-bold text-white">
                {editing ? "Editar cliente" : "Nuevo cliente"}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)} className="text-stone-400 hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Nombre o Razón Social *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nombre del cliente"
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  WhatsApp
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Ej: 999888777"
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                    Tipo
                  </label>
                  <select
                    value={form.doc_type}
                    onChange={(e) => {
                      clearSunat();
                      setForm({ ...form, doc_type: e.target.value });
                    }}
                    className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm px-2 py-2.5 rounded-xl focus:outline-none focus:border-amber-500"
                  >
                    <option value="dni">DNI</option>
                    <option value="ruc">RUC</option>
                    <option value="">Otro</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                    Documento (SUNAT / RENIEC)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={form.doc_number}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm({ ...form, doc_number: val });
                        const digits = val.replace(/\D/g, "");
                        if (
                          (form.doc_type === "dni" && digits.length === 8) ||
                          (form.doc_type === "ruc" && digits.length === 11)
                        ) {
                          handleSunatLookup(form.doc_type, digits);
                        }
                      }}
                      placeholder={form.doc_type === "ruc" ? "11 dígitos" : "8 dígitos"}
                      className="flex-1 min-w-0 bg-stone-950 border border-stone-800 text-stone-200 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:border-amber-500"
                    />
                    {(form.doc_type === "dni" || form.doc_type === "ruc") && (
                      <button
                        type="button"
                        onClick={() => handleSunatLookup()}
                        disabled={sunatLoading}
                        className="px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                        title="Consultar en RENIEC / SUNAT"
                      >
                        {sunatLoading ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                        <span>Buscar</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {sunatError && (
                <p className="text-[11px] text-amber-400">{sunatError}</p>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Opcional (se autocompleta con RUC)"
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Notas
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Ej: Alérgico al maní, cliente frecuente..."
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>
              {formError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300 text-xs">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-stone-800 bg-stone-950">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>{editing ? "Guardar cambios" : "Registrar cliente"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ficha Detallada del Cliente */}
      {detail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800 bg-stone-950">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-black text-sm flex items-center justify-center shrink-0">
                  {getInitials(detail.name)}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-white truncate">{detail.name}</h2>
                    {((detail.orders_count || 0) >= 2 || (detail.total_spent || 0) >= 100) && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[9px] font-black shrink-0">
                        <Crown size={9} />
                        VIP
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-400 truncate">
                    {detail.phone || "Sin WhatsApp"}
                    {detail.doc_number ? ` · ${(detail.doc_type || "doc").toUpperCase()} ${detail.doc_number}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {getWhatsAppHref(detail.phone) && (
                  <a
                    href={getWhatsAppHref(detail.phone)!}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <MessageCircle size={13} />
                    <span className="hidden sm:inline">WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = detail;
                    setDetail(null);
                    openEdit(target);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil size={13} />
                  <span className="hidden sm:inline">Editar</span>
                </button>
                <button type="button" onClick={() => setDetail(null)} className="text-stone-400 hover:text-white cursor-pointer p-1">
                  <X size={18} />
                </button>
              </div>
            </div>

            {(detail.address || detail.notes) && (
              <div className="px-5 py-2.5 bg-stone-950/50 border-b border-stone-800/70 flex flex-wrap gap-4 text-[11px] text-stone-300">
                {detail.address && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={12} className="text-stone-500" />
                    {detail.address}
                  </span>
                )}
                {detail.notes && (
                  <span className="flex items-center gap-1.5">
                    <FileText size={12} className="text-stone-500" />
                    {detail.notes}
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 p-5">
              <div className="bg-stone-950/70 border border-stone-800 rounded-xl p-3 text-center">
                <ShoppingBag className="w-4 h-4 text-orange-400 mx-auto mb-1" />
                <div className="text-lg font-black text-white font-mono">{detail.orders_count || 0}</div>
                <div className="text-[10px] text-stone-400">Pedidos</div>
              </div>
              <div className="bg-stone-950/70 border border-stone-800 rounded-xl p-3 text-center">
                <DollarSign className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                <div className="text-lg font-black text-amber-400 font-mono">{formatMoney(detail.total_spent || 0)}</div>
                <div className="text-[10px] text-stone-400">Consumo total</div>
              </div>
              <div className="bg-stone-950/70 border border-stone-800 rounded-xl p-3 text-center">
                <Clock className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
                <div className="text-sm font-bold text-white mt-1">{formatDate(detail.last_order_at)}</div>
                <div className="text-[10px] text-stone-400">Último pedido</div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-5">
              {detailLoading ? (
                <div className="py-10 flex justify-center text-stone-400">
                  <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                </div>
              ) : detailOrders.length === 0 ? (
                <div className="py-10 text-center text-xs text-stone-400">
                  Este cliente todavía no tiene pedidos registrados.
                </div>
              ) : (
                <div className="space-y-2">
                  {detailOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/60 px-4 py-3"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {o.order_type === "mesa"
                            ? `Mesa · ${o.table_number || ""}`
                            : o.order_type === "delivery"
                            ? "Delivery"
                            : "Para llevar"}
                        </div>
                        <div className="text-[10px] text-stone-500">
                          {new Date(o.created_at).toLocaleString("es-PE", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-amber-400 font-mono">{formatMoney(o.total)}</div>
                        <div className="text-[10px] text-stone-500">
                          {o.payment_status === "paid" ? "Pagado" : "Pendiente"}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[110] px-4 py-3 rounded-xl text-xs font-semibold shadow-2xl border ${
            toast.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "bg-rose-500/15 border-rose-500/40 text-rose-300"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
