"use client";

import { useEffect, useState } from "react";
import { 
  X, 
  Glasses, 
  Activity, 
  Package, 
  ShoppingBag, 
  Building2, 
  Users, 
  Clock, 
  DollarSign, 
  Layers, 
  AlertCircle,
  TrendingUp,
  Tag,
  CheckCircle2,
  Calendar
} from "lucide-react";
import { AccountInspection } from "@/lib/services/superadmin.service";

interface BinocularsModalProps {
  accountId: string | null;
  onClose: () => void;
}

export default function BinocularsModal({ accountId, onClose }: BinocularsModalProps) {
  const [data, setData] = useState<AccountInspection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId) return;

    setLoading(true);
    setError(null);

    // Sin refresh: usa el caché de 60s del servidor (evita full-scans en cada apertura)
    fetch(`/api/superadmin/inspect/${accountId}`, { credentials: "same-origin" })
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo obtener la radiografía de la cuenta");
        return res.json();
      })
      .then((json) => {
        if (json.ok && json.data) {
          setData(json.data);
        } else {
          setError(json.error || "Datos no disponibles");
        }
      })
      .catch((err) => {
        setError(err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [accountId]);

  if (!accountId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 select-none animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92dvh] bg-stone-900 border border-stone-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Cabecera HUD Alta Tecnología */}
        <div className="px-5 py-4 bg-gradient-to-r from-stone-900 via-stone-900/90 to-stone-850 border-b border-stone-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Glasses size={22} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                  Inspección de Cuenta
                </span>
                <span className="text-xs text-stone-400 font-mono">ID: {accountId}</span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                {data?.account.name || "Inspección de Cuenta en Tiempo Real"}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
            title="Cerrar modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Contenido Scrolleable */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-400">
              <div className="w-10 h-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs tracking-wider uppercase">Sintonizando telemetría de la cuenta...</p>
            </div>
          ) : error || !data ? (
            <div className="py-16 text-center text-rose-400 space-y-2">
              <AlertCircle size={32} className="mx-auto" />
              <p className="text-sm font-semibold">{error || "No se pudo cargar la información"}</p>
            </div>
          ) : (
            <>
              {/* 1. SECCIÓN: ÚLTIMA ACTIVIDAD REGISTRADA & ÚLTIMA VENTA */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Card Última Actividad */}
                <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/90 space-y-3 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-28 h-28 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
                  {data.lastActivity ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                          <Activity size={14} className="animate-pulse" />
                          Última Actividad Registrada
                        </span>
                        <span className="text-[11px] text-stone-400 flex items-center gap-1">
                          <Clock size={12} />
                          {data.lastActivity.timestamp ? new Date(data.lastActivity.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                          {data.lastActivity.action}
                        </h4>
                        <p className="text-xs text-stone-400 leading-relaxed">
                          {data.lastActivity.details}
                        </p>
                      </div>

                      <div className="pt-1 flex items-center justify-between text-[11px] text-stone-500 border-t border-stone-800/80">
                        <span>Tipo: <span className="text-stone-300 font-mono uppercase">{data.lastActivity.type}</span></span>
                        <span>{data.lastActivity.timestamp ? new Date(data.lastActivity.timestamp).toLocaleDateString() : '—'}</span>
                      </div>
                    </>
                  ) : (
                    <div className="py-6 text-center space-y-1">
                      <Activity size={20} className="mx-auto text-stone-600" />
                      <p className="text-xs font-bold text-stone-300">Sin actividad registrada</p>
                      <p className="text-[11px] text-stone-500">Esta cuenta aún no procesa ventas en la plataforma.</p>
                    </div>
                  )}
                </div>

                {/* Card Última Venta */}
                <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/90 space-y-3 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-28 h-28 bg-amber-500/5 rounded-full blur-xl pointer-events-none" />
                  {data.lastSale ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400">
                          <ShoppingBag size={14} />
                          Última Venta Realizada
                        </span>
                        <span className="text-xs font-bold text-white bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/30">
                          S/ {data.lastSale.amount.toFixed(2)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase">Comprobante</span>
                          <span className="font-mono text-stone-300">{data.lastSale.ticketNumber}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase">Método de Pago</span>
                          <span className="font-semibold text-emerald-400">{data.lastSale.paymentMethod}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase">Ítems</span>
                          <span className="text-stone-300">{data.lastSale.itemsCount} productos</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase">Hora</span>
                          <span className="text-stone-300">{data.lastSale.timestamp ? new Date(data.lastSale.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</span>
                        </div>
                      </div>

                      <div className="pt-1 text-[11px] text-stone-400 truncate border-t border-stone-800/80">
                        {data.lastSale.branch}
                      </div>
                    </>
                  ) : (
                    <div className="py-6 text-center space-y-1">
                      <ShoppingBag size={20} className="mx-auto text-stone-600" />
                      <p className="text-xs font-bold text-stone-300">Sin ventas registradas</p>
                      <p className="text-[11px] text-stone-500">No hay pedidos cobrados para esta cuenta.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. SECCIÓN: INVENTARIO DE LA CUENTA & VALORIZACIÓN ECONÓMICA */}
              <div className="p-5 rounded-2xl bg-stone-950/70 border border-stone-800/90 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400">
                      <Package size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-white">Inventario y Valorización Económica del Catálogo</h3>
                  </div>
                  <span className="text-[11px] text-stone-400">
                    Stock Total: <span className="text-white font-mono font-bold">{data.inventory.totalStockUnits} unidades</span>
                  </span>
                </div>

                {/* Grid 4 KPIs de Inventario */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                    <span className="text-[10px] text-stone-400 block uppercase font-medium">Total Productos</span>
                    <span className="text-lg font-black text-white">{data.inventory.totalProducts}</span>
                    <span className="text-[10px] text-emerald-400 block mt-0.5">
                      {data.inventory.activeProducts} activos • {data.inventory.inactiveProducts} inactivos
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                    <span className="text-[10px] text-stone-400 block uppercase font-medium">Valor a Precio Costo</span>
                    <span className="text-lg font-black text-stone-300">S/ {data.inventory.costValuation.toLocaleString()}</span>
                    <span className="text-[10px] text-stone-500 block mt-0.5">Inversión calculada</span>
                  </div>

                  <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                    <span className="text-[10px] text-stone-400 block uppercase font-medium">Valor a Precio Venta</span>
                    <span className="text-lg font-black text-emerald-400">S/ {data.inventory.retailValuation.toLocaleString()}</span>
                    <span className="text-[10px] text-emerald-500/80 block mt-0.5">Potencial bruto</span>
                  </div>

                  <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                    <span className="text-[10px] text-stone-400 block uppercase font-medium">Margen Proyectado</span>
                    <span className="text-lg font-black text-cyan-400">S/ {data.inventory.projectedProfit.toLocaleString()}</span>
                    <span className="text-[10px] text-cyan-500/80 block mt-0.5">Ganancia esperada</span>
                  </div>
                </div>
              </div>

              {/* 3. SECCIÓN: SUCURSALES Y USUARIOS ACTIVOS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Mesas reales del local */}
                <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/90 space-y-3">
                  <div className="flex items-center gap-2">
                    <Building2 size={16} className="text-amber-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Mesas del Local
                    </h4>
                  </div>

                  <div className="space-y-2">
                    {data.branches.length === 0 ? (
                      <p className="text-[11px] text-stone-500 text-center py-4">Sin sucursales registradas.</p>
                    ) : (
                    data.branches.map((b) => {
                      const total = b.totalTables ?? b.activeTables;
                      const hasConfig = total > 0;
                      return (
                      <div key={b.id} className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800 flex items-center justify-between text-xs gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-white flex items-center gap-1.5">
                            {b.name}
                            {b.isMain && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                                Sede Principal
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-stone-400 mt-0.5 truncate">{b.address || 'Sin dirección registrada'}</p>
                          {b.zones && b.zones.length > 0 && (
                            <p className="text-[10px] text-stone-500 mt-1 truncate">
                              Zonas: {b.zones.join(' • ')}
                            </p>
                          )}
                          {!hasConfig && (
                            <p className="text-[10px] text-amber-400/80 mt-1">
                              Sin configuración de mesas guardada por el dueño.
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          {hasConfig ? (
                            <>
                              <span className="text-sm font-black text-white block">{b.activeTables}<span className="text-stone-500 font-semibold">/{total}</span></span>
                              <span className="text-[10px] text-stone-400">mesas activas</span>
                            </>
                          ) : (
                            <span className="text-[11px] text-stone-500">—</span>
                          )}
                        </div>
                      </div>
                      );
                    })
                    )}
                  </div>
                </div>

                {/* Usuarios de la Cuenta */}
                <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/90 space-y-3">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-cyan-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Personal y Roles ({data.users.length})
                    </h4>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {data.users.length === 0 ? (
                      <p className="text-[11px] text-stone-500 text-center py-4">Sin personal registrado en esta cuenta.</p>
                    ) : (
                    data.users.map((u) => (
                      <div key={u.id} className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800 flex items-center justify-between text-xs">
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold text-white truncate">{u.name}</p>
                          <p className="text-[11px] text-stone-400 truncate">{u.email}</p>
                        </div>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 border ${
                          u.role === 'owner' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                          u.role === 'admin' ? 'bg-blue-500/20 text-blue-300 border-blue-500/30' :
                          u.role === 'cashier' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                          u.role === 'chef' ? 'bg-orange-500/20 text-orange-300 border-orange-500/30' :
                          'bg-stone-800 text-stone-300 border-stone-700'
                        }`}>
                          {u.role}
                        </span>
                      </div>
                    ))
                    )}
                  </div>
                </div>
              </div>

              {/* 4. SECCIÓN: FEED DE ACTIVIDADES RECIENTES */}
              <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Clock size={14} className="text-stone-400" />
                    Feed de Movimientos Recientes
                  </span>
                  <span className="text-[10px] text-stone-500">Historial en tiempo real</span>
                </div>

                <div className="space-y-2">
                  {data.activityFeed.length === 0 ? (
                    <p className="text-[11px] text-stone-500 text-center py-4">Sin movimientos recientes para esta cuenta.</p>
                  ) : (
                  data.activityFeed.map((act) => (
                    <div key={act.id} className="p-2.5 rounded-xl bg-stone-900/60 border border-stone-800/80 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-bold text-stone-200">{act.action}</span>
                        <p className="text-stone-400 text-[11px]">{act.details}</p>
                      </div>
                      <span className="text-[10px] text-stone-500 font-mono shrink-0">
                        {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400 flex-shrink-0">
          <span>Komi SaaS Multi-Tenant • Inspección Activa</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-750 text-white font-medium transition-colors cursor-pointer"
          >
            Cerrar Radiografía
          </button>
        </div>
      </div>
    </div>
  );
}
