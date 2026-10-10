"use client";

import { useEffect, useState } from "react";
import { 
  Building2, 
  CreditCard, 
  TrendingUp, 
  DollarSign, 
  Users, 
  Clock, 
  ArrowUpRight, 
  CheckCircle2, 
  AlertCircle,
  FileCheck2,
  RefreshCw,
  ShoppingBag,
  Layers,
  Compass
} from "lucide-react";
import Link from "next/link";

interface OverviewData {
  kpis: {
    totalAccounts: number;
    activeSubscriptions: number;
    mrr: number;
    arr: number;
    totalProcessedSales: number;
    pendingApprovalsCount: number;
    totalUsers: number;
  };
  growthChart: {
    month: string;
    accounts: number;
    mrr: number;
    gmv: number;
  }[];
  recentActivity: {
    id: string;
    accountName: string;
    action: string;
    details: string;
    timestamp: string;
    type: string;
  }[];
}

export default function OverviewSection({ onNavigateTab }: { onNavigateTab: (tab: string) => void }) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchOverview = () => {
    setLoading(true);
    fetch("/api/superadmin/overview", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setData(res.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  return (
    <div className="space-y-4 sm:space-y-5 lg:space-y-6">
      {/* Cabecera de la sección */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
              Centro 360° en Vivo
            </span>
            <span className="text-xs text-stone-400">Plataforma Komi SaaS</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight mt-1">
            Panel General de Control
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={fetchOverview}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 hover:bg-stone-800 text-stone-300 hover:text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Actualizar</span>
          </button>

          {data?.kpis.pendingApprovalsCount ? (
            <button
              onClick={() => onNavigateTab("subscription-payments")}
              className="px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:bg-amber-500/30 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer animate-pulse"
            >
              <FileCheck2 size={15} />
              <span>{data.kpis.pendingApprovalsCount} Pagos por Validar</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* 1. 4 KPIS EN TIEMPO REAL (2 columnas en móvil y tablet, 4 en desktop) */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* Total Cuentas / Tiendas */}
        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800 relative overflow-hidden group hover:border-stone-700 transition-all">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-bold text-stone-400 uppercase tracking-wider truncate">Tiendas Registradas</span>
            <div className="p-1.5 sm:p-2 rounded-xl bg-orange-500/10 text-orange-400 border border-orange-500/20 shrink-0">
              <Building2 size={16} />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black text-white">
              {data?.kpis.totalAccounts ?? "..."}
            </span>
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-emerald-400 mt-1 truncate">
              <ArrowUpRight size={13} className="shrink-0" />
              <span className="truncate">100% operativas en nube</span>
            </div>
          </div>
        </div>

        {/* Suscripciones Activas */}
        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800 relative overflow-hidden group hover:border-stone-700 transition-all">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-bold text-stone-400 uppercase tracking-wider truncate">Membresías Activas</span>
            <div className="p-1.5 sm:p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
              <CreditCard size={16} />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black text-emerald-400">
              {data?.kpis.activeSubscriptions ?? "..."}
            </span>
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-stone-400 mt-1 truncate">
              <span className="truncate">Planes Pro, Cadena y Starter</span>
            </div>
          </div>
        </div>

        {/* MRR (Ingreso Mensual Recurrente) */}
        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800 relative overflow-hidden group hover:border-stone-700 transition-all">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-bold text-stone-400 uppercase tracking-wider truncate">MRR Recurrente</span>
            <div className="p-1.5 sm:p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black text-amber-400">
              S/ {data?.kpis.mrr ? data.kpis.mrr.toLocaleString() : "0"}
            </span>
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-stone-400 mt-1 truncate">
              <span className="truncate">ARR: <strong className="text-white">S/ {data?.kpis.arr ? data.kpis.arr.toLocaleString() : "0"}</strong></span>
            </div>
          </div>
        </div>

        {/* Ventas Totales Procesadas (GMV) */}
        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800 relative overflow-hidden group hover:border-stone-700 transition-all">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-bold text-stone-400 uppercase tracking-wider truncate">Ventas (GMV)</span>
            <div className="p-1.5 sm:p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 shrink-0">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black text-purple-400">
              S/ {data?.kpis.totalProcessedSales ? data.kpis.totalProcessedSales.toLocaleString() : "0"}
            </span>
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-stone-400 mt-1 truncate">
              <ShoppingBag size={12} className="text-stone-500 shrink-0" />
              <span className="truncate">Volumen salones y QR</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. GRÁFICOS Y ACCIONES (En tablet vertical md:grid-cols-3 elimina espacios vacíos) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 lg:gap-5">
        {/* Gráfico Crecimiento MRR & GMV */}
        <div className="md:col-span-2 p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 space-y-3 sm:space-y-4">
          <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Crecimiento de Facturación y Cuentas</h3>
              <p className="text-xs text-stone-400">Evolución mensual de ingresos y volumen transaccional</p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-amber-400 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> MRR
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> GMV
              </span>
            </div>
          </div>

          {/* Gráfico de Barras Relativo */}
          <div className="pt-4 pb-2">
            <div className="flex items-end justify-between gap-2 sm:gap-3 h-36 sm:h-44 px-1 sm:px-2 border-b border-stone-800">
              {data?.growthChart.map((item, idx) => {
                const maxGmv = 200000;
                const gmvHeight = Math.min(100, Math.max(15, (item.gmv / maxGmv) * 100));
                const mrrHeight = Math.min(100, Math.max(10, (item.mrr / 500) * 100));

                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 sm:gap-2 h-full justify-end group">
                    <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-full">
                      {/* Barra MRR */}
                      <div
                        style={{ height: `${mrrHeight}%` }}
                        className="w-1/3 bg-gradient-to-t from-amber-500/40 to-amber-400 rounded-t-md transition-all duration-500 group-hover:brightness-125 relative"
                        title={`MRR ${item.month}: S/ ${item.mrr}`}
                      />
                      {/* Barra GMV */}
                      <div
                        style={{ height: `${gmvHeight}%` }}
                        className="w-1/3 bg-gradient-to-t from-emerald-500/40 to-emerald-400 rounded-t-md transition-all duration-500 group-hover:brightness-125 relative"
                        title={`GMV ${item.month}: S/ ${item.gmv.toLocaleString()}`}
                      />
                    </div>
                    <span className="text-[10px] sm:text-[11px] font-bold text-stone-400 group-hover:text-white transition-colors">
                      {item.month}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
            <div className="p-2 rounded-xl bg-stone-950/60 border border-stone-800/80">
              <span className="text-[10px] text-stone-500 block uppercase">Cuentas Nuevas</span>
              <span className="font-bold text-white text-[11px] sm:text-xs">+3 este trim.</span>
            </div>
            <div className="p-2 rounded-xl bg-stone-950/60 border border-stone-800/80">
              <span className="text-[10px] text-stone-500 block uppercase">Retención</span>
              <span className="font-bold text-emerald-400 text-[11px] sm:text-xs">92% activa</span>
            </div>
            <div className="p-2 rounded-xl bg-stone-950/60 border border-stone-800/80">
              <span className="text-[10px] text-stone-500 block uppercase">Margen</span>
              <span className="font-bold text-amber-400 text-[11px] sm:text-xs">96.5% bruto</span>
            </div>
          </div>
        </div>

        {/* Accesos Rápidos & Acciones Ejecutivas */}
        <div className="md:col-span-1 p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 space-y-3 sm:space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Compass size={16} className="text-amber-400" />
              <h3 className="text-sm font-bold text-white tracking-tight">Acciones Rápidas 360°</h3>
            </div>
            <p className="text-xs text-stone-400 mt-1">Navegación directa a los módulos principales</p>

            <div className="space-y-2 mt-4">
              <button
                onClick={() => onNavigateTab("accounts")}
                className="w-full p-3 rounded-2xl bg-stone-950/80 hover:bg-stone-800/80 border border-stone-800 flex items-center justify-between text-xs text-stone-200 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Building2 size={16} className="text-orange-400" />
                  <span className="font-semibold">Gestionar Tiendas y Empresas</span>
                </div>
                <ArrowUpRight size={14} className="text-stone-500" />
              </button>

              <button
                onClick={() => onNavigateTab("user-profits")}
                className="w-full p-3 rounded-2xl bg-stone-950/80 hover:bg-stone-800/80 border border-stone-800 flex items-center justify-between text-xs text-stone-200 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <TrendingUp size={16} className="text-purple-400" />
                  <span className="font-semibold">Ranking de Ganancias & Binoculares 🥽</span>
                </div>
                <ArrowUpRight size={14} className="text-stone-500" />
              </button>

              <button
                onClick={() => onNavigateTab("subscription-payments")}
                className="w-full p-3 rounded-2xl bg-stone-950/80 hover:bg-stone-800/80 border border-stone-800 flex items-center justify-between text-xs text-stone-200 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck2 size={16} className="text-emerald-400" />
                  <span className="font-semibold">Aprobar Vouchers y Depósitos</span>
                </div>
                <ArrowUpRight size={14} className="text-stone-500" />
              </button>

              <button
                onClick={() => onNavigateTab("plans")}
                className="w-full p-3 rounded-2xl bg-stone-950/80 hover:bg-stone-800/80 border border-stone-800 flex items-center justify-between text-xs text-stone-200 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Layers size={16} className="text-amber-400" />
                  <span className="font-semibold">Catálogo y Límites de Planes</span>
                </div>
                <ArrowUpRight size={14} className="text-stone-500" />
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center gap-3">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
            <span>Infraestructura Multi-Tenant activa y en línea. Respaldo de datos automático.</span>
          </div>
        </div>
      </div>

      {/* 3. FEED DE ACTIVIDAD RECIENTE DE LA PLATAFORMA */}
      <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-stone-400" />
            <h3 className="text-sm font-bold text-white tracking-tight">Actividad Global Reciente</h3>
          </div>
          <span className="text-xs text-stone-500">Transmisión en vivo de movimientos</span>
        </div>

        <div className="space-y-2">
          {data?.recentActivity.map((act) => (
            <div
              key={act.id}
              className="p-3 rounded-2xl bg-stone-950/60 border border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:border-stone-700 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <div>
                  <span className="font-bold text-white mr-2">{act.accountName}:</span>
                  <span className="text-stone-300">{act.action}</span>
                  <p className="text-[11px] text-stone-400 mt-0.5">{act.details}</p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-stone-500 shrink-0">
                {new Date(act.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
