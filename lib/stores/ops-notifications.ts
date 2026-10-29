import { create } from 'zustand';

export type OpsNotificationType = 'new_order' | 'order_ready' | 'item_ready' | 'info';

export interface OpsNotification {
  id: string;
  type: OpsNotificationType;
  title: string;
  subtitle?: string;
  tableNumber?: string | null;
  orderType?: 'mesa' | 'llevar' | 'delivery';
  timestamp: number;
}

interface OpsNotificationState {
  notifications: OpsNotification[];
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  notify: (notif: Omit<OpsNotification, 'id' | 'timestamp'>) => void;
  dismiss: (id: string) => void;
}

// Reproductor de Chime sintetizado con Web Audio API de alta fidelidad
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedAudioCtx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) sharedAudioCtx = new AudioCtx();
    }
  } catch {}
  return sharedAudioCtx;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {}
  };
  window.addEventListener('click', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export async function playChimeSound(type: OpsNotificationType = 'new_order') {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const playTone = (freq: number, startDelay: number, duration: number, gainLevel: number = 0.3) => {
      const t = ctx.currentTime + startDelay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(gainLevel, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + duration);
    };

    if (type === 'order_ready' || type === 'item_ready') {
      // Doble ding ascendente alegre (plato listo en cocina)
      playTone(587.33, 0, 0.35, 0.28); // D5
      playTone(880.00, 0.12, 0.45, 0.32); // A5
    } else {
      // Timbre de campana de restaurante para nuevo pedido (Uber Eats / POS bell)
      // Acorde armónico ascendente nítido: C5 (523Hz) -> G5 (784Hz) -> C6 (1046Hz)
      playTone(523.25, 0, 0.28, 0.28);
      playTone(783.99, 0.12, 0.32, 0.32);
      playTone(1046.50, 0.25, 0.55, 0.38);
    }
  } catch (e) {
    console.warn('Audio chime warning:', e);
  }
}

export const useOpsNotificationStore = create<OpsNotificationState>((set, get) => ({
  notifications: [],
  soundEnabled: true,
  setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
  notify: ({ type, title, subtitle, tableNumber, orderType }) => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newNotif: OpsNotification = {
      id,
      type,
      title,
      subtitle,
      tableNumber,
      orderType,
      timestamp: Date.now(),
    };

    if (get().soundEnabled) {
      playChimeSound(type);
    }

    // Puente a Android Nativo (Komi Staff APK) para emitir notificación en barra de estado y vibrar
    if (typeof window !== 'undefined' && (window as any).KomiNative) {
      try {
        (window as any).KomiNative.showLocalNotification(
          title,
          subtitle || '',
          type,
          tableNumber ? String(tableNumber) : ''
        );
        (window as any).KomiNative.vibrate(350);
      } catch (e) {
        console.warn('[KomiNative] Error invocando notificación nativa:', e);
      }
    }

    set((state) => ({
      // Mantener máximo 2 notificaciones simultáneas para no abarrotar la vista móvil
      notifications: [newNotif, ...state.notifications.slice(0, 1)],
    }));

    // Auto-cierre no invasivo exacto de 3.8 segundos
    setTimeout(() => {
      get().dismiss(id);
    }, 3800);
  },
  dismiss: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    }));
  },
}));
