"use client";

import { useEffect, useState } from "react";

export interface OfflineStatus {
  isOffline: boolean;
  wasOffline: boolean;
}

/**
 * Hook para monitorear el estado de conexión de red del dispositivo en tiempo real.
 * Permite que las interfaces de mozo y caja muestren un banner no invasivo si se pierde señal Wi-Fi.
 */
export function useOfflineDetector(): OfflineStatus {
  const [isOffline, setIsOffline] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOffline(!navigator.onLine);

    const handleOffline = () => {
      setIsOffline(true);
      setWasOffline(true);
    };

    const handleOnline = () => {
      setIsOffline(false);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return { isOffline, wasOffline };
}
