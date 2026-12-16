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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      `${c.name} ${c.phone} ${c.doc_number}`.toLowerCase().includes(q)
    );
  }, [customers, query]);

  const kpis = useMemo(() => {
    const totalCustomers = customers.length;
    const withOrders = customers.filter((c) => (c.orders_count || 0) > 0).length;
    const totalSpent = customers.reduce((sum, c) => sum + (Number(c.total_spent) || 0), 0);
    const recurrent = customers.filter((c) => (c.orders_count || 0) > 1).length;
    return { totalCustomers, withOrders, totalSpent, recurrent };
  }, [customers]);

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
      setCustomers((prev) => prev.filter((c) => c.id !== customer.id));
    } catch {
      showToast("error", "Error de conexión al eliminar.");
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
            Se guardan automáticamente al registrar o cobrar pedidos con WhatsApp o DNI/RUC.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadCustomers}
            disabled={loading}
            className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-semibold border border-stone-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-amber-400" : ""}`} />
            <span>Actualizar</span>
          </button>
          <button
            onClick={openCreate}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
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
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4">
          <div className="text-2xl font-black text-white">{kpis.totalCustomers}</div>
          <div className="text-[11px] text-stone-400 mt-1 font-medium">Clientes registrados</div>
        </div>
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4">
          <div className="text-2xl font-black text-emerald-400">{kpis.withOrders}</div>
          <div className="text-[11px] text-stone-400 mt-1 font-medium">Con pedidos</div>
        </div>
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4">
          <div className="text-2xl font-black text-amber-400">{formatMoney(kpis.totalSpent)}</div>
          <div className="text-[11px] text-stone-400 mt-1 font-medium">Consumo total</div>
        </div>
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4">
          <div className="text-2xl font-black text-orange-400">{kpis.recurrent}</div>
          <div className="text-[11px] text-stone-400 mt-1 font-medium">Clientes recurrentes</div>
        </div>
      </div>

      {/* Buscador */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre, WhatsApp o documento..."
          className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm pl-9 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
        />
      </div>

      {/* Lista */}
      <div className="bg-stone-900/80 border border-stone-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center gap-3 text-stone-400">
            <Loader2 className="w-6 h-6 animate-spin text-orange-400" />
            <span className="text-xs">Cargando clientes...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-stone-800/40 text-stone-400 flex items-center justify-center">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-white">Aún no hay clientes</h3>
            <p className="text-xs text-stone-400">
              {query ? "No se encontraron coincidencias." : "Registra tu primer cliente para empezar a fidelizarlos."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-stone-300">
                <thead className="bg-stone-950 uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-stone-800">
                  <tr>
                    <th className="py-3 px-4">Cliente</th>
                    <th className="py-3 px-4">WhatsApp</th>
                    <th className="py-3 px-4">Documento</th>
                    <th className="py-3 px-4 text-center">Pedidos</th>
                    <th className="py-3 px-4 text-right">Consumo</th>
                    <th className="py-3 px-4">Último pedido</th>
                    <th className="py-3 px-4 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-stone-800/30 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          onClick={() => openDetail(c)}
                          className="font-bold text-white hover:text-orange-400 text-left"
                        >
                          {c.name}
                        </button>
                        {c.address && <div className="text-[10px] text-stone-500">{c.address}</div>}
                      </td>
                      <td className="py-3 px-4 text-stone-300">{c.phone || "—"}</td>
                      <td className="py-3 px-4 text-stone-300">
                        {c.doc_number ? `${(c.doc_type || "doc").toUpperCase()} ${c.doc_number}` : "—"}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-stone-100">{c.orders_count || 0}</td>
                      <td className="py-3 px-4 text-right font-black text-amber-400">{formatMoney(c.total_spent || 0)}</td>
                      <td className="py-3 px-4 text-stone-400">{formatDate(c.last_order_at)}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          {getWhatsAppHref(c.phone) && (
                            <a
                              href={getWhatsAppHref(c.phone)!}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15"
                              title="Escribir por WhatsApp"
                            >
                              <MessageCircle size={14} />
                            </a>
                          )}
                          <button
                            onClick={() => openEdit(c)}
                            className="p-1.5 rounded-lg border border-stone-700 text-stone-300 hover:bg-stone-800 cursor-pointer"
                            title="Editar"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(c)}
                            className="p-1.5 rounded-lg border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <div className="md:hidden divide-y divide-stone-800/70">
              {filtered.map((c) => (
                <div key={c.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button onClick={() => openDetail(c)} className="text-left">
                      <div className="font-bold text-white">{c.name}</div>
                      <div className="text-[11px] text-stone-400">{formatDate(c.last_order_at)}</div>
                    </button>
                    <span className="font-black text-amber-400 text-sm">{formatMoney(c.total_spent || 0)}</span>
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
                      onClick={() => openDetail(c)}
                      className="flex-1 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold"
                    >
                      Ver pedidos
                    </button>
                    {getWhatsAppHref(c.phone) && (
                      <a
                        href={getWhatsAppHref(c.phone)!}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15"
                        title="Escribir por WhatsApp"
                      >
                        <MessageCircle size={14} />
                      </a>
                    )}
                    <button
                      onClick={() => openEdit(c)}
                      className="p-1.5 rounded-lg border border-stone-700 text-stone-300"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(c)}
                      className="p-1.5 rounded-lg border border-rose-500/40 text-rose-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Modal Formulario */}
      {formOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800">
              <h2 className="text-sm font-bold text-white">
                {editing ? "Editar cliente" : "Nuevo cliente"}
              </h2>
              <button onClick={() => setFormOpen(false)} className="text-stone-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Nombre *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nombre del cliente"
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:border-orange-500"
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
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:border-orange-500"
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
                    Documento (Consulta SUNAT / RENIEC)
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
            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-stone-800">
              <button
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>{editing ? "Guardar cambios" : "Registrar cliente"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detalle */}
      {detail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800">
              <div>
                <h2 className="text-sm font-bold text-white">{detail.name}</h2>
                <p className="text-[11px] text-stone-400">
                  {detail.phone || "Sin WhatsApp"}
                  {detail.doc_number ? ` · ${(detail.doc_type || "doc").toUpperCase()} ${detail.doc_number}` : ""}
                </p>
              </div>
              <button onClick={() => setDetail(null)} className="text-stone-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 p-5">
              <div className="bg-[#0D1527]/70 border border-stone-800 rounded-xl p-3 text-center">
                <ShoppingBag className="w-4 h-4 text-orange-400 mx-auto mb-1" />
                <div className="text-lg font-black text-white">{detail.orders_count || 0}</div>
                <div className="text-[10px] text-stone-400">Pedidos</div>
              </div>
              <div className="bg-[#0D1527]/70 border border-stone-800 rounded-xl p-3 text-center">
                <DollarSign className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                <div className="text-lg font-black text-amber-400">{formatMoney(detail.total_spent || 0)}</div>
                <div className="text-[10px] text-stone-400">Consumo total</div>
              </div>
              <div className="bg-[#0D1527]/70 border border-stone-800 rounded-xl p-3 text-center">
                <Clock className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
                <div className="text-sm font-bold text-white mt-1">{formatDate(detail.last_order_at)}</div>
                <div className="text-[10px] text-stone-400">Último pedido</div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-5">
              {detailLoading ? (
                <div className="py-10 flex justify-center text-stone-400">
                  <Loader2 className="w-5 h-5 animate-spin text-orange-400" />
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
                            ? `Mesa · ${(o as any).table_number || ""}`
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
                        <div className="text-sm font-black text-amber-400">{formatMoney(o.total)}</div>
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
