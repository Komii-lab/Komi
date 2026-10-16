"use client";

import { useEffect, useState } from "react";
import { 
  TrendingUp, 
  Glasses, 
  Search, 
  DollarSign, 
  ShoppingBag, 
  PieChart, 
  ArrowUpRight, 
  Building2,
  RefreshCw,
  Trophy
} from "lucide-react";
import BinocularsModal from "./BinocularsModal";

interface StoreProfit {
  accountId: string;
  accountName: string;
  slug: string;
  planName: string;
  status: string;
  totalSalesCount: number;
  totalRevenue: number;
  estimatedCost: number;
  commercialMargin: number;
  marginPercentage: number;
  averageTicket: number;
}

export default function UserProfitsSection() {
  const [profits, setProfits] = useState<StoreProfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  // Solo el botón manual fuerza refresh (invalida caché y re-escanea).
  // La carga inicial usa el caché del servidor para no quemar egress.
  const fetchProfits = (manual = false) => {
    setLoading(true);
    const url = manual
      ? `/api/superadmin/profits?t=${Date.now()}&refresh=true`
      : `/api/superadmin/profits`;
    fetch(url, { credentials: "same-origin" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setProfits(res.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProfits();
  }, []);

  const filteredProfits = profits.filter(p =>
    p.accountName.toLowerCase().includes(search.toLowerCase()) ||
    p.slug.toLowerCase().includes(search.toLowerCase()) ||
    p.accountId.toLowerCase().includes(search.toLowerCase())
  );

  const totalGMV = profits.reduce((sum, p) => sum + p.totalRevenue, 0);
  const totalMargin = profits.reduce((sum, p) => sum + p.commercialMargin, 0);
  const totalSales = profits.reduce((sum, p) => sum + p.totalSalesCount, 0);
  const avgMarginPct = totalGMV > 0 ? Math.round((totalMargin / totalGMV) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Analítica Comercial
            </span>
            <span className="text-xs text-stone-400">Rendimiento y Rentabilidad de Clientes</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Ganancias y Ranking de Tiendas
          </h1>
        </div>

        <button
          onClick={() => fetchProfits(true)}
          className="self-start sm:self-auto p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
          title="Refrescar ranking"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* 3 Tarjetas de Resumen Global de Rendimiento */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800">
          <span className="text-xs text-stone-400 font-semibold uppercase">Total Facturado en Plataforma</span>
          <p className="text-2xl sm:text-3xl font-black text-white mt-1">
            S/ {totalGMV.toLocaleString()}
          </p>
          <span className="text-[11px] text-stone-400 mt-1 block">
            {totalSales.toLocaleString()} transacciones procesadas
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800">
          <span className="text-xs text-stone-400 font-semibold uppercase">Margen Comercial Acumulado</span>
          <p className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1">
            S/ {totalMargin.toLocaleString()}
          </p>
          <span className="text-[11px] text-emerald-500/80 mt-1 block">
            Margen promedio ~ {avgMarginPct}% sobre venta
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800">
          <span className="text-xs text-stone-400 font-semibold uppercase">Tienda Líder en Ventas</span>
          <p className="text-xl sm:text-2xl font-black text-amber-400 mt-1 truncate flex items-center gap-1.5">
            <Trophy size={18} className="text-amber-400 shrink-0" />
            {profits[0]?.accountName || "..."}
          </p>
          <span className="text-[11px] text-stone-400 mt-1 block">
            S/ {profits[0]?.totalRevenue ? profits[0].totalRevenue.toLocaleString() : "0"} facturados
          </span>
        </div>
      </div>

      {/* Barra de Búsqueda */}
      <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por tienda o ID..."
            className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>
        <span className="text-xs text-stone-400 hidden sm:inline">
          Presiona los <strong>Binoculares</strong> para abrir la radiografía completa en tiempo real
        </span>
      </div>

      {/* Tabla del Ranking Comercial: Tarjetas en móvil + Tabla en Tablet/Desktop */}
      <div className="rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        {/* VISTA MÓVIL (< 768px): Tarjetas táctiles individuales */}
        <div className="md:hidden divide-y divide-stone-800/80">
          {loading ? (
            <div className="py-12 text-center text-stone-500 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">Calculando márgenes...</span>
            </div>
          ) : filteredProfits.length === 0 ? (
            <div className="py-12 text-center text-stone-500 text-xs px-4">
              No se encontraron tiendas en el ranking.
            </div>
          ) : (
            filteredProfits.map((item, idx) => (
              <div key={item.accountId} className="p-4 space-y-3 hover:bg-stone-850/40 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                      idx === 0 ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" :
                      idx === 1 ? "bg-stone-400/20 text-stone-200 border border-stone-400/40" :
                      idx === 2 ? "bg-amber-700/20 text-amber-500 border border-amber-700/40" :
                      "bg-stone-800 text-stone-400 border border-stone-700"
                    }`}>
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <span className="font-bold text-white text-sm block truncate">{item.accountName}</span>
                      <span className="text-[11px] font-mono text-stone-400">/{item.slug}</span>
                    </div>
                  </div>

                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-800 text-stone-300 border border-stone-700 shrink-0">
                    {item.planName}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-stone-950/60 p-2.5 rounded-xl border border-stone-800/60 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Facturado</span>
                    <span className="font-bold text-white text-xs sm:text-sm">S/ {item.totalRevenue.toLocaleString()}</span>
                    <span className="text-[10px] text-stone-400 block">{item.totalSalesCount} vts</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Margen (S/)</span>
                    <span className="font-bold text-emerald-400 text-xs sm:text-sm">S/ {item.commercialMargin.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Margen (%)</span>
                    <span className="font-bold text-emerald-400 text-xs sm:text-sm">{item.marginPercentage}%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-stone-400 font-mono">
                    Costo est: S/ {item.estimatedCost.toLocaleString()}
                  </span>

                  <button
                    onClick={() => setSelectedAccountId(item.accountId)}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Glasses size={15} />
                    <span>Ver Binoculares</span>
                  </button>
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
                <th className="py-3 px-4"># Puesto / Tienda</th>
                <th className="py-3 px-4 text-center">Plan</th>
                <th className="py-3 px-4 text-center">Ventas</th>
                <th className="py-3 px-4 text-right">Ingresos Brutos</th>
                <th className="py-3 px-4 text-right">Costo Estimado</th>
                <th className="py-3 px-4 text-right">Margen (S/)</th>
                <th className="py-3 px-4 text-center">Margen (%)</th>
                <th className="py-3 px-4 text-center">Radiografía</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-stone-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span>Calculando márgenes de la plataforma...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredProfits.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-stone-500">
                    No se encontraron tiendas en el ranking.
                  </td>
                </tr>
              ) : (
                filteredProfits.map((item, idx) => (
                  <tr key={item.accountId} className="hover:bg-stone-850/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                          idx === 0 ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" :
                          idx === 1 ? "bg-stone-400/20 text-stone-200 border border-stone-400/40" :
                          idx === 2 ? "bg-amber-700/20 text-amber-500 border border-amber-700/40" :
                          "text-stone-500"
                        }`}>
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-bold text-white text-sm block">{item.accountName}</span>
                          <span className="text-[11px] font-mono text-stone-400">/{item.slug}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-800 text-stone-300 border border-stone-700">
                        {item.planName}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-center font-semibold text-stone-200">
                      {item.totalSalesCount} pedidos
                    </td>

                    <td className="py-3 px-4 text-right font-bold text-white text-sm">
                      S/ {item.totalRevenue.toLocaleString()}
                    </td>

                    <td className="py-3 px-4 text-right text-stone-400 font-mono">
                      S/ {item.estimatedCost.toLocaleString()}
                    </td>

                    <td className="py-3 px-4 text-right font-bold text-emerald-400 text-sm">
                      S/ {item.commercialMargin.toLocaleString()}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {item.marginPercentage}%
                      </span>
                    </td>

                    {/* BOTON DE BINOCULARES */}
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setSelectedAccountId(item.accountId)}
                        className="p-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 hover:text-cyan-300 shadow-sm shadow-cyan-500/10 transition-all cursor-pointer group"
                        title="Abrir inspección con Binoculares"
                      >
                        <Glasses size={17} className="group-hover:scale-110 transition-transform" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL BINOCULARES */}
      {selectedAccountId && (
        <BinocularsModal
          accountId={selectedAccountId}
          onClose={() => setSelectedAccountId(null)}
        />
      )}
    </div>
  );
}
