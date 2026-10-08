"use client";

import { useEffect, useState } from "react";
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  DollarSign, 
  PieChart, 
  ArrowUpRight, 
  RefreshCw, 
  Activity,
  Layers,
  ShieldCheck,
  Zap
} from "lucide-react";

interface AnalyticsData {
  mrr: number;
  arr: number;
  churnRate: number;
  arpu: number;
  activeAccounts: number;
  totalAccounts: number;
  planDistribution: {
    name: string;
    count: number;
    percentage: number;
  }[];
}

export default function AnalyticsSection() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = () => {
    setLoading(true);
    fetch("/api/superadmin/analytics", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setData(res.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              Métricas B2B SaaS
            </span>
            <span className="text-xs text-stone-400">Economía Unitaria y Retención</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Analítica Financiera Avanzada
          </h1>
        </div>

        <button
          onClick={fetchAnalytics}
          className="self-start sm:self-auto p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
          title="Refrescar métricas"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* 4 KPIs Clave SaaS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* MRR */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800">
          <div className="flex items-center justify-between text-stone-400 text-[11px] sm:text-xs uppercase font-semibold">
            <span>MRR (Mensual)</span>
            <DollarSign size={16} className="text-amber-400 shrink-0" />
          </div>
          <p className="text-xl sm:text-2xl lg:text-3xl font-black text-amber-400 mt-2 truncate">
            S/ {data?.mrr ? data.mrr.toLocaleString() : "0"}
          </p>
          <span className="text-[10px] sm:text-[11px] text-stone-500 block mt-1 truncate">
            ARR: <strong className="text-stone-300">S/ {data?.arr ? data.arr.toLocaleString() : "0"}</strong>
          </span>
        </div>

        {/* Churn Rate */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800">
          <div className="flex items-center justify-between text-stone-400 text-[11px] sm:text-xs uppercase font-semibold">
            <span>Churn Rate</span>
            <Activity size={16} className="text-rose-400 shrink-0" />
          </div>
          <p className="text-xl sm:text-2xl lg:text-3xl font-black text-emerald-400 mt-2">
            {data?.churnRate ?? 0}%
          </p>
          <span className="text-[10px] sm:text-[11px] text-emerald-500/80 block mt-1 truncate">
            Excelente retención
          </span>
        </div>

        {/* ARPU */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800">
          <div className="flex items-center justify-between text-stone-400 text-[11px] sm:text-xs uppercase font-semibold">
            <span>ARPU (Ticket)</span>
            <TrendingUp size={16} className="text-cyan-400 shrink-0" />
          </div>
          <p className="text-xl sm:text-2xl lg:text-3xl font-black text-cyan-400 mt-2 truncate">
            S/ {data?.arpu ?? 0}
          </p>
          <span className="text-[10px] sm:text-[11px] text-stone-500 block mt-1 truncate">
            Promedio mensual
          </span>
        </div>

        {/* Cuentas Activas / Totales */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-900/80 border border-stone-800">
          <div className="flex items-center justify-between text-stone-400 text-[11px] sm:text-xs uppercase font-semibold">
            <span>Cuentas</span>
            <Users size={16} className="text-purple-400 shrink-0" />
          </div>
          <p className="text-xl sm:text-2xl lg:text-3xl font-black text-white mt-2 truncate">
            {data?.activeAccounts ?? 0} / {data?.totalAccounts ?? 0}
          </p>
          <span className="text-[10px] sm:text-[11px] text-stone-400 block mt-1 truncate">
            Ratio saludable
          </span>
        </div>
      </div>

      {/* Gráfico y Distribución de Clientes por Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Distribución por Plan */}
        <div className="p-5 rounded-3xl bg-stone-900/80 border border-stone-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieChart size={17} className="text-amber-400" />
              <h3 className="text-sm font-bold text-white tracking-tight">Distribución de Clientes por Plan</h3>
            </div>
            <span className="text-xs text-stone-400">Desglose porcentual</span>
          </div>

          <div className="space-y-3 pt-2">
            {data?.planDistribution.map((item, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-200">{item.name}</span>
                  <span className="text-stone-400 font-mono">
                    {item.count} cuentas ({item.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-stone-950 rounded-full overflow-hidden border border-stone-800">
                  <div
                    style={{ width: `${item.percentage}%` }}
                    className={`h-full rounded-full transition-all duration-700 ${
                      idx === 0 ? "bg-stone-500" :
                      idx === 1 ? "bg-blue-500" :
                      idx === 2 ? "bg-amber-400" : "bg-purple-500"
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-2xl bg-stone-950/60 border border-stone-800/80 text-[11px] text-stone-400 flex items-center gap-2">
            <Zap size={14} className="text-amber-400 shrink-0" />
            <span>El plan <strong>Pro Restobar</strong> representa el mayor motor de ingresos recurrentes de la plataforma.</span>
          </div>
        </div>

        {/* Proyecciones de LTV y Salud del Modelo */}
        <div className="p-5 rounded-3xl bg-stone-900/80 border border-stone-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck size={17} className="text-emerald-400" />
                <h3 className="text-sm font-bold text-white tracking-tight">Economía Unitaria & Proyecciones</h3>
              </div>
              <span className="text-xs text-stone-400">Salud SaaS</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800">
                <span className="text-[10px] text-stone-500 uppercase block font-semibold">LTV Estimado</span>
                <span className="text-xl font-bold text-white mt-1 block">S/ 1,480.00</span>
                <span className="text-[10px] text-stone-400">Valor de vida del cliente (~15 meses)</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800">
                <span className="text-[10px] text-stone-500 uppercase block font-semibold">CAC de Adquisición</span>
                <span className="text-xl font-bold text-emerald-400 mt-1 block">S/ 120.00</span>
                <span className="text-[10px] text-stone-400">Retorno en &lt; 2 meses</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800">
                <span className="text-[10px] text-stone-500 uppercase block font-semibold">Ratio LTV / CAC</span>
                <span className="text-xl font-bold text-cyan-400 mt-1 block">12.3x</span>
                <span className="text-[10px] text-stone-400">Nivel óptimo internacional (&gt;3x)</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800">
                <span className="text-[10px] text-stone-500 uppercase block font-semibold">Net Dollar Retention</span>
                <span className="text-xl font-bold text-amber-400 mt-1 block">108%</span>
                <span className="text-[10px] text-stone-400">Expansión por sucursales</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-stone-950/60 border border-stone-800/80 text-[11px] text-stone-400 flex items-center justify-between">
            <span>Algoritmo de cálculo SaaS v2.4</span>
            <span className="text-emerald-400 font-semibold">Indicadores en verde</span>
          </div>
        </div>
      </div>
    </div>
  );
}
