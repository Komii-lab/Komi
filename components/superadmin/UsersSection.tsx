"use client";

import { useEffect, useState } from "react";
import { 
  Users, 
  UserPlus, 
  Search, 
  Trash2, 
  ShieldAlert, 
  AlertTriangle,
  Building2, 
  Mail, 
  Clock, 
  RefreshCw,
  Phone,
  ShieldCheck
} from "lucide-react";
import { SaaSUser, SaaSAccount } from "@/lib/services/superadmin.service";

export default function UsersSection() {
  const [users, setUsers] = useState<SaaSUser[]>([]);
  const [accounts, setAccounts] = useState<SaaSAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");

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

  const filteredUsers = users.filter(u => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.accountName.toLowerCase().includes(search.toLowerCase());

    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesAccount = accountFilter === "all" || u.accountId === accountFilter;
    return matchesSearch && matchesRole && matchesAccount;
  });

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-purple-500/20 text-purple-400 border border-purple-500/30">
              Control de Accesos
            </span>
            <span className="text-xs text-stone-400">Padrón Global de Usuarios SaaS</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Usuarios del Sistema
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchUsers}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar usuarios"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-purple-500/20 transition-all cursor-pointer"
          >
            <UserPlus size={16} />
            <span>Aprovisionar Usuario</span>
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
            placeholder="Buscar por nombre, email o tienda..."
            className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-purple-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-stone-200 focus:outline-none focus:border-purple-500"
          >
            <option value="all">Todos los roles</option>
            <option value="owner">Dueños (Owner)</option>
            <option value="admin">Administradores</option>
            <option value="cashier">Cajeros</option>
            <option value="staff">Meseros / Personal</option>
            <option value="chef">Cocina (Chef)</option>
          </select>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-stone-200 focus:outline-none focus:border-purple-500 max-w-[180px] truncate"
          >
            <option value="all">Todas las tiendas</option>
            {accounts.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabla de Usuarios */}
      <div className="rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/70 border-b border-stone-800 text-stone-400 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">Usuario / Nombre</th>
                <th className="py-3.5 px-4">Correo Electrónico</th>
                <th className="py-3.5 px-4">Rol en Sistema</th>
                <th className="py-3.5 px-4">Tienda Asignada</th>
                <th className="py-3.5 px-4">Último Acceso</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                      <span>Cargando padrón de usuarios...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-500">
                    No se encontraron usuarios coincidentes.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-stone-850/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-stone-800 to-stone-700 border border-stone-600 flex items-center justify-center font-bold text-white text-xs shrink-0">
                          {u.name.charAt(0)}
                        </div>
                        <div>
                          <span className="font-bold text-white text-sm block">{u.name}</span>
                          <span className="text-[11px] font-mono text-stone-500">{u.id}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="text-stone-300 font-medium">{u.email}</span>
                      {u.phone && <span className="block text-[10px] text-stone-500">{u.phone}</span>}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase border ${
                        u.role === 'owner' ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' :
                        u.role === 'admin' ? 'bg-blue-500/15 text-blue-300 border-blue-500/30' :
                        u.role === 'cashier' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' :
                        u.role === 'chef' ? 'bg-orange-500/15 text-orange-300 border-orange-500/30' :
                        'bg-stone-800 text-stone-300 border-stone-700'
                      }`}>
                        {u.role}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-stone-300">
                        <Building2 size={13} className="text-stone-500 shrink-0" />
                        <span className="truncate max-w-[160px]">{u.accountName}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-stone-400 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Clock size={12} className="text-stone-500" />
                        <span>{new Date(u.lastLogin).toLocaleDateString()} {new Date(u.lastLogin).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => {
                          setDeletingUser(u);
                          setCascadeDeleteAccount(false);
                        }}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                        title="Eliminar usuario / Revocar acceso"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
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
                <UserPlus size={18} className="text-purple-400" />
                Aprovisionar Usuario en Tienda
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Tienda / Empresa Asignada</label>
                <select
                  required
                  value={formData.accountId}
                  onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-purple-500 outline-none"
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
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-purple-500 outline-none"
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
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-purple-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Rol Operativo</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-purple-500 outline-none"
                  >
                    <option value="owner">Dueño (Owner)</option>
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
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-purple-500 outline-none"
                  />
                </div>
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
                  className="px-4 py-2 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold shadow-md cursor-pointer"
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
              <p><strong className="text-white">Tienda:</strong> {deletingUser.accountName}</p>
            </div>

            {/* Alerta de Cascada para Propietarios (Owner) */}
            {deletingUser.role === 'owner' && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                  <ShieldAlert size={16} />
                  <span>Eliminación en Cascada (Propietario de la Empresa)</span>
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  Este usuario es el <strong>dueño titular</strong> de la cuenta <strong className="text-white">"{deletingUser.accountName}"</strong>. Puedes elegir si también deseas eliminar en cascada la tienda y todos sus accesos.
                </p>
                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cascadeDeleteAccount}
                    onChange={(e) => setCascadeDeleteAccount(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-500 bg-stone-900 border-stone-700"
                  />
                  <span className="text-xs font-bold text-rose-400">
                    Eliminar también la tienda y todos sus registros (Cascada total)
                  </span>
                </label>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white text-xs"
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
