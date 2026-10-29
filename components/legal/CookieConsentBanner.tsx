// components/legal/CookieConsentBanner.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Cookie, X } from 'lucide-react';
import { pushEvent } from '@/lib/analytics';

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Verificar si el usuario ya aceptó cookies
    const consent = localStorage.getItem('komi_cookie_consent');
    if (!consent) {
      // Mostrar con ligera animación diferida para no interferir con la carga inicial
      const timer = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAcceptAll = () => {
    localStorage.setItem('komi_cookie_consent', 'accepted');
    pushEvent('cookie_consent', { consent: 'accepted' });
    setVisible(false);
  };

  const handleAcceptEssential = () => {
    localStorage.setItem('komi_cookie_consent', 'essential');
    pushEvent('cookie_consent', { consent: 'essential' });
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      aria-label="Aviso de cookies y privacidad"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 animate-in fade-in slide-in-from-bottom-5 duration-300"
    >
      <div className="bg-stone-900/95 backdrop-blur-md border border-stone-700/80 shadow-2xl rounded-2xl p-4 sm:p-5 text-stone-200 text-xs sm:text-sm space-y-3.5 ring-1 ring-amber-500/20">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Cookie size={18} />
            </div>
            <div>
              <h4 className="font-bold text-white text-xs sm:text-sm leading-tight">Privacidad y Cookies</h4>
              <p className="text-[11px] text-stone-400 font-mono">Seguridad Criptográfica Activa</p>
            </div>
          </div>
          <button
            onClick={handleAcceptEssential}
            className="text-stone-400 hover:text-stone-200 transition-colors p-1 rounded-lg hover:bg-stone-800"
            title="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-xs text-stone-300 leading-relaxed">
          Utilizamos cookies técnicas y criptográficas con atributos <strong>HttpOnly</strong> para garantizar la seguridad de tus sesiones en el POS, proteger tu cuenta contra ciberataques y procesar pedidos en tiempo real.
        </p>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-800 text-[11px]">
          <Link
            href="/politicas-de-cookies"
            className="text-amber-400 hover:text-amber-300 underline font-medium transition-colors"
          >
            Leer Política de Cookies
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAcceptEssential}
              className="px-2.5 py-1.5 rounded-lg border border-stone-700 text-stone-300 hover:bg-stone-800 font-semibold transition-colors"
            >
              Solo Técnicas
            </button>
            <button
              onClick={handleAcceptAll}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-extrabold shadow-sm transition-all active:scale-95"
            >
              Aceptar
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
