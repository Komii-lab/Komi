"use client";

import { useEffect, useState } from "react";
import { 
  Building2, 
  Plus, 
  Search, 
  MoreVertical, 
  Edit3, 
  Trash2, 
  ShieldAlert, 
  CheckCircle2, 
  ExternalLink, 
  RefreshCw,
  Phone,
  Mail,
  UserCheck,
  PauseCircle,
  PlayCircle,
  Receipt,
  Store,
  FlaskConical,
} from "lucide-react";
import { SaaSAccount, SaaSPlan } from "@/lib/services/superadmin.service";
import SunatBillingModal from "./SunatBillingModal";

export default function AccountsSection() {
  const [accounts, setAccounts] = useState<SaaSAccount[]>([]);
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<SaaSAccount | null>(null);
  const [sunatAccount, setSunatAccount] = useState<SaaSAccount | null>(null);
  const [showSunatModal, setShowSunatModal] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    ownerName: "",
    ownerEmail: "",
    phone: "",
    planId: "plan_pro",
    address: "",
    is_test_account: false,
  });

  // La carga inicial usa caché del servidor; solo el botón manual fuerza refresh.
  const fetchAccounts = (manual = false) => {
    setLoading(true);
    setAccountsError(null);
    const accountsUrl = manual
      ? `/api/superadmin/accounts?t=${Date.now()}&refresh=true`
      : `/api/superadmin/accounts`;
    Promise.all([
      fetch(accountsUrl, { credentials: "same-origin", cache: "no-store" }).then(r => r.json()),
      fetch("/api/superadmin/plans", { credentials: "same-origin", cache: "no-store" }).then(r => r.json()),
    ])
      .then(([accRes, planRes]) => {
        if (accRes.ok) {
          setAccounts(accRes.data);
        } else {
          setAccountsError(accRes.error || "No se pudieron cargar las cuentas (sesión expirada o sin permisos).");
        }
        if (planRes.ok) setPlans(planRes.data);
      })
      .catch((err) => {
        console.error(err);
        setAccountsError(err?.message || "Error de conexión cargando cuentas.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/superadmin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.ok) {
        setShowCreateModal(false);
        setFormData({ name: "", slug: "", ownerName: "", ownerEmail: "", phone: "", planId: "plan_pro", address: "", is_test_account: false });
        fetchAccounts(true);
      } else {
        alert(json.error || "Error al crear la cuenta");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    try {
      const res = await fetch("/api/superadmin/accounts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingAccount),
      });
      const json = await res.json();
      if (json.ok) {
        setEditingAccount(null);
        fetchAccounts(true);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("komi_store_settings_updated"));
          localStorage.setItem("komi_store_settings_updated", String(Date.now()));
          localStorage.setItem("komi_modules_updated_at", String(Date.now()));
        }
      } else {
        alert(json.error || "Error al actualizar la cuenta");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleToggleSuspend = async (acc: SaaSAccount) => {
    const isCurrentlyInactive = acc.status === "suspended" || acc.status === "canceled";
    const newStatus = isCurrentlyInactive ? "active" : "suspended";
    const confirmMsg = isCurrentlyInactive
      ? `¿Reactivar la cuenta de "${acc.name}"? Los accesos del personal serán restaurados.`
      : `¿Suspender la cuenta de "${acc.name}"? Se bloqueará inmediatamente el acceso al panel administrativo y POS.`;

    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch("/api/superadmin/accounts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ id: acc.id, status: newStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        fetchAccounts(true);
      } else {
        alert(json.error || "No se pudo actualizar el estado de la cuenta.");
      }
    } catch (err: any) {
      alert(err.message || "Error de conexión al actualizar la cuenta.");
    }
  };

  const handleToggleStorePermission = async (acc: SaaSAccount) => {
    const nextVal = !acc.has_online_store;
    const actionText = nextVal ? "Habilitar" : "Deshabilitar";
    if (!confirm(`¿${actionText} Tienda Online / Carta Digital para "${acc.name}"?`)) return;

    try {
      const res = await fetch("/api/superadmin/accounts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: acc.id,
          slug: acc.slug,
          has_online_store: nextVal,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        fetchAccounts(true);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("komi_store_settings_updated"));
          localStorage.setItem("komi_store_settings_updated", String(Date.now()));
          localStorage.setItem("komi_modules_updated_at", String(Date.now()));
        }
      } else {
        alert(json.error || "Error al actualizar permiso");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleToggleTestAccount = async (acc: SaaSAccount) => {
    const nextVal = !acc.is_test_account;
    const actionText = nextVal ? "marcar como CUENTA DE PRUEBA (Modo Demo)" : "quitar el modo de prueba";
    if (!confirm(`¿Deseas ${actionText} a "${acc.name}"? ${nextVal ? 'En su tienda online saldrá aviso de prueba y los pedidos irán al WhatsApp de soporte de Komi.' : 'Volverá a operar como tienda real.'}`)) return;

    try {
      const res = await fetch("/api/superadmin/accounts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: acc.id,
          slug: acc.slug,
          is_test_account: nextVal,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        fetchAccounts(true);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("komi_store_settings_updated"));
          localStorage.setItem("komi_store_settings_updated", String(Date.now()));
          localStorage.setItem("komi_modules_updated_at", String(Date.now()));
        }
      } else {
        alert(json.error || "Error al actualizar estado de cuenta de prueba");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (acc: SaaSAccount) => {
    if (!confirm(`ATENCION: ¿Seguro que deseas eliminar definitivamente la empresa "${acc.name}"? Esta acción cancelará todos los accesos y registros asociados.`)) return;

    try {
      const res = await fetch(`/api/superadmin/accounts?id=${acc.id}`, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        fetchAccounts(true);
      } else {
        alert(json.error || "No se pudo eliminar la cuenta.");
      }
    } catch (err: any) {
      alert(err.message || "Error de conexión al eliminar la cuenta.");
    }
  };

  const filteredAccounts = accounts.filter(acc => {
    const matchesSearch = 
      acc.name.toLowerCase().includes(search.toLowerCase()) ||
      acc.slug.toLowerCase().includes(search.toLowerCase()) ||
      acc.ownerEmail.toLowerCase().includes(search.toLowerCase()) ||
      acc.ownerName.toLowerCase().includes(search.toLowerCase()) ||
      acc.id.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === "all" || acc.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
              Gestión de Empresas
            </span>
            <span className="text-xs text-stone-400">Directorio SaaS de Restaurantes</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Cuentas y Tiendas Registradas
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchAccounts(true)}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar listado"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Crear Nueva Tienda</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, slug, dueño o email..."
            className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-stone-400 shrink-0">Estado:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-stone-200 focus:outline-none focus:border-blue-500"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Activas</option>
            <option value="trial">En Prueba</option>
            <option value="suspended">Suspendidas</option>
            <option value="canceled">Canceladas</option>
          </select>
        </div>
      </div>

      {accountsError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs flex items-center justify-between gap-3">
          <span>{accountsError}</span>
          <button
            type="button"
            onClick={() => fetchAccounts(true)}
            className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 font-bold text-rose-100 cursor-pointer shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Listado de Cuentas: Vista Tarjetas para Móvil + Tabla para Tablet/Desktop */}
      <div className="rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        {/* VISTA MÓVIL (< 768px): Tarjetas táctiles individuales */}
        <div className="md:hidden divide-y divide-stone-800/80">
          {loading ? (
            <div className="py-12 text-center text-stone-500 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">Cargando directorio de tiendas...</span>
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="py-12 text-center text-stone-500 text-xs px-4">
              No se encontraron cuentas registradas con los filtros actuales.
            </div>
          ) : (
            filteredAccounts.map((acc) => (
              <div key={acc.id} className="p-4 space-y-3 hover:bg-stone-850/40 transition-colors">
                {/* Cabecera Tarjeta: Nombre, Slug y Estado */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm truncate">{acc.name}</span>
                      {acc.is_test_account && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-purple-500/20 text-purple-300 border border-purple-500/35 uppercase tracking-wide shrink-0">
                          DEMO
                        </span>
                      )}
                      <a
                        href={`/t/${acc.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-stone-500 hover:text-emerald-400 transition-colors shrink-0"
                        title="Ver carta online"
                      >
                        <ExternalLink size={13} />
                      </a>
                    </div>
                    <span className="text-[11px] font-mono text-stone-400 block truncate">
                      {acc.slug} • <span className="text-stone-500">{acc.id}</span>
                    </span>
                  </div>

                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                    acc.status === 'active' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' :
                    acc.status === 'trial' ? 'bg-blue-500/15 text-blue-400 border-blue-500/30' :
                    acc.status === 'suspended' ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' :
                    'bg-stone-800 text-stone-400 border-stone-700'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      acc.status === 'active' ? 'bg-emerald-400 animate-pulse' :
                      acc.status === 'trial' ? 'bg-blue-400' :
                      acc.status === 'suspended' ? 'bg-rose-400' : 'bg-stone-500'
                    }`} />
                    {acc.status === 'active' ? 'Activa' :
                     acc.status === 'trial' ? 'En Prueba' :
                     acc.status === 'suspended' ? 'Suspendida' : 'Cancelada'}
                  </span>
                </div>

                {/* Propietario y Plan */}
                <div className="grid grid-cols-2 gap-2 text-xs bg-stone-950/60 p-2.5 rounded-xl border border-stone-800/60">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Propietario</span>
                    <span className="font-semibold text-stone-200 block truncate">{acc.ownerName}</span>
                    <span className="text-[11px] text-stone-400 block truncate">{acc.ownerEmail}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Plan</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 inline-block mb-1">
                      {acc.planName}
                    </span>
                    <div className="flex items-center gap-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleToggleStorePermission(acc)}
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                          acc.has_online_store
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-stone-850 text-stone-400 border-stone-750'
                        }`}
                      >
                        <Store size={10} />
                        {acc.has_online_store ? 'Tienda: SÍ' : 'Tienda: NO'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleTestAccount(acc)}
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                          acc.is_test_account
                            ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                            : 'bg-stone-850 text-stone-400 border-stone-750'
                        }`}
                        title="Alternar Tienda de Prueba"
                      >
                        <FlaskConical size={10} />
                        {acc.is_test_account ? 'DEMO' : 'REAL'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Barra de Acciones Móvil Táctil */}
                <div className="flex items-center justify-between gap-1.5 pt-1">
                  <span className="text-[10px] text-stone-500">
                    Reg: {new Date(acc.createdAt).toLocaleDateString()}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleToggleStorePermission(acc)}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                        acc.has_online_store
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-stone-800 border-stone-750 text-stone-400'
                      }`}
                      title={acc.has_online_store ? 'Deshabilitar Tienda Online' : 'Habilitar Tienda Online'}
                    >
                      <Store size={15} />
                    </button>

                    <button
                      onClick={() => handleToggleTestAccount(acc)}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                        acc.is_test_account
                          ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                          : 'bg-stone-800 border-stone-750 text-stone-400'
                      }`}
                      title={acc.is_test_account ? 'Quitar modo de prueba (Actualmente DEMO)' : 'Marcar como cuenta de prueba (DEMO)'}
                    >
                      <FlaskConical size={15} />
                    </button>

                    <button
                      onClick={() => handleToggleSuspend(acc)}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                        acc.status === 'suspended'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      }`}
                      title={acc.status === 'suspended' ? 'Reactivar cuenta' : 'Suspender accesos'}
                    >
                      {acc.status === 'suspended' ? <PlayCircle size={15} /> : <PauseCircle size={15} />}
                    </button>

                    <button
                      onClick={() => setEditingAccount(acc)}
                      className="p-2 rounded-xl bg-stone-800 text-stone-300 border border-stone-700 transition-colors cursor-pointer"
                      title="Editar cuenta"
                    >
                      <Edit3 size={15} />
                    </button>

                    <button
                      onClick={() => {
                        setSunatAccount(acc);
                        setShowSunatModal(true);
                      }}
                      className="p-2 rounded-xl bg-orange-500/10 text-orange-400 border border-orange-500/30 transition-colors cursor-pointer"
                      title="Configuración SUNAT"
                    >
                      <Receipt size={15} />
                    </button>

                    <button
                      onClick={() => handleDelete(acc)}
                      className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                      title="Eliminar cuenta"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* VISTA TABLET & DESKTOP (>= 768px): Tabla amplia */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/70 border-b border-stone-800 text-stone-400 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Empresa / ID</th>
                <th className="py-3 px-4">Propietario</th>
                <th className="py-3 px-4">Plan Actual</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Fecha Creación</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <span>Cargando directorio de tiendas...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-500">
                    No se encontraron cuentas registradas con los filtros actuales.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-stone-850/50 transition-colors">
                    <td className="py-3 px-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">{acc.name}</span>
                          {acc.is_test_account && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-purple-500/20 text-purple-300 border border-purple-500/35 uppercase tracking-wide shrink-0">
                              DEMO
                            </span>
                          )}
                          <a
                            href={`/t/${acc.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-stone-500 hover:text-emerald-400 transition-colors"
                            title="Ver carta online"
                          >
                            <ExternalLink size={12} />
                          </a>
                        </div>
                        <span className="text-[11px] font-mono text-stone-400">
                          {acc.slug} • <span className="text-stone-500">{acc.id}</span>
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div>
                        <span className="font-medium text-stone-200 block">{acc.ownerName}</span>
                        <span className="text-[11px] text-stone-400 block">{acc.ownerEmail}</span>
                        {acc.phone && <span className="text-[10px] text-stone-500">{acc.phone}</span>}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 inline-block">
                          {acc.planName}
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleToggleStorePermission(acc)}
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                              acc.has_online_store
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                                : 'bg-stone-850 text-stone-400 border-stone-750 hover:text-stone-300 hover:border-stone-600'
                            }`}
                            title="Haz clic para alternar permiso de Tienda Online"
                          >
                            <Store size={10} />
                            {acc.has_online_store ? 'Tienda: SÍ' : 'Tienda: NO'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleTestAccount(acc)}
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                              acc.is_test_account
                                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 hover:bg-purple-500/30'
                                : 'bg-stone-850 text-stone-400 border-stone-750 hover:text-stone-300 hover:border-stone-600'
                            }`}
                            title="Alternar Tienda de Prueba (Demo)"
                          >
                            <FlaskConical size={10} />
                            {acc.is_test_account ? 'Modo: DEMO' : 'Modo: REAL'}
                          </button>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        acc.status === 'active' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' :
                        acc.status === 'trial' ? 'bg-blue-500/15 text-blue-400 border-blue-500/30' :
                        acc.status === 'suspended' ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' :
                        'bg-stone-800 text-stone-400 border-stone-700'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          acc.status === 'active' ? 'bg-emerald-400 animate-pulse' :
                          acc.status === 'trial' ? 'bg-blue-400' :
                          acc.status === 'suspended' ? 'bg-rose-400' : 'bg-stone-500'
                        }`} />
                        {acc.status === 'active' ? 'Activa' :
                         acc.status === 'trial' ? 'En Prueba' :
                         acc.status === 'suspended' ? 'Suspendida' : 'Cancelada'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-stone-400 text-[11px]">
                      {new Date(acc.createdAt).toLocaleDateString()}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        {/* Botón Tienda Online */}
                        <button
                          onClick={() => handleToggleStorePermission(acc)}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            acc.has_online_store
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                              : 'bg-stone-800 border-stone-700 text-stone-400 hover:text-white'
                          }`}
                          title={acc.has_online_store ? 'Deshabilitar Tienda Online' : 'Habilitar Tienda Online'}
                        >
                          <Store size={14} />
                        </button>

                        {/* Botón Modo Prueba */}
                        <button
                          onClick={() => handleToggleTestAccount(acc)}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            acc.is_test_account
                              ? 'bg-purple-500/20 border-purple-500/40 text-purple-300 hover:bg-purple-500/30'
                              : 'bg-stone-800 border-stone-700 text-stone-400 hover:text-white'
                          }`}
                          title={acc.is_test_account ? 'Quitar modo prueba (Actualmente DEMO)' : 'Marcar como tienda de prueba (DEMO)'}
                        >
                          <FlaskConical size={14} />
                        </button>

                        {/* Botón Suspender / Reactivar */}
                        <button
                          onClick={() => handleToggleSuspend(acc)}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            acc.status === 'suspended'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                          }`}
                          title={acc.status === 'suspended' ? 'Reactivar cuenta' : 'Suspender accesos de la cuenta'}
                        >
                          {acc.status === 'suspended' ? <PlayCircle size={15} /> : <PauseCircle size={15} />}
                        </button>

                        {/* Botón Editar */}
                        <button
                          onClick={() => setEditingAccount(acc)}
                          className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-white border border-stone-700 transition-colors cursor-pointer"
                          title="Editar cuenta"
                        >
                          <Edit3 size={14} />
                        </button>

                        {/* Botón SUNAT */}
                        <button
                          onClick={() => {
                            setSunatAccount(acc);
                            setShowSunatModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/30 transition-colors cursor-pointer"
                          title="Configuración Fiscal SUNAT"
                        >
                          <Receipt size={14} />
                        </button>

                        {/* Botón Eliminar */}
                        <button
                          onClick={() => handleDelete(acc)}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                          title="Eliminar cuenta de la plataforma"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL CREAR NUEVA CUENTA */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 border border-stone-700 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Building2 size={18} className="text-emerald-400" />
                Crear Nueva Tienda / Empresa
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Nombre Comercial</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Cevicheria Mi Barrunto"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Slug URL</label>
                  <input
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                    placeholder="mibarrunto"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Plan Tarifario</label>
                  <select
                    value={formData.planId}
                    onChange={(e) => setFormData({ ...formData, planId: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                  >
                    {plans.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (S/ {p.priceMonthly}/mes)</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Nombre del Propietario (Owner)</label>
                <input
                  type="text"
                  required
                  value={formData.ownerName}
                  onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                  placeholder="Ej: Juan Pérez"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Email del Propietario</label>
                  <input
                    type="email"
                    required
                    value={formData.ownerEmail}
                    onChange={(e) => setFormData({ ...formData, ownerEmail: e.target.value })}
                    placeholder="juan@mibarrunto.pe"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="999888777"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Dirección Principal</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Av. Principal 123, Lima"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                />
              </div>

              {/* Cuenta de Prueba (Modo Demo) */}
              <div className="p-3 bg-stone-950 border border-stone-800 rounded-2xl flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                    <FlaskConical size={14} className={formData.is_test_account ? "text-purple-400" : "text-stone-500"} />
                    <span>Cuenta / Tienda de Prueba (Modo Demo)</span>
                  </div>
                  <p className="text-[10px] text-stone-400 mt-0.5">
                    Activa avisos demo en la carta online y desvía pedidos de WhatsApp al soporte de Komi.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer ml-3 shrink-0">
                  <input
                    type="checkbox"
                    checked={formData.is_test_account}
                    onChange={(e) => setFormData({ ...formData, is_test_account: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500"></div>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold shadow-md cursor-pointer"
                >
                  Registrar Cuenta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDITAR CUENTA */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 border border-stone-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit3 size={16} className="text-amber-400" />
                Editar Datos de Tienda: {editingAccount.name}
              </h3>
              <button onClick={() => setEditingAccount(null)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleUpdate} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Nombre Comercial</label>
                <input
                  type="text"
                  required
                  value={editingAccount.name}
                  onChange={(e) => setEditingAccount({ ...editingAccount, name: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Plan Tarifario</label>
                  <select
                    value={editingAccount.planId}
                    onChange={(e) => setEditingAccount({ ...editingAccount, planId: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                  >
                    {plans.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Estado</label>
                  <select
                    value={editingAccount.status}
                    onChange={(e) => setEditingAccount({ ...editingAccount, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                  >
                    <option value="active">Activa</option>
                    <option value="trial">En Prueba</option>
                    <option value="suspended">Suspendida</option>
                    <option value="canceled">Cancelada</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Nombre del Dueño</label>
                <input
                  type="text"
                  required
                  value={editingAccount.ownerName}
                  onChange={(e) => setEditingAccount({ ...editingAccount, ownerName: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Email Dueño</label>
                  <input
                    type="email"
                    required
                    value={editingAccount.ownerEmail}
                    onChange={(e) => setEditingAccount({ ...editingAccount, ownerEmail: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Teléfono</label>
                  <input
                    type="text"
                    value={editingAccount.phone}
                    onChange={(e) => setEditingAccount({ ...editingAccount, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Dirección</label>
                <input
                  type="text"
                  value={editingAccount.address}
                  onChange={(e) => setEditingAccount({ ...editingAccount, address: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                />
              </div>

              {/* Permisos y Módulos Adicionales */}
              <div className="pt-3 border-t border-stone-800 space-y-2.5">
                <label className="text-stone-200 font-bold block text-xs">Permisos & Módulos Adicionales</label>

                {/* Switch Tienda Online */}
                <div className="p-3 bg-stone-950 border border-stone-800 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                      <Store size={14} className={editingAccount.has_online_store ? "text-emerald-400" : "text-stone-500"} />
                      <span>Tienda Online & Carta Digital</span>
                    </div>
                    <p className="text-[10px] text-stone-400 mt-0.5">
                      Habilita la sección de tienda web en /t/{editingAccount.slug} y pedidos por WhatsApp.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-3 shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(editingAccount.has_online_store)}
                      onChange={(e) => setEditingAccount({ ...editingAccount, has_online_store: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                {/* Switch Facturación Electrónica */}
                <div className="p-3 bg-stone-950 border border-stone-800 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                      <Receipt size={14} className={editingAccount.has_billing_permission ? "text-blue-400" : "text-stone-500"} />
                      <span>Facturación Electrónica SUNAT (PSE)</span>
                    </div>
                    <p className="text-[10px] text-stone-400 mt-0.5">
                      Habilita la emisión oficial de Boletas y Facturas electrónicas.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-3 shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(editingAccount.has_billing_permission)}
                      onChange={(e) => setEditingAccount({ ...editingAccount, has_billing_permission: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-500"></div>
                  </label>
                </div>

                {/* Switch Cuenta de Prueba (Modo Demo) */}
                <div className="p-3 bg-stone-950 border border-stone-800 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                      <FlaskConical size={14} className={editingAccount.is_test_account ? "text-purple-400" : "text-stone-500"} />
                      <span>Cuenta / Tienda de Prueba (Modo Demo)</span>
                      {editingAccount.is_test_account && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                          ACTIVO
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-stone-400 mt-0.5">
                      Muestra banner de prueba en la carta online y desvía los pedidos de WhatsApp hacia el soporte de Komi para captación.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-3 shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(editingAccount.is_test_account)}
                      onChange={(e) => setEditingAccount({ ...editingAccount, is_test_account: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500"></div>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold shadow-md cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Configuración SUNAT */}
      <SunatBillingModal
        isOpen={showSunatModal}
        onClose={() => setShowSunatModal(false)}
        restaurant={sunatAccount}
        onSuccess={fetchAccounts}
      />
    </div>
  );
}
