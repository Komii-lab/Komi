"use client";

import { useState } from "react";
import {
  X,
  Plus,
  CalendarClock,
  Users,
  ShoppingBag,
  Bike,
  Utensils,
  Loader2,
  Trash2,
  Check,
  Clock,
  MapPin,
  Phone,
} from "lucide-react";
import { RestaurantTable, TableReservation } from "@/types";

interface QuickNewTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingZones: string[];
  suggestedNumber: string;
  defaultCapacity: number;
  saving: boolean;
  onSubmit: (tableData: {
    number: string;
    label: string;
    capacity: number;
    zone: string;
  }) => Promise<void>;
}

const DEFAULT_ZONE_SUGGESTIONS = ["Salón Principal", "Terraza", "VIP", "Barra"];

function QuickNewTableModalBody({
  onClose,
  existingZones,
  suggestedNumber,
  defaultCapacity,
  saving,
  onSubmit,
}: Omit<QuickNewTableModalProps, "isOpen">) {
  const [number, setNumber] = useState(suggestedNumber);
  const [label, setLabel] = useState("");
  const [capacity, setCapacity] = useState(defaultCapacity || 4);
  const [zone, setZone] = useState(existingZones[0] || "Salón Principal");

  const zoneOptions = Array.from(
    new Set([...existingZones, ...DEFAULT_ZONE_SUGGESTIONS].filter(Boolean))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNumber = number.trim();
    if (!cleanNumber) return;
    await onSubmit({
      number: cleanNumber,
      label: label.trim() || `Mesa ${cleanNumber}`,
      capacity: Math.max(1, Number(capacity) || 4),
      zone: zone.trim() || "Salón Principal",
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="bg-[#13161f] border border-white/10 rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <Plus size={18} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">Nueva Mesa</h3>
              <p className="text-[11px] text-stone-400">Añade una mesa rápida al salón</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                Número / Código *
              </label>
              <input
                type="text"
                required
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="Ej: 17"
                autoFocus
                className="w-full px-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-amber-500/60 rounded-xl text-sm font-bold text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                Etiqueta (Opcional)
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={`Mesa ${number || "..."}`}
                className="w-full px-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-amber-500/60 rounded-xl text-sm text-white placeholder:text-stone-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
              Capacidad (Personas)
            </label>
            <div className="flex items-center gap-2">
              {[2, 4, 6, 8].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setCapacity(cap)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    Number(capacity) === cap
                      ? "bg-amber-500 text-stone-950 border-amber-500"
                      : "bg-[#0b0d14] text-stone-300 border-white/10 hover:border-white/20"
                  }`}
                >
                  {cap}p
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={30}
                value={capacity}
                onChange={(e) => setCapacity(Math.max(1, Number(e.target.value) || 1))}
                className="w-20 px-3 py-2 bg-[#0b0d14] border border-white/10 focus:border-amber-500/60 rounded-xl text-xs font-bold text-white text-center focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
              Zona / Ambiente
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {zoneOptions.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZone(z)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    zone === z
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/50"
                      : "bg-[#0b0d14] text-stone-400 border-white/10 hover:text-white"
                  }`}
                >
                  {z}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              placeholder="Ej: Salón Principal, Terraza, VIP..."
              className="w-full px-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-amber-500/60 rounded-xl text-xs text-white placeholder:text-stone-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 text-xs font-semibold text-stone-300 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !number.trim()}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              <span>Crear Mesa</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function QuickNewTableModal(props: QuickNewTableModalProps) {
  if (!props.isOpen) return null;
  return (
    <QuickNewTableModalBody
      key={props.suggestedNumber}
      onClose={props.onClose}
      existingZones={props.existingZones}
      suggestedNumber={props.suggestedNumber}
      defaultCapacity={props.defaultCapacity}
      saving={props.saving}
      onSubmit={props.onSubmit}
    />
  );
}

interface TableReservationModalProps {
  table: RestaurantTable | null;
  saving: boolean;
  onClose: () => void;
  onSave: (table: RestaurantTable, reservation: TableReservation) => Promise<void>;
  onCancelReservation: (table: RestaurantTable) => Promise<void>;
  onSeatAndOpenOrder: (table: RestaurantTable) => Promise<void>;
}

function getDefaultReservationTime(): string {
  const target = new Date(Date.now() + 30 * 60000);
  const mins = Math.ceil(target.getMinutes() / 15) * 15;
  target.setMinutes(mins, 0, 0);
  const hh = String(target.getHours()).padStart(2, "0");
  const mm = String(target.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function TableReservationModalBody({
  table,
  saving,
  onClose,
  onSave,
  onCancelReservation,
  onSeatAndOpenOrder,
}: Omit<TableReservationModalProps, "table"> & { table: RestaurantTable }) {
  const [time, setTime] = useState(
    () => table.reservation?.time || getDefaultReservationTime()
  );
  const [guests, setGuests] = useState(
    () => table.reservation?.guests || table.capacity || 4
  );
  const [customerName, setCustomerName] = useState(
    () => table.reservation?.customer_name || ""
  );
  const [notes, setNotes] = useState(() => table.reservation?.notes || "");

  const hasExisting = Boolean(table.reservation && table.reservation.time);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!time.trim()) return;
    await onSave(table, {
      time: time.trim(),
      guests: Math.max(1, Number(guests) || table.capacity || 4),
      customer_name: customerName.trim() || undefined,
      notes: notes.trim() || undefined,
      created_at: table.reservation?.created_at || new Date().toISOString(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="bg-[#13161f] border border-purple-500/35 rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/35 text-purple-300 flex items-center justify-center">
              <CalendarClock size={18} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">
                {hasExisting ? `Reserva — Mesa ${table.number}` : `Reservar Mesa ${table.number}`}
              </h3>
              <p className="text-[11px] text-stone-400">
                {table.zone || "Salón Principal"} • Capacidad {table.capacity || 4}p
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                Hora *
              </label>
              <div className="relative">
                <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-purple-300" />
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-purple-500/60 rounded-xl text-sm font-bold text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                Personas
              </label>
              <div className="relative">
                <Users size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-purple-300" />
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full pl-9 pr-3 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-purple-500/60 rounded-xl text-sm font-bold text-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
              Nombre del Cliente
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ej: Familia Quispe / Reserva VIP"
              className="w-full px-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-purple-500/60 rounded-xl text-sm text-white placeholder:text-stone-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
              Notas (Opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Cumpleaños, silla para bebé..."
              className="w-full px-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-purple-500/60 rounded-xl text-xs text-white placeholder:text-stone-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.08]">
            {hasExisting && (
              <button
                type="button"
                disabled={saving}
                onClick={() => onSeatAndOpenOrder(table)}
                className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
              >
                <Utensils size={15} />
                <span>Sentar y Abrir Comanda</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              {hasExisting && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onCancelReservation(table)}
                  className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>Liberar</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="flex-1 py-2.5 px-3 text-xs font-semibold text-stone-300 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                Cerrar
              </button>

              <button
                type="submit"
                disabled={saving || !time.trim()}
                className="flex-1 py-2.5 px-4 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-purple-600/20 transition-all cursor-pointer"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                <span>{hasExisting ? "Guardar" : "Confirmar Reserva"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function TableReservationModal(props: TableReservationModalProps) {
  if (!props.table) return null;
  return (
    <TableReservationModalBody
      key={`${props.table.id}_${props.table.reservation?.time || "new"}`}
      table={props.table}
      saving={props.saving}
      onClose={props.onClose}
      onSave={props.onSave}
      onCancelReservation={props.onCancelReservation}
      onSeatAndOpenOrder={props.onSeatAndOpenOrder}
    />
  );
}

interface QuickOrderTypeModalProps {
  mode: "llevar" | "delivery" | null;
  onClose: () => void;
  onConfirm: (data: {
    mode: "llevar" | "delivery";
    customerName: string;
    customerPhone: string;
    notes: string;
  }) => void;
}

function QuickOrderTypeModalBody({
  mode,
  onClose,
  onConfirm,
}: {
  mode: "llevar" | "delivery";
  onClose: () => void;
  onConfirm: QuickOrderTypeModalProps["onConfirm"];
}) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [addressOrNotes, setAddressOrNotes] = useState("");

  const isDelivery = mode === "delivery";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      mode,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      notes: addressOrNotes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#13161f] border border-white/10 rounded-3xl w-full max-w-sm p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            {isDelivery ? (
              <Bike size={17} className="text-sky-400" />
            ) : (
              <ShoppingBag size={17} className="text-amber-400" />
            )}
            <span>{isDelivery ? "Nuevo Pedido Delivery" : "Pedido Para Llevar"}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-white/5 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-stone-300 mb-1.5">
              Nombre del Cliente (Opcional)
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              enterKeyHint={isDelivery ? "next" : "go"}
              placeholder={isDelivery ? "Ej: Ana Torres" : "Ej: Marlon o Cliente General"}
              className="w-full px-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-amber-500/60 rounded-xl text-sm text-white focus:outline-none placeholder:text-stone-600 font-medium"
              autoFocus
            />
          </div>

          {isDelivery && (
            <>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">
                  Teléfono / WhatsApp (Opcional)
                </label>
                <div className="relative">
                  <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Ej: 987 654 321"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-sky-500/60 rounded-xl text-sm text-white focus:outline-none placeholder:text-stone-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">
                  Dirección o Referencia (Opcional)
                </label>
                <div className="relative">
                  <MapPin size={14} className="absolute left-3 top-3 text-stone-500" />
                  <input
                    type="text"
                    value={addressOrNotes}
                    onChange={(e) => setAddressOrNotes(e.target.value)}
                    placeholder="Ej: Av. Principal 245, portón negro"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-[#0b0d14] border border-white/10 focus:border-sky-500/60 rounded-xl text-sm text-white focus:outline-none placeholder:text-stone-600"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-stone-400 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`px-5 py-2.5 font-extrabold text-xs rounded-xl shadow-lg cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 ${
                isDelivery
                  ? "bg-sky-500 hover:bg-sky-400 text-stone-950 shadow-sky-500/20"
                  : "bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-amber-500/20"
              }`}
            >
              <span>Continuar al Menú</span>
              <span>➔</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function QuickOrderTypeModal(props: QuickOrderTypeModalProps) {
  if (!props.mode) return null;
  return (
    <QuickOrderTypeModalBody
      key={props.mode}
      mode={props.mode}
      onClose={props.onClose}
      onConfirm={props.onConfirm}
    />
  );
}
