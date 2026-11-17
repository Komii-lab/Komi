import { Vibration } from 'react-native';

/**
 * Emite un timbre sonoro agradable (chime de cocina/salón) usando Web Audio API.
 * Funciona perfectamente dentro de Android WebViews sin requerir dependencias nativas externas.
 */
export function playNotificationChime(frequency = 587.33, toFrequency = 880) {
  try {
    if (typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'sine';
        const now = ctx.currentTime;
        osc.frequency.setValueAtTime(frequency, now);
        osc.frequency.exponentialRampToValueAtTime(toFrequency, now + 0.18);

        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.35, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        osc.start(now);
        osc.stop(now + 0.45);
      }
    }
  } catch (e) {
    // Silencioso si audio no está habilitado por política del sistema
  }
}

/**
 * Doble campana para avisar a los mozos que una comanda está lista para servir.
 */
export function playReadyChime() {
  playNotificationChime(880, 1174.66); // La5 a Re6
  setTimeout(() => {
    playNotificationChime(880, 1318.51); // La5 a Mi6
  }, 220);
}

/**
 * Notificación combinada (sonido + vibración + notificación local en barra de estado)
 */
export function triggerStaffAlert(title: string, message: string, type: 'new_order' | 'order_ready' = 'new_order', tableNumber = '') {
  if (type === 'new_order') {
    playNotificationChime();
    Vibration.vibrate([0, 250, 100, 250, 100, 350]);
  } else {
    playReadyChime();
    Vibration.vibrate([0, 200, 100, 300]);
  }

  if (typeof window !== 'undefined' && (window as any).KomiNative?.showLocalNotification) {
    try {
      (window as any).KomiNative.showLocalNotification(title, message, type, tableNumber);
    } catch {}
  }
}
