"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  Store,
  TrendingUp,
  UserPlus,
  Wifi,
} from "lucide-react";

interface SalesAccount {
  id: string;
  name: string;
  phone: string;
  owner: string;
  orders: number;
  total: number;
  firstSaleAt: string;
}

interface SalesDay {
  date: string;
  orders: number;
  total: number;
  firstSaleAt: string;
  accountCount: number;
  accounts: SalesAccount[];
}

interface NewUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  restaurantId: string;
  restaurantName: string;
  restaurantPhone: string;
  createdAt: string;
}

interface WhatsAppClick {
  id: string;
  pagePath: string;
  source: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface NotificationsData {
  salesDays: SalesDay[];
  newUsers: NewUser[];
  whatsappClicks: WhatsAppClick[];
  generatedAt: string;
}

type FeedItem =
  | { kind: "sale"; id: string; at: string; data: SalesDay }
  | { kind: "user"; id: string; at: string; data: NewUser }
  | { kind: "whatsapp"; id: string; at: string; data: WhatsAppClick };

type FilterKind = "all" | "sales" | "users" | "whatsapp";

const LIMA_TIMEZONE = "America/Lima";

function limaDateKey(dateString: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: LIMA_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(dateString));
    const value = (type: string) => parts.find((part) => part.type === type)?.value || "";
    return `${value("year")}-${value("month")}-${value("day")}`;
  } catch {
    return dateString.slice(0, 10);
  }
}

function formatMoney(value: number): string {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

function formatTime(dateString: string): string {
  try {
    return new Date(dateString).toLocaleTimeString("es-PE", {
      timeZone: LIMA_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return "";
  }
}

function formatDayLabel(dateKey: string): string {
  const today = limaDateKey(new Date().toISOString());
  const yesterday = limaDateKey(new Date(Date.now() - 86400000).toISOString());
  if (dateKey === today) return "Hoy";
  if (dateKey === yesterday) return "Ayer";
  try {
    return new Date(`${dateKey}T12:00:00`).toLocaleDateString("es-PE", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  } catch {
    return dateKey;
  }
}

function formatRelative(dateString: string): string {
  try {
    const diff = Date.now() - new Date(dateString).getTime();
    if (Number.isNaN(diff)) return "Reciente";
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "hace un momento";
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `hace ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "ayer";
    if (days < 7) return `hace ${days} d`;
    return new Date(dateString).toLocaleDateString("es-PE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Reciente";
  }
}

function roleBadgeClass(role: string): string {
  switch (role) {
    case "owner":
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    case "chef":
      return "bg-orange-500/15 text-orange-300 border-orange-500/30";
    case "cashier":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    case "staff":
      return "bg-cyan-500/15 text-cyan-300 border-cyan-500/30";
    default:
      return "bg-stone-500/15 text-stone-300 border-stone-500/30";
  }
}

export default function NotificationsSection() {
  const [data, setData] = useState<NotificationsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError("");

    try {
      const res = await fetch("/api/superadmin/notifications", { cache: "no-store" });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "No se pudieron cargar las notificaciones");
      }
      setData(payload.data as NotificationsData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error de conexión");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Refresco ligero: el panel no es tiempo real y no debe descargar pedidos
    // cada 30 segundos. Solo actualiza si la pestaña está visible.
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 5 * 60 * 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") load(true);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [load]);

  const todayKey = limaDateKey(new Date().toISOString());
  const todaySales = data?.salesDays.find((day) => day.date === todayKey);
  const newUsersToday = (data?.newUsers || []).filter(
    (user) => user.createdAt && limaDateKey(user.createdAt) === todayKey
  ).length;
  const whatsappToday = (data?.whatsappClicks || []).filter(
    (click) => click.createdAt && limaDateKey(click.createdAt) === todayKey
  ).length;

  const feed = useMemo<FeedItem[]>(() => {
    if (!data) return [];
    const items: FeedItem[] = [
      ...data.salesDays.map((day) => ({
        kind: "sale" as const,
        id: `sale_${day.date}`,
        at: day.firstSaleAt || `${day.date}T12:00:00`,
        data: day,
      })),
      ...data.newUsers.map((user) => ({
        kind: "user" as const,
        id: `user_${user.id}`,
        at: user.createdAt || "",
        data: user,
      })),
      ...data.whatsappClicks.map((click) => ({
        kind: "whatsapp" as const,
        id: `wa_${click.id}`,
        at: click.createdAt || "",
        data: click,
      })),
    ];

    return items
      .filter((item) => item.at)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [data]);

  const filteredFeed = useMemo(() => {
    if (filter === "all") return feed;
    const kind = filter === "sales" ? "sale" : filter === "users" ? "user" : "whatsapp";
    return feed.filter((item) => item.kind === kind);
  }, [feed, filter]);

  const filters: Array<{ id: FilterKind; label: string; count: number }> = [
    { id: "all", label: "Todas", count: feed.length },
    { id: "sales", label: "Ventas", count: data?.salesDays.length || 0 },
    { id: "users", label: "Usuarios", count: data?.newUsers.length || 0 },
    { id: "whatsapp", label: "WhatsApp", count: data?.whatsappClicks.length || 0 },
  ];

  return (
    <div className="space-y-4 pb-6">
      {/* Cabecera */}
      <div className="relative overflow-hidden rounded-3xl border border-stone-800 bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950/30 p-4 sm:p-5">
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
              <Bell size={22} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-black tracking-tight text-white sm:text-xl">
                  Notificaciones
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Solo Super Admin
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-400">
                Ventas del día, nuevos usuarios y clics de WhatsApp en toda la plataforma.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => load(true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-800/80 px-3 py-2 text-xs font-bold text-stone-200 transition hover:bg-stone-700 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Resumen de hoy */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-500">
              Ventas de hoy
            </span>
            <TrendingUp size={16} className="text-amber-400" />
          </div>
          <p className="mt-2 text-xl font-black text-white">
            {formatMoney(todaySales?.total || 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            {todaySales?.orders || 0} pedidos • {todaySales?.accountCount || 0} cuentas activas
          </p>
        </div>

        <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-500">
              Usuarios nuevos hoy
            </span>
            <UserPlus size={16} className="text-cyan-400" />
          </div>
          <p className="mt-2 text-xl font-black text-white">{newUsersToday}</p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            {data?.newUsers.length || 0} registrados recientemente
          </p>
        </div>

        <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-500">
              Clics WhatsApp hoy
            </span>
            <MessageCircle size={16} className="text-emerald-400" />
          </div>
          <p className="mt-2 text-xl font-black text-white">{whatsappToday}</p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            {data?.whatsappClicks.length || 0} clics registrados
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              filter === item.id
                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                : "border-stone-800 bg-stone-900/80 text-stone-400 hover:bg-stone-800 hover:text-stone-200"
            }`}
          >
            {item.label}
            <span className="rounded-md bg-stone-950/60 px-1.5 py-0.5 text-[10px] text-stone-400">
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {/* Estado */}
      {loading && !data && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-stone-800 bg-stone-900/60 py-16 text-stone-400">
          <Loader2 size={26} className="animate-spin text-amber-400" />
          <p className="text-xs uppercase tracking-widest">Cargando notificaciones...</p>
        </div>
      )}

      {error && !loading && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-950/30 p-4 text-rose-200">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold">No se pudieron cargar las notificaciones</p>
            <p className="mt-0.5 text-xs text-rose-300/80">{error}</p>
            <button
              type="button"
              onClick={() => load()}
              className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/20"
            >
              Reintentar
            </button>
          </div>
        </div>
      )}

      {!loading && !error && filteredFeed.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-stone-800 bg-stone-900/40 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-stone-800 bg-stone-900 text-stone-500">
            <Bell size={26} />
          </span>
          <div>
            <p className="text-sm font-bold text-stone-300">Sin notificaciones por ahora</p>
            <p className="mt-1 max-w-sm text-xs text-stone-500">
              Cuando una cuenta venda, se registre un usuario o alguien pulse un botón de WhatsApp,
              aparecerá aquí.
            </p>
          </div>
        </div>
      )}

      {/* Feed */}
      <div className="space-y-3">
        {filteredFeed.map((item) => {
          if (item.kind === "sale") {
            const day = item.data;
            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-3xl border border-amber-500/20 bg-stone-900/80"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800/80 bg-amber-500/[0.04] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
                      <TrendingUp size={17} />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">Resumen de ventas</p>
                      <p className="text-[11px] text-stone-400">
                        {formatDayLabel(day.date)} • Primera venta: {formatTime(day.firstSaleAt)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-black text-amber-300">{formatMoney(day.total)}</p>
                    <p className="text-[11px] text-stone-400">
                      {day.orders} pedidos • {day.accountCount} cuentas
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-stone-800/60">
                  {day.accounts.slice(0, 3).map((account, index) => (
                    <div key={account.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-stone-800 text-[10px] font-black text-amber-300">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-white">{account.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-400">
                          {account.owner && (
                            <span className="inline-flex items-center gap-1">
                              <UserPlus size={11} className="text-stone-500" />
                              {account.owner}
                            </span>
                          )}
                          {account.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone size={11} className="text-stone-500" />
                              {account.phone}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Clock size={11} className="text-stone-500" />
                            1ra venta: {formatTime(account.firstSaleAt)}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-300">{formatMoney(account.total)}</p>
                        <p className="text-[11px] text-stone-500">
                          {account.orders} {account.orders === 1 ? "pedido" : "pedidos"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {day.accountCount > 3 && (
                  <div className="border-t border-stone-800/60 px-4 py-2 text-[11px] font-semibold text-stone-500">
                    +{day.accountCount - 3} cuentas más también vendieron este día
                  </div>
                )}
              </article>
            );
          }

          if (item.kind === "user") {
            const user = item.data;
            return (
              <article
                key={item.id}
                className="flex items-start gap-3 rounded-3xl border border-stone-800 bg-stone-900/80 p-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-300">
                  <UserPlus size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-white">{user.name}</p>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${roleBadgeClass(
                        user.role
                      )}`}
                    >
                      {user.roleLabel}
                    </span>
                  </div>
                  {user.email && (
                    <p className="mt-0.5 truncate text-[11px] text-stone-400">{user.email}</p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-400">
                    {user.restaurantName && (
                      <span className="inline-flex items-center gap-1">
                        <Store size={11} className="text-stone-500" />
                        {user.restaurantName}
                      </span>
                    )}
                    {user.restaurantPhone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone size={11} className="text-stone-500" />
                        {user.restaurantPhone}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-stone-500">
                      <Clock size={11} />
                      {formatRelative(user.createdAt)}
                    </span>
                  </div>
                </div>
                <CheckCircle2 size={16} className="mt-1 shrink-0 text-emerald-400/70" />
              </article>
            );
          }

          const click = item.data;
          const items = Number(click.metadata?.items || 0);
          const total = Number(click.metadata?.total || 0);
          return (
            <article
              key={item.id}
              className="flex items-start gap-3 rounded-3xl border border-stone-800 bg-stone-900/80 p-4"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
                <MessageCircle size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-white">Botón de WhatsApp presionado</p>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <Wifi size={10} />
                    {click.source}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-stone-400">{click.pagePath}</p>
                {(items > 0 || total > 0) && (
                  <p className="mt-1 text-[11px] text-amber-300">
                    Pedido: {items} {items === 1 ? "producto" : "productos"} • {formatMoney(total)}
                  </p>
                )}
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-stone-500">
                  <Clock size={11} />
                  {formatTime(click.createdAt)} • {formatRelative(click.createdAt)}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {data?.generatedAt && (
        <p className="text-center text-[10px] text-stone-600">
          Actualizado: {new Date(data.generatedAt).toLocaleTimeString("es-PE")} • Se refresca
          automáticamente cada 5 minutos (o al volver a la pestaña)
        </p>
      )}
    </div>
  );
}
