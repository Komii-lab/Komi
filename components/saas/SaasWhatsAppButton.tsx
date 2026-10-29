"use client";
import Image from "next/image";
import { pushEvent } from "@/lib/analytics";

export default function SaasWhatsAppButton() {
  const phoneNumber = "51983495868";
  const defaultMessage = encodeURIComponent(
    "Hola, tengo dudas sobre el sistema Komi para mi restaurante. ¿Me podrían dar información o una demostración rápida?"
  );

  return (
    <aside aria-label="Contacto por WhatsApp" className="fixed bottom-6 right-5 sm:bottom-7 sm:right-7 z-50 flex items-center group">
      <a
        href={`https://wa.me/${phoneNumber}?text=${defaultMessage}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => pushEvent('contact_click', { channel: 'whatsapp', location: 'floating_button' })}
        className="w-13 h-13 sm:w-14 sm:h-14 flex items-center justify-center rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-2xl shadow-emerald-950/80 border border-emerald-400/40 transition-all hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-md"
        title="¿Tienes dudas? Escríbenos por WhatsApp"
        aria-label="Chatear por WhatsApp"
      >
        <div className="relative w-7 h-7 sm:w-8 sm:h-8 shrink-0">
          <Image
            src="/Wspicono.png"
            alt="WhatsApp"
            fill
            className="object-contain"
          />
        </div>
      </a>
    </aside>
  );
}
