// app/politicas-de-cookies/page.tsx
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Cookie, ShieldCheck, ArrowLeft, Lock, CheckCircle2, Settings, Info } from 'lucide-react';

export const metadata = {
  title: 'Política de Cookies y Almacenamiento Seguro | Komi SaaS',
  description: 'Información sobre el uso de cookies técnicas, tokens seguros HttpOnly y almacenamiento local en la plataforma.',
};

export default function PoliticasDeCookiesPage() {
  return (
    <div className="min-h-screen bg-stone-950 text-stone-200 font-sans selection:bg-amber-500/30 selection:text-amber-300">
      {/* Barra de Navegación Superior */}
      <header className="sticky top-0 z-50 bg-stone-950/80 backdrop-blur-md border-b border-stone-800/80 px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-9 h-9 rounded-full overflow-hidden bg-white border border-amber-500/40 shadow-sm shrink-0">
              <Image src="/logokomi.png" alt="Komi" fill className="object-cover scale-[1.2]" priority />
            </div>
            <div>
              <span className="font-extrabold text-white text-base tracking-tight block">KOMI</span>
              <span className="text-[10px] text-amber-400 font-mono tracking-wider uppercase block -mt-1">Gestión de Cookies y Sesión Segura</span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-white px-3 py-1.5 rounded-lg border border-stone-800 hover:border-stone-700 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Volver a la App</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Header */}
      <div className="bg-gradient-to-b from-stone-900/60 to-stone-950 border-b border-stone-800/60 py-12 px-4 sm:px-8">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold">
            <Cookie size={14} />
            <span>Transparencia y Almacenamiento Local Seguro</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
            Política de Cookies
          </h1>
          <p className="text-sm sm:text-base text-stone-400 max-w-2xl mx-auto leading-relaxed">
            Te explicamos qué son las cookies, qué tipos utilizamos en la plataforma Komi y por qué aplicamos tecnologías de protección activa para impedir el robo de credenciales.
          </p>
          <div className="flex items-center justify-center gap-6 text-xs text-stone-400 pt-2 font-mono">
            <span>Última revisión: Setiembre 2026</span>
            <span>·</span>
            <span>Cookies HttpOnly / SameSite Strict Activas</span>
          </div>
        </div>
      </div>

      {/* Navegación rápida entre documentos legales */}
      <div className="bg-stone-900/40 border-b border-stone-800/80 px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-4 text-xs font-semibold">
          <Link href="/terminos-y-condiciones" className="text-stone-400 hover:text-stone-200 transition-colors">
            Términos y Condiciones
          </Link>
          <Link href="/politicas-de-privacidad" className="text-stone-400 hover:text-stone-200 transition-colors">
            Políticas de Privacidad (Ley 29733)
          </Link>
          <span className="text-amber-400 border-b-2 border-amber-400 pb-0.5">Política de Cookies</span>
        </div>
      </div>

      {/* Contenido de Cookies */}
      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-10 leading-relaxed text-stone-300 text-sm sm:text-[15px]">
        {/* ¿Qué es una cookie? */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Info className="w-5 h-5 text-amber-400" />
            ¿Qué son las Cookies y Tecnologías Similares?
          </h2>
          <p>
            Una cookie es un pequeño archivo de texto que un sitio web descarga en tu dispositivo (computadora, tablet o smartphone) cuando accedes a él. Permite que la plataforma recuerde tus acciones y preferencias (como inicio de sesión, sucursal activa, carrito de comanda y configuraciones del POS) durante un período determinado, evitando que tengas que volver a configurarlas cada vez que navegas de una página a otra.
          </p>
        </section>

        {/* Tipos de Cookies que utilizamos */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-400" />
            ¿Qué Categorías de Cookies Utilizamos en Komi?
          </h2>

          <div className="space-y-4">
            {/* Categoría 1: Esenciales */}
            <div className="p-4 rounded-xl bg-stone-900/70 border border-stone-800 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  1. Cookies Técnicas y de Seguridad Estricta (Obligatorias)
                </h3>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  Siempre Activas
                </span>
              </div>
              <p className="text-xs sm:text-sm text-stone-300">
                Son absolutamente necesarias para que la plataforma funcione y no pueden ser desactivadas en nuestros sistemas. Gestionan la autenticación de usuarios, la protección contra falsificación de solicitudes en sitios cruzados (*CSRF*), el control de acceso a los roles de Cajero, Mesero, Chef y Super Administrador, y la persistencia de mesas ocupadas.
              </p>
              <div className="bg-stone-950 p-2.5 rounded-lg border border-stone-800 font-mono text-xs text-stone-400 space-y-1">
                <p><strong className="text-amber-400">session:</strong> Mantiene la sesión activa firmada del usuario en el punto de venta (Duración: 24 horas).</p>
                <p><strong className="text-amber-400">superadmin_token:</strong> Token criptográfico firmado HMAC-SHA256 con bandera HttpOnly para acceso al centro de mando 360°.</p>
              </div>
            </div>

            {/* Categoría 2: Preferencias y Estado */}
            <div className="p-4 rounded-xl bg-stone-900/70 border border-stone-800 space-y-2">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                2. Cookies y Almacenamiento de Preferencias
              </h3>
              <p className="text-xs sm:text-sm text-stone-300">
                Permiten que la plataforma recuerde información que modifica el comportamiento o aspecto de la aplicación, como la sucursal seleccionada por el cajero, el estado del turno de caja activo o el filtro del historial de pedidos.
              </p>
            </div>

            {/* Categoría 3: Rendimiento y Telemetría */}
            <div className="p-4 rounded-xl bg-stone-900/70 border border-stone-800 space-y-2">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                3. Métricas de Rendimiento Técnico (Sin Rastreo de Terceros)
              </h3>
              <p className="text-xs sm:text-sm text-stone-300">
                Nos ayudan a medir el tiempo de respuesta de los pedidos y la velocidad de carga de la carta digital, con el único fin de optimizar el servicio para el restaurante. <strong>No utilizamos cookies de seguimiento publicitario ni redes de terceros para crear perfiles de consumo.</strong>
              </p>
            </div>
          </div>
        </section>

        {/* Blindaje Criptográfico de Cookies */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-400" />
            Blindaje Criptográfico: ¿Por qué usamos Cookies HttpOnly?
          </h2>
          <p>
            A diferencia de sitios web convencionales donde las credenciales se almacenan en variables legibles por JavaScript en el navegador (*localStorage o document.cookie*), en Komi implementamos <strong>Cookies HttpOnly con atributo SameSite=Strict</strong>.
          </p>
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2 text-xs sm:text-sm">
            <p className="font-bold text-amber-300">¿Qué significa esto para tu seguridad?</p>
            <ul className="list-disc pl-5 space-y-1 text-stone-300">
              <li><strong>Inaccesibles para Scripts Maliciosos:</strong> Ningún script o extensión maliciosa instalada en tu navegador puede leer o extraer tus cookies de sesión.</li>
              <li><strong>Protección contra Ataques XSS:</strong> Si una página externa intentara inyectar código, las cookies de Komi permanecen ocultas e inviolables en el motor del navegador.</li>
              <li><strong>Protección contra Ataques CSRF:</strong> Con SameSite=Strict, el navegador bloquea el envío de la cookie en peticiones provenientes de cualquier dominio externo no autorizado.</li>
            </ul>
          </div>
        </section>

        {/* ¿Cómo gestionar o deshabilitar cookies? */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-400" />
            ¿Cómo Gestionar o Desactivar las Cookies en tu Navegador?
          </h2>
          <p>
            Puedes permitir, bloquear o eliminar las cookies instaladas en tu equipo mediante la configuración de las opciones de tu navegador de internet:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-stone-900 rounded-lg border border-stone-800">
              <strong className="text-white block mb-1">Google Chrome / Android:</strong>
              <span className="text-stone-400">Configuración &gt; Privacidad y seguridad &gt; Cookies de terceros.</span>
            </div>
            <div className="p-3 bg-stone-900 rounded-lg border border-stone-800">
              <strong className="text-white block mb-1">Mozilla Firefox:</strong>
              <span className="text-stone-400">Ajustes &gt; Privacidad y seguridad &gt; Cookies y datos del sitio.</span>
            </div>
            <div className="p-3 bg-stone-900 rounded-lg border border-stone-800">
              <strong className="text-white block mb-1">Apple Safari / iOS:</strong>
              <span className="text-stone-400">Preferencias &gt; Privacidad &gt; Bloquear todas las cookies.</span>
            </div>
            <div className="p-3 bg-stone-900 rounded-lg border border-stone-800">
              <strong className="text-white block mb-1">Microsoft Edge:</strong>
              <span className="text-stone-400">Configuración &gt; Permisos del sitio &gt; Cookies y datos almacenados.</span>
            </div>
          </div>
          <p className="text-xs text-rose-300">
            * Nota operativa: Si bloqueas las cookies técnicas estrictamente necesarias en tu navegador, no será posible iniciar sesión en los módulos de punto de venta, comandas y cocina del restaurante.
          </p>
        </section>
      </main>

      {/* Footer Legal */}
      <footer className="border-t border-stone-800/80 py-8 px-4 text-center text-xs text-stone-400 bg-stone-950">
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-6 text-stone-300 font-medium">
            <Link href="/terminos-y-condiciones" className="hover:text-amber-400 transition-colors">Términos y Condiciones</Link>
            <Link href="/politicas-de-privacidad" className="hover:text-amber-400 transition-colors">Políticas de Privacidad</Link>
            <Link href="/politicas-de-cookies" className="text-amber-400 underline">Política de Cookies</Link>
            <Link href="/login" className="hover:text-amber-400 transition-colors">Acceso a Clientes</Link>
          </div>
          <p>© {new Date().getFullYear()} KOMI. Todos los derechos reservados. Estándares de seguridad de datos web.</p>
        </div>
      </footer>
    </div>
  );
}
