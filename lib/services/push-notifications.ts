"use client";

import { Capacitor } from "@capacitor/core";
import {
  PushNotifications,
  Token,
  PushNotificationSchema,
  ActionPerformed,
} from "@capacitor/push-notifications";

// Estado en memoria del token y listeners
let currentPushToken: string | null = null;
let isInitialized = false;

type NotificationCallback = (notification: PushNotificationSchema) => void;
type ActionCallback = (action: ActionPerformed) => void;

const notificationListeners = new Set<NotificationCallback>();
const actionListeners = new Set<ActionCallback>();

/**
 * Determina si las notificaciones push nativas están soportadas en el entorno actual
 */
export function isPushSupported(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

/**
 * Obtiene el token FCM registrado actualmente en el dispositivo
 */
export function getPushToken(): string | null {
  if (currentPushToken) return currentPushToken;
  if (typeof window !== "undefined") {
    return localStorage.getItem("komi_fcm_token");
  }
  return null;
}

/**
 * Registra el token FCM en el backend de Komi para asociarlo a la cuenta del mozo/cocinero
 */
async function sendTokenToBackend(token: string, userId?: string, role?: string): Promise<boolean> {
  try {
    const res = await fetch("/api/push/register-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        platform: Capacitor.getPlatform(),
        userId,
        role,
        registeredAt: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn("[Push] Error enviando token al backend:", err);
    return false;
  }
}

/**
 * Inicializa el subsistema de Notificaciones Push con Capacitor y FCM
 */
export async function initPushNotifications(options?: {
  userId?: string;
  role?: string;
  onReceive?: NotificationCallback;
  onTap?: ActionCallback;
}): Promise<{ success: boolean; token?: string; error?: string }> {
  if (!isPushSupported()) {
    return {
      success: false,
      error: "Notificaciones push nativas no soportadas en este navegador web (requiere APK Capacitor).",
    };
  }

  if (options?.onReceive) notificationListeners.add(options.onReceive);
  if (options?.onTap) actionListeners.add(options.onTap);

  if (isInitialized) {
    return { success: true, token: currentPushToken || undefined };
  }

  try {
    // 1. Solicitar permisos de notificación (Android 13+ POST_NOTIFICATIONS)
    let permStatus = await PushNotifications.checkPermissions();

    if (permStatus.receive === "prompt") {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== "granted") {
      return {
        success: false,
        error: "Permiso de notificaciones push rechazado por el usuario.",
      };
    }

    // 2. Registrar listeners para FCM
    await PushNotifications.addListener("registration", async (token: Token) => {
      console.log("[Push FCM] Token obtenido con éxito:", token.value);
      currentPushToken = token.value;
      if (typeof window !== "undefined") {
        localStorage.setItem("komi_fcm_token", token.value);
      }
      await sendTokenToBackend(token.value, options?.userId, options?.role);
    });

    await PushNotifications.addListener("registrationError", (err: any) => {
      console.error("[Push FCM] Error en registro FCM:", err);
    });

    // 3. Notificación recibida en primer plano (Foreground)
    await PushNotifications.addListener(
      "pushNotificationReceived",
      (notification: PushNotificationSchema) => {
        console.log("[Push FCM] Notificación recibida en primer plano:", notification);
        notificationListeners.forEach((cb) => cb(notification));
      }
    );

    // 4. Acción al tocar la notificación (Tap / Background wakeup)
    await PushNotifications.addListener(
      "pushNotificationActionPerformed",
      (action: ActionPerformed) => {
        console.log("[Push FCM] Acción de notificación tocada:", action);
        actionListeners.forEach((cb) => cb(action));
      }
    );

    // 5. Registrar dispositivo en Firebase Cloud Messaging si está configurado explícitamente
    try {
      if (typeof window !== "undefined" && window.localStorage?.getItem("enable_fcm_push") === "true") {
        await PushNotifications.register();
      }
    } catch (fcmErr) {
      console.warn("[Push FCM] FCM no configurado en APK, usando servicio nativo KomiNative:", fcmErr);
    }
    isInitialized = true;

    return { success: true, token: currentPushToken || undefined };
  } catch (err: any) {
    console.warn("[Push FCM] Aviso inicializando notificaciones (fallback a KomiNative):", err);
    return { success: true };
  }
}

/**
 * Suscribe un callback a notificaciones recibidas en primer plano
 */
export function onPushNotification(callback: NotificationCallback): () => void {
  notificationListeners.add(callback);
  return () => notificationListeners.delete(callback);
}

/**
 * Suscribe un callback al toque de una notificación
 */
export function onNotificationTap(callback: ActionCallback): () => void {
  actionListeners.add(callback);
  return () => actionListeners.delete(callback);
}
