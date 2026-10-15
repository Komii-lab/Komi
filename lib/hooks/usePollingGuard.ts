"use client";

/**
 * Guardián central de polling: evita consumo de datos (egress Supabase)
 * cuando la cuenta NO está en uso.
 *
 * Una cuenta se considera "en uso" solo si la pestaña está visible
 * Y hubo actividad (toque, clic, tecla, scroll) recientemente.
 * Si la pestaña está oculta o el usuario lleva minutos sin interactuar,
 * los intervalos deben saltarse la petición.
 *
 * Tiempos sugeridos:
 *  - Tienda pública: 5 min (visitantes que abandonan la pestaña)
 *  - Paneles staff/admin: 10 min
 *  - Cocina KDS: 30 min (pantalla que se mira sin tocar)
 */

let lastActivity = 0;
let installed = false;

function ensureInstalled() {
  if (installed || typeof window === "undefined" || typeof document === "undefined") return;
  installed = true;
  lastActivity = Date.now();
  const mark = () => {
    lastActivity = Date.now();
  };
  const opts: AddEventListenerOptions = { passive: true, capture: true };
  window.addEventListener("pointerdown", mark, opts);
  window.addEventListener("keydown", mark, opts);
  window.addEventListener("touchstart", mark, opts);
  window.addEventListener("wheel", mark, opts);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) lastActivity = Date.now();
  });
}

/**
 * Devuelve true si el polling debe PAUSARSE (no hay nadie usando la cuenta).
 */
export function shouldPausePolling(idleMs: number = 10 * 60 * 1000): boolean {
  ensureInstalled();
  if (typeof document !== "undefined" && document.hidden) return true;
  if (!lastActivity) return false;
  return Date.now() - lastActivity > idleMs;
}

export const IDLE_TIMEOUTS = {
  storefront: 5 * 60 * 1000,
  staff: 10 * 60 * 1000,
  kitchen: 30 * 60 * 1000,
} as const;
