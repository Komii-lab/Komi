"use client";

import { useEffect, useState } from "react";
import { 
  Receipt, 
  Building2, 
  Search, 
  RefreshCw, 
  ShieldCheck, 
  ShieldAlert, 
  SlidersHorizontal,
  ExternalLink,
  CheckCircle2,
  XCircle,
  FileText
} from "lucide-react";
import { SaaSAccount } from "@/lib/services/superadmin.service";
import SunatBillingModal from "./SunatBillingModal";

export default function SunatBillingSection() {
  const [accounts, setAccounts] = useState<SaaSAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedAccount, setSelectedAccount] = useState<SaaSAccount | null>(null);
  const [showModal, setShowModal] = useState(false);

  // La carga inicial usa caché del servidor; solo el botón manual fuerza refresh.
  const fetchAccounts = (manual = false) => {
    setLoading(true);
    const url = manual
      ? `/api/superadmin/accounts?t=${Date.now()}&refresh=true`
      : `/api/superadmin/accounts`;
    fetch(url, { credentials: "same-origin" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setAccounts(res.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const filteredAccounts = accounts.filter((a) => {
    return (
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.slug.toLowerCase().includes(search.toLowerCase()) ||
      (a.ownerEmail || "").toLowerCase().includes(search.toLowerCase())
    );
  });

  const handleOpenConfig = (account: SaaSAccount) => {
    setSelectedAccount(account);
    setShowModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
              Control Fiscal Centralizado
            </span>
            <span className="text-xs text-stone-400">Emisión Electrónica Homologada SUNAT & PSE</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Facturación Electrónica SUNAT por Cliente
          </h1>
          <p className="text-xs text-stone-400 mt-1 max-w-2xl">
            Como Super Administrador, configura y autoriza aquí los RUCs, series (B001, F001) y credenciales PSE de cada restaurante según el plan contratado. La configuración está bloqueada para los clientes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchAccounts(true)}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar cuentas"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Buscador */}
      <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar restaurante por nombre o slug..."
            className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Tabla de Restaurantes y su Facturación SUNAT: Tarjetas en móvil + Tabla en Tablet/Desktop */}
      <div className="rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        {/* VISTA MÓVIL (< 768px): Tarjetas táctiles individuales */}
        <div className="md:hidden divide-y divide-stone-800/80">
          {loading ? (
            <div className="py-12 text-center text-stone-500 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">Cargando restaurantes...</span>
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="py-12 text-center text-stone-500 text-xs px-4">
              No se encontraron restaurantes registrados.
            </div>
          ) : (
            filteredAccounts.map((account) => (
              <div key={account.id} className="p-4 space-y-3 hover:bg-stone-850/40 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-bold text-white text-sm block truncate">{account.name}</span>
                    <span className="text-[11px] font-mono text-stone-400">/{account.slug}</span>
                  </div>

                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                    account.status === 'active' 
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  }`}>
                    {account.status === 'active' ? 'Activo' : 'Suspendido'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-stone-950/60 p-2.5 rounded-xl border border-stone-800/60">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Plan</span>
                    <span className="font-semibold text-stone-200 block truncate">{account.planName}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">RUC Emisor</span>
                    {account.ruc ? (
                      <span className="font-mono text-stone-200 font-bold block truncate">
                        {account.ruc}
                      </span>
                    ) : (
                      <span className="text-stone-500 italic block">No registrado</span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => handleOpenConfig(account)}
                  className="w-full py-2.5 px-3 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 text-orange-400 border border-orange-500/35 transition-all font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Receipt size={15} />
                  <span>Configurar SUNAT & PSE</span>
                </button>
              </div>
            ))
          )}
        </div>

        {/* VISTA TABLET & DESKTOP (>= 768px): Tabla amplia */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/70 border-b border-stone-800 text-stone-400 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Restaurante / Empresa</th>
                <th className="py-3 px-4">Plan Actual</th>
                <th className="py-3 px-4">RUC Emisor</th>
                <th className="py-3 px-4">Estado de Cuenta</th>
                <th className="py-3 px-4 text-right">Configuración Fiscal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <span>Cargando restaurantes...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-500">
                    No se encontraron restaurantes registrados.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((account) => (
                  <tr key={account.id} className="hover:bg-stone-850/50 transition-colors">
                    <td className="py-3 px-4">
                      <div>
                        <span className="font-bold text-white text-sm block">{account.name}</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] font-mono text-stone-400">{account.slug}</span>
                          <span className="text-stone-600">•</span>
                          <span className="text-[11px] text-stone-400">{account.ownerName || account.ownerEmail}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-semibold text-stone-200">{account.planName}</span>
                    </td>

                    <td className="py-3 px-4">
                      {account.ruc ? (
                        <span className="font-mono text-stone-200 bg-stone-950 px-2 py-0.5 rounded border border-stone-800">
                          {account.ruc}
                        </span>
                      ) : (
                        <span className="text-stone-500 italic">No registrado</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        account.status === 'active' 
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                      }`}>
                        {account.status === 'active' ? 'Activo' : 'Suspendido'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleOpenConfig(account)}
                        className="px-3.5 py-1.5 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 text-orange-400 border border-orange-500/30 transition-all font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Receipt size={14} />
                        <span>Configurar SUNAT & PSE</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Configuración SUNAT */}
      <SunatBillingModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        restaurant={selectedAccount}
        onSuccess={fetchAccounts}
      />
    </div>
  );
}
