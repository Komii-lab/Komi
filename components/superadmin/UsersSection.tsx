"use client";

import { useEffect, useState, useMemo } from "react";
import { 
  Users, 
  UserPlus, 
  Search, 
  Trash2, 
  ShieldAlert, 
  AlertTriangle,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  Key,
  Calculator,
  Shield,
  Coffee,
  Flame,
  Crown
} from "lucide-react";
import { SaaSUser, SaaSAccount } from "@/lib/services/superadmin.service";

interface CompanyUserGroup {
  id: string;
  companyName: string;
  slug?: string;
  ownerId?: string;
  ownerName: string;
  ownerEmail: string;
  ownerUser?: SaaSUser;
  colaboradores: SaaSUser[];
  createdAt: string;
}

export default function UsersSection() {
  const [users, setUsers] = useState<SaaSUser[]>([]);
  const [accounts, setAccounts] = useState<SaaSAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [expandedAccounts, setExpandedAccounts] = useState<Record<string, boolean>>({});

  // Create User Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "staff" as SaaSUser['role'],
    accountId: "",
    phone: "",
    dni: "",
  });

  // Delete User Modal with Cascade confirmation
  const [deletingUser, setDeletingUser] = useState<SaaSUser | null>(null);
  const [cascadeDeleteAccount, setCascadeDeleteAccount] = useState(false);

  const fetchUsers = () => {
    setLoading(true);
    Promise.all([
      fetch("/api/superadmin/users", { credentials: "same-origin" }).then(r => r.json()),
      fetch("/api/superadmin/accounts", { credentials: "same-origin" }).then(r => r.json()),
    ])
      .then(([userRes, accRes]) => {
        if (userRes.ok) setUsers(userRes.data);
        if (accRes.ok) {
          setAccounts(accRes.data);
          if (accRes.data.length > 0 && !formData.accountId) {
            setFormData(prev => ({ ...prev, accountId: accRes.data[0].id }));
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/superadmin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.ok) {
        setShowCreateModal(false);
        setFormData({ name: "", email: "", role: "staff", accountId: accounts[0]?.id || "", phone: "", dni: "" });
        fetchUsers();
      } else {
        alert(json.error || "Error al aprovisionar el usuario");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    try {
      const res = await fetch(`/api/superadmin/users?id=${deletingUser.id}&cascade=${cascadeDeleteAccount}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.ok) {
        setDeletingUser(null);
        setCascadeDeleteAccount(false);
        fetchUsers();
      } else {
        alert(json.error || "Error al eliminar usuario");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Build grouped data: Companies with their Owner and associated Colaboradores
  const companyGroups = useMemo(() => {
    const usersByAccount = new Map<string, SaaSUser[]>();
    users.forEach((u) => {
      const accId = u.accountId || "platform";
      const list = usersByAccount.get(accId) || [];
      list.push(u);
      usersByAccount.set(accId, list);
    });

    const groups: CompanyUserGroup[] = [];
    const processedAccountIds = new Set<string>();

    // 1. Process from registered SaaS accounts
    accounts.forEach((acc) => {
      processedAccountIds.add(acc.id);
      const accUsers = usersByAccount.get(acc.id) || [];

      // Find owner among users or fallback to account info
      const ownerUser =
        accUsers.find((u) => u.id === acc.ownerId) ||
        accUsers.find((u) => u.role === "owner" && u.email?.toLowerCase() !== "marlonpecho264@gmail.com") ||
        accUsers.find((u) => u.role === "owner") ||
        accUsers[0];

      // Colaboradores are ONLY store employees: admin, cashier, staff, chef! NEVER superadmin!
      const colaboradores = accUsers.filter(
        (u) => u.id !== ownerUser?.id && u.role !== "owner" && u.role !== "superadmin"
      );

      groups.push({
        id: acc.id,
        companyName: acc.name,
        slug: acc.slug,
        ownerId: ownerUser?.id || acc.ownerId || acc.id,
        ownerName: ownerUser?.name || acc.ownerName || "Sin nombre",
        ownerEmail: ownerUser?.email || acc.ownerEmail || "-",
        ownerUser: ownerUser,
        colaboradores,
        createdAt: acc.createdAt || ownerUser?.createdAt || new Date().toISOString(),
      });
    });

    // 2. Add any standalone owners not mapped to a known account (exclude platform superadmins)
    users.forEach((u) => {
      if (!processedAccountIds.has(u.accountId || "platform") && u.accountId !== "platform") {
        if (u.role === "owner") {
          processedAccountIds.add(u.accountId || u.id);
          const colabs = (usersByAccount.get(u.accountId || "platform") || []).filter(
            (o) => o.id !== u.id && o.role !== "owner" && o.role !== "superadmin"
          );

          groups.push({
            id: u.accountId || u.id,
            companyName: u.accountName || "Empresa",
            slug: u.accountName?.toLowerCase().replace(/\s+/g, "") || "tienda",
            ownerId: u.id,
            ownerName: u.name || "Sin nombre",
            ownerEmail: u.email || "-",
            ownerUser: u,
            colaboradores: colabs,
            createdAt: u.createdAt || new Date().toISOString(),
          });
        }
      }
    });

    return groups;
  }, [accounts, users]);

  // Filter groups
  const filteredCompanyGroups = useMemo(() => {
    return companyGroups.filter((group) => {
      // Filter by account
      if (accountFilter !== "all" && group.id !== accountFilter) {
        return false;
      }

      // Filter by role
      if (roleFilter !== "all") {
        if (roleFilter === "owner") {
          // Keep owner
        } else {
          // Check if any colaborador matches
          const hasRole = group.colaboradores.some((c) => c.role === roleFilter);
          if (!hasRole) return false;
        }
      }

      // Filter by search query
      if (search.trim()) {
        const query = search.toLowerCase();
        const matchesOwner =
          group.ownerName.toLowerCase().includes(query) ||
          group.ownerEmail.toLowerCase().includes(query);
        const matchesCompany =
          group.companyName.toLowerCase().includes(query) ||
          (group.slug && group.slug.toLowerCase().includes(query)) ||
          group.id.toLowerCase().includes(query);
        const matchesColab = group.colaboradores.some(
          (c) =>
            c.name.toLowerCase().includes(query) ||
            c.email.toLowerCase().includes(query) ||
            c.role.toLowerCase().includes(query)
        );

        return matchesOwner || matchesCompany || matchesColab;
      }

      return true;
    });
  }, [companyGroups, search, roleFilter, accountFilter]);

  // Total colaboradores count
  const totalColaboradoresCount = useMemo(() => {
    return filteredCompanyGroups.reduce((acc, g) => acc + g.colaboradores.length, 0);
  }, [filteredCompanyGroups]);

  // Toggle single row expand
  const toggleExpand = (id: string) => {
    setExpandedAccounts((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Expand / collapse all
  const areAllExpanded = useMemo(() => {
    const withColabs = filteredCompanyGroups.filter((g) => g.colaboradores.length > 0);
    if (withColabs.length === 0) return false;
    return withColabs.every((g) => expandedAccounts[g.id]);
  }, [filteredCompanyGroups, expandedAccounts]);

  const toggleExpandAll = () => {
    if (areAllExpanded) {
      setExpandedAccounts({});
    } else {
      const all: Record<string, boolean> = {};
      filteredCompanyGroups.forEach((g) => {
        if (g.colaboradores.length > 0) all[g.id] = true;
      });
      setExpandedAccounts(all);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return "-";
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    } catch {
      return "-";
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Cabecera Principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-400 flex items-center justify-center shrink-0">
              <Users size={18} />
            </div>
            <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight">
              Gestión de Usuarios
            </h1>
          </div>
          <p className="text-xs text-stone-400 mt-1 max-w-2xl leading-relaxed">
            Visualiza las empresas y dueños registrados. Despliega cada empresa para ver y administrar a sus colaboradores.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={fetchUsers}
            className="p-2 sm:p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar usuarios"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs flex items-center gap-2 shadow-lg shadow-orange-500/20 transition-all cursor-pointer"
          >
            <UserPlus size={15} />
            <span>Crear Usuario</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros (Buscador + Roles + Empresas) */}
      <div className="p-3 rounded-2xl bg-[#0c1322] border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 shadow-sm">
        <div className="relative w-full sm:flex-1">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por email, nombre, rol o empresa..."
            className="w-full pl-9 pr-4 py-2 bg-stone-950/80 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-stone-950/80 border border-stone-800 rounded-xl text-xs text-stone-300 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="all">Todos los roles</option>
            <option value="owner">Dueños</option>
            <option value="admin">Administradores</option>
            <option value="cashier">Cajeros</option>
            <option value="staff">Meseros</option>
            <option value="chef">Cocina</option>
          </select>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-stone-950/80 border border-stone-800 rounded-xl text-xs text-stone-300 focus:outline-none focus:border-blue-500 cursor-pointer max-w-[200px] truncate"
          >
            <option value="all">Todas las Empresas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Fila de Contador y Expandir / Colapsar Todos */}
      <div className="flex items-center justify-between text-xs text-stone-400 px-1 pt-1">
        <div>
          Mostrando <strong className="text-white font-bold">{filteredCompanyGroups.length}</strong> empresas / dueños{" "}
          <span className="text-stone-500">
            ({totalColaboradoresCount} colaboradores asociados)
          </span>
        </div>

        <button
          type="button"
          onClick={toggleExpandAll}
          className="flex items-center gap-1.5 text-xs text-stone-400 hover:text-white transition-colors cursor-pointer select-none"
        >
          <ChevronDown
            size={14}
            className={`transition-transform duration-200 ${areAllExpanded ? "rotate-180" : ""}`}
          />
          <span>{areAllExpanded ? "Colapsar todos" : "Expandir todos"}</span>
        </button>
      </div>

      {/* Tabla Jerárquica: Empresa (Dueño) -> Colaboradores Desplegables */}
      <div className="rounded-2xl bg-[#0b111e]/90 border border-stone-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-800/80 bg-stone-950/70 text-stone-400 font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Usuario (Dueño)</th>
                <th className="py-3.5 px-4">Rol</th>
                <th className="py-3.5 px-4">Empresa</th>
                <th className="py-3.5 px-4">Equipo</th>
                <th className="py-3.5 px-4">Fecha de Registro</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-stone-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <span>Cargando padrón de empresas y colaboradores...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredCompanyGroups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-stone-500">
                    No se encontraron empresas o usuarios coincidentes.
                  </td>
                </tr>
              ) : (
                filteredCompanyGroups.map((group) => {
                  const hasColabs = group.colaboradores.length > 0;
                  const isExpanded = !!expandedAccounts[group.id];

                  return (
                    <div key={group.id} style={{ display: 'contents' }}>
                      {/* Fila Principal: Dueño / Empresa */}
                      <tr className={`hover:bg-stone-800/20 transition-colors ${isExpanded ? "bg-stone-850/30" : ""}`}>
                        {/* Usuario (Dueño) */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {hasColabs ? (
                              <button
                                type="button"
                                onClick={() => toggleExpand(group.id)}
                                className="text-stone-400 hover:text-white transition-colors cursor-pointer p-0.5"
                                title={isExpanded ? "Colapsar equipo" : "Ver colaboradores"}
                              >
                                <ChevronRight
                                  size={16}
                                  className={`transition-transform duration-200 ${
                                    isExpanded ? "rotate-90 text-blue-400" : ""
                                  }`}
                                />
                              </button>
                            ) : (
                              <span className="w-4 h-4 flex items-center justify-center text-stone-600 text-lg leading-none select-none">
                                •
                              </span>
                            )}

                            <div>
                              <span className="font-semibold text-stone-100 text-xs sm:text-sm block">
                                {group.ownerName || "Sin nombre"}
                              </span>
                              <span className="text-[11px] text-stone-400 font-mono">
                                {group.ownerEmail}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Rol (Pill Púrpura "Dueño") */}
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-500/10 text-purple-300 border border-purple-500/30">
                            <Crown size={11} className="text-purple-400" />
                            <span>Dueño</span>
                          </span>
                        </td>

                        {/* Empresa */}
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-white text-xs sm:text-sm block">
                            {group.companyName}
                          </span>
                          <span className="text-[11px] text-stone-500 font-mono">
                            {group.slug || group.id}
                          </span>
                        </td>

                        {/* Equipo (Pill con conteo o "Solo dueño") */}
                        <td className="py-3.5 px-4">
                          {hasColabs ? (
                            <button
                              type="button"
                              onClick={() => toggleExpand(group.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                                isExpanded
                                  ? "bg-orange-600/20 text-orange-300 border border-orange-500/40"
                                  : "bg-stone-800/80 hover:bg-stone-700/80 border border-stone-700 text-stone-300 hover:text-white"
                              }`}
                            >
                              <Users size={12} className={isExpanded ? "text-orange-400" : "text-stone-400"} />
                              <span>{group.colaboradores.length} {group.colaboradores.length === 1 ? "colaborador" : "colaboradores"}</span>
                              <ChevronRight
                                size={12}
                                className={`transition-transform duration-200 ${
                                  isExpanded ? "rotate-90 text-orange-400" : ""
                                }`}
                              />
                            </button>
                          ) : (
                            <span className="text-xs text-stone-500 italic">Solo dueño</span>
                          )}
                        </td>

                        {/* Fecha de Registro */}
                        <td className="py-3.5 px-4 text-xs text-stone-400">
                          {formatDate(group.createdAt)}
                        </td>

                        {/* Acciones */}
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => {
                              if (group.ownerUser) {
                                setDeletingUser(group.ownerUser);
                              } else {
                                setDeletingUser({
                                  id: group.ownerId || group.id,
                                  name: group.ownerName,
                                  email: group.ownerEmail,
                                  role: "owner",
                                  accountId: group.id,
                                  accountName: group.companyName,
                                  lastLogin: group.createdAt,
                                  isActive: true,
                                  createdAt: group.createdAt,
                                });
                              }
                              setCascadeDeleteAccount(false);
                            }}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title="Eliminar usuario / cuenta"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>

                      {/* Subtabla Anidada de Colaboradores (Matching Image 4) */}
                      {isExpanded && hasColabs && (
                        <tr>
                          <td colSpan={6} className="p-0 bg-[#080d18] border-t border-b border-stone-800/80">
                            <div className="px-6 py-4 space-y-3 animate-in fade-in duration-150">
                              {/* Banner Cabecera de Subtabla */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-stone-800/60">
                                <div className="flex items-center gap-2 text-xs font-bold text-sky-400">
                                  <Users size={14} className="text-sky-400" />
                                  <span>Colaboradores de {group.companyName} ({group.colaboradores.length})</span>
                                </div>
                                <span className="text-[11px] text-stone-400">
                                  Cajeros, administradores y encargados asociados a esta empresa
                                </span>
                              </div>

                              {/* Subtabla de Colaboradores */}
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead className="text-[11px] uppercase tracking-wider text-stone-400 font-semibold border-b border-stone-800/40">
                                    <tr>
                                      <th className="py-2.5 px-3">Colaborador</th>
                                      <th className="py-2.5 px-3">Rol</th>
                                      <th className="py-2.5 px-3">Fecha de Registro</th>
                                      <th className="py-2.5 px-3 text-right">Acciones</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-stone-800/30">
                                    {group.colaboradores.map((colab) => (
                                      <tr key={colab.id} className="hover:bg-stone-800/20 transition-colors">
                                        {/* Colaborador Nombre + Email */}
                                        <td className="py-2.5 px-3">
                                          <span className="font-semibold text-stone-200 block text-xs">
                                            {colab.name}
                                          </span>
                                          <span className="text-[11px] text-stone-400 font-mono">
                                            {colab.email}
                                          </span>
                                        </td>

                                        {/* Rol (Pills con estilo por rol) */}
                                        <td className="py-2.5 px-3">
                                          {colab.role === "cashier" && (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                              <Calculator size={11} />
                                              <span>Cajero</span>
                                            </span>
                                          )}
                                          {colab.role === "admin" && (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/30">
                                              <Shield size={11} />
                                              <span>Admin</span>
                                            </span>
                                          )}
                                          {colab.role === "staff" && (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/10 text-sky-400 border border-sky-500/30">
                                              <Coffee size={11} />
                                              <span>Mesero</span>
                                            </span>
                                          )}
                                          {colab.role === "chef" && (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-orange-500/10 text-orange-400 border border-orange-500/30">
                                              <Flame size={11} />
                                              <span>Cocina</span>
                                            </span>
                                          )}
                                          {colab.role !== "cashier" && colab.role !== "admin" && colab.role !== "staff" && colab.role !== "chef" && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-stone-800 text-stone-300 border border-stone-700">
                                              {colab.role}
                                            </span>
                                          )}
                                        </td>

                                        {/* Fecha de Registro */}
                                        <td className="py-2.5 px-3 text-stone-400 text-xs">
                                          {formatDate(colab.createdAt)}
                                        </td>

                                        {/* Acciones */}
                                        <td className="py-2.5 px-3 text-right">
                                          <button
                                            onClick={() => {
                                              setDeletingUser(colab);
                                              setCascadeDeleteAccount(false);
                                            }}
                                            className="p-1 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                            title="Eliminar colaborador"
                                          >
                                            <Trash2 size={13} />
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </div>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL APROVISIONAR NUEVO USUARIO */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 border border-stone-700 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <UserPlus size={18} className="text-blue-400" />
                Crear Usuario en Empresa
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-stone-400 hover:text-white cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Empresa Asignada</label>
                <select
                  required
                  value={formData.accountId}
                  onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-blue-500 outline-none cursor-pointer"
                >
                  {accounts.map(a => (
                    <option key={a.id} value={a.id}>{a.name} ({a.slug})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Nombre Completo</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Sofía Ramírez"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Correo Electrónico (Login)</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="sofia@restaurante.pe"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Rol Operativo</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-blue-500 outline-none cursor-pointer"
                  >
                    <option value="owner">Dueño</option>
                    <option value="admin">Administrador</option>
                    <option value="cashier">Cajero</option>
                    <option value="staff">Mesero</option>
                    <option value="chef">Cocinero</option>
                  </select>
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Teléfono</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="999888777"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold shadow-md cursor-pointer"
                >
                  Crear Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAR ELIMINACIÓN CON CASCADA */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/30">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar Usuario del Sistema?</h3>
                <p className="text-xs text-rose-300">Esta acción revoca de inmediato sus credenciales.</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800 space-y-1 text-xs">
              <p><strong className="text-white">Nombre:</strong> {deletingUser.name}</p>
              <p><strong className="text-white">Email:</strong> {deletingUser.email}</p>
              <p><strong className="text-white">Rol:</strong> <span className="uppercase font-bold text-amber-400">{deletingUser.role}</span></p>
              <p><strong className="text-white">Empresa:</strong> {deletingUser.accountName}</p>
            </div>

            {/* Alerta de Cascada para Dueños (Owner) */}
            {deletingUser.role === 'owner' && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                  <ShieldAlert size={16} />
                  <span>Eliminación en Cascada (Dueño de la Empresa)</span>
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  Este usuario es el <strong>dueño titular</strong> de la cuenta <strong className="text-white">"{deletingUser.accountName}"</strong>. Puedes elegir si también deseas eliminar en cascada la empresa y todos sus colaboradores asociados.
                </p>
                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cascadeDeleteAccount}
                    onChange={(e) => setCascadeDeleteAccount(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-500 bg-stone-900 border-stone-700"
                  />
                  <span className="text-xs font-bold text-rose-400">
                    Eliminar también la empresa y todos sus registros (Cascada total)
                  </span>
                </label>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
              >
                Confirmar Eliminación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
