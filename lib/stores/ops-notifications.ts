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

// Reproductor de Chime sutil sintetizado con Web Audio API (cero dependencias externas de red o archivos mp3)
export function playChimeSound(type: OpsNotificationType = 'new_order') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';

    if (type === 'order_ready' || type === 'item_ready') {
      // Doble ding ascendente alegre (plato listo)
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } else {
      // Ding de campana de cocina cálido (nuevo pedido)
      osc.frequency.setValueAtTime(783.99, now); // G5
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.08); // C6
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  } catch {
    // Si el navegador bloquea audio antes de interacción de usuario, ignorar silenciosamente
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
