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

  const fetchAccounts = () => {
    setLoading(true);
    fetch(`/api/superadmin/accounts?t=${Date.now()}&refresh=true`, { credentials: "same-origin" })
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
            onClick={fetchAccounts}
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

      {/* Tabla de Restaurantes y su Facturación SUNAT */}
      <div className="rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/70 border-b border-stone-800 text-stone-400 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">Restaurante / Empresa</th>
                <th className="py-3.5 px-4">Plan Actual</th>
                <th className="py-3.5 px-4">RUC Emisor</th>
                <th className="py-3.5 px-4">Estado de Cuenta</th>
                <th className="py-3.5 px-4 text-right">Configuración Fiscal</th>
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
                    <td className="py-3.5 px-4">
                      <div>
                        <span className="font-bold text-white text-sm block">{account.name}</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] font-mono text-stone-400">{account.slug}</span>
                          <span className="text-stone-600">•</span>
                          <span className="text-[11px] text-stone-400">{account.ownerName || account.ownerEmail}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-stone-200">{account.planName}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      {account.ruc ? (
                        <span className="font-mono text-stone-200 bg-stone-950 px-2 py-0.5 rounded border border-stone-800">
                          {account.ruc}
                        </span>
                      ) : (
                        <span className="text-stone-500 italic">No registrado</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        account.status === 'active' 
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                      }`}>
                        {account.status === 'active' ? 'Activo' : 'Suspendido'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleOpenConfig(account)}
                        className="px-3.5 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 transition-all font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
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
