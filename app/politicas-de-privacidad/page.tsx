// app/politicas-de-privacidad/page.tsx
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShieldCheck, Lock, ArrowLeft, Eye, Database, FileCheck, CheckCircle2 } from 'lucide-react';

export const metadata = {
  title: 'Políticas de Privacidad y Protección de Datos | Komi SaaS',
  description: 'Política de tratamiento de datos personales conforme a la Ley N° 29733 de la República del Perú.',
};

export default function PoliticasDePrivacidadPage() {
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
              <span className="text-[10px] text-amber-400 font-mono tracking-wider uppercase block -mt-1">Seguridad & Privacidad de Datos</span>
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <ShieldCheck size={14} />
            <span>Ley N° 29733 de Protección de Datos Personales (Perú)</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
            Políticas de Privacidad
          </h1>
          <p className="text-sm sm:text-base text-stone-400 max-w-2xl mx-auto leading-relaxed">
            Conoce cómo protegemos, procesamos y resguardamos tu información personal, la de tus comensales y los datos comerciales de tu restaurante.
          </p>
          <div className="flex items-center justify-center gap-6 text-xs text-stone-400 pt-2 font-mono">
            <span>Última revisión: Setiembre 2026</span>
            <span>·</span>
            <span>Estándares de Cifrado Militar TLS 1.3 / AES-256</span>
          </div>
        </div>
      </div>

      {/* Navegación rápida entre documentos legales */}
      <div className="bg-stone-900/40 border-b border-stone-800/80 px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-4 text-xs font-semibold">
          <Link href="/terminos-y-condiciones" className="text-stone-400 hover:text-stone-200 transition-colors">
            Términos y Condiciones
          </Link>
          <span className="text-amber-400 border-b-2 border-amber-400 pb-0.5">Políticas de Privacidad (Ley 29733)</span>
          <Link href="/politicas-de-cookies" className="text-stone-400 hover:text-stone-200 transition-colors">
            Política de Cookies
          </Link>
        </div>
      </div>

      {/* Contenido de Privacidad */}
      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-10 leading-relaxed text-stone-300 text-sm sm:text-[15px]">
        {/* Compromiso Fundamental */}
        <div className="p-5 rounded-2xl bg-stone-900/80 border border-stone-800 space-y-3">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-400" />
            Nuestro Compromiso Fundamental de Confidencialidad
          </h3>
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            En <strong>KOMI</strong>, respetamos y garantizamos la privacidad de cada uno de nuestros clientes y de sus usuarios finales. Cumplimos con los principios rectores de la <strong>Ley N° 29733 (Ley de Protección de Datos Personales de la República del Perú)</strong> y su Reglamento aprobado mediante Decreto Supremo N° 003-2013-JUS.
          </p>
        </div>

        {/* 1. Responsable del Tratamiento */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">1</span>
            Identificación del Responsable del Banco de Datos
          </h2>
          <p>
            El responsable del tratamiento y banco de datos de la plataforma digital es <strong>KOMI SaaS</strong>, con domicilio legal en la República del Perú. Para cualquier consulta o ejercicio de derechos sobre tus datos, nuestro canal oficial de privacidad es: <code className="text-amber-400 bg-stone-900 px-2 py-0.5 rounded">privacidad@komi.app</code>.
          </p>
        </section>

        {/* 2. Datos Recopilados */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">2</span>
            ¿Qué Datos Personales Recopilamos?
          </h2>
          <p>Recopilamos únicamente los datos indispensables para la operatividad del restaurante:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div className="p-3.5 bg-stone-900/60 rounded-xl border border-stone-800 space-y-1">
              <p className="font-bold text-amber-400">A. Datos de Titulares de Negocio:</p>
              <p className="text-stone-300">• Nombres y Apellidos completos.</p>
              <p className="text-stone-300">• Número de DNI o RUC.</p>
              <p className="text-stone-300">• Teléfono celular / WhatsApp de contacto.</p>
              <p className="text-stone-300">• Correo electrónico corporativo o personal.</p>
              <p className="text-stone-300">• Dirección física de las sedes del restaurante.</p>
            </div>
            <div className="p-3.5 bg-stone-900/60 rounded-xl border border-stone-800 space-y-1">
              <p className="font-bold text-amber-400">B. Datos Operativos y de Comensales:</p>
              <p className="text-stone-300">• Nombre del comensal o número de mesa.</p>
              <p className="text-stone-300">• Detalle de platos y bebidas ordenadas.</p>
              <p className="text-stone-300">• Importe consumido y medio de pago.</p>
              <p className="text-stone-300">• Dirección de entrega (en órdenes Delivery).</p>
              <p className="text-stone-300">• Registros de auditoría de turnos de caja.</p>
            </div>
          </div>
        </section>

        {/* 3. Finalidades */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">3</span>
            Finalidad del Tratamiento de los Datos
          </h2>
          <p>Los datos personales son tratados con las siguientes finalidades explícitas y legítimas:</p>
          <ul className="list-disc pl-6 space-y-1 text-stone-300 text-xs sm:text-sm">
            <li>Habilitar el funcionamiento del punto de venta, comandas y pantalla de cocina en vivo.</li>
            <li>Emisión de comprobantes de pago electrónicos autorizados por SUNAT (Boletas y Facturas).</li>
            <li>Generación de reportes de ventas, arqueos de caja y auditoría interna para el dueño del negocio.</li>
            <li>Gestión de la membresía SaaS, facturación del servicio y validación de vouchers de pago.</li>
            <li>Soporte técnico, mantenimiento de infraestructura y prevención de ataques cibernéticos o fraudes.</li>
          </ul>
        </section>

        {/* 4. Cláusula de No Comercialización */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-emerald-400 text-sm flex items-center justify-center font-mono font-bold">4</span>
            Cláusula de Confidencialidad y Prohibición de Venta de Datos
          </h2>
          <div className="p-4 bg-emerald-950/30 border border-emerald-500/40 rounded-xl space-y-2">
            <p className="font-bold text-emerald-300 text-sm sm:text-base">
              GARANTÍA DE CERO VENTA O TRASPASO DE DATOS:
            </p>
            <p className="text-xs sm:text-sm text-stone-300">
              Komi <strong>JAMÁS VENDE, ALQUILA, TRANSFIERE NI COMERCIALIZA</strong> las bases de datos de clientes, números de teléfono, correos electrónicos ni el historial de ventas de los restaurantes a empresas de publicidad, corredores de datos (*data brokers*) o terceros con fines de prospección comercial. Tus datos pertenecen a tu negocio.
            </p>
          </div>
        </section>

        {/* 5. Ciberseguridad y Cifrado */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">5</span>
            Medidas Técnicas de Ciberseguridad Implementadas
          </h2>
          <p>
            Para evitar cualquier filtración, robo o acceso indebido por parte de hackers, aplicamos un conjunto de salvaguardas de nivel corporativo:
          </p>
          <div className="space-y-2.5 text-xs sm:text-sm">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong>Cifrado en Tránsito (TLS 1.3 / HTTPS):</strong> Toda la comunicación entre tu navegador o celular y nuestros servidores viaja encriptada con certificados SSL de 256 bits con HSTS forzado.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong>Contraseñas con Hashing Criptográfico (Bcrypt):</strong> Ninguna contraseña se almacena en texto plano. Se procesan con salt criptográfico de alta resistencia.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong>Tokens Firmados Criptográficamente (HMAC-SHA256):</strong> Las sesiones administrativas se firman mediante algoritmos simétricos inviolables, impidiendo la falsificación o elevación de privilegios.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong>Cookies Blindadas HttpOnly & SameSite Strict:</strong> Los tokens de sesión se encapsulan en cookies no accesibles mediante JavaScript, neutralizando por completo el robo de sesión por inyecciones XSS y ataques CSRF.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong>Rate Limiting Anti-Fuerza Bruta:</strong> Mecanismo activo que bloquea intentos repetidos de adivinación de claves o ataques automatizados de denegación de servicio.
              </p>
            </div>
          </div>
        </section>

        {/* 6. Derechos ARCO */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">6</span>
            Ejercicio de Derechos ARCO (Acceso, Rectificación, Cancelación y Oposición)
          </h2>
          <p>
            De conformidad con la Ley N° 29733, tienes el derecho en cualquier momento de:
          </p>
          <ul className="list-disc pl-6 space-y-1 text-stone-300 text-xs sm:text-sm">
            <li><strong>Acceso:</strong> Conocer qué datos personales tuyos o de tu negocio están registrados en la plataforma.</li>
            <li><strong>Rectificación:</strong> Solicitar la corrección o actualización de datos inexactos o incompletos.</li>
            <li><strong>Cancelación:</strong> Solicitar la supresión de tus datos cuando ya no sean necesarios para la relación contractual.</li>
            <li><strong>Oposición:</strong> Oponerte al tratamiento de tus datos para fines específicos no esenciales.</li>
          </ul>
          <p className="text-xs text-stone-400">
            Para ejercer tus derechos ARCO, envía una solicitud formal al correo <strong>privacidad@komi.app</strong> adjuntando copia simple de tu DNI o documento de representación legal. Atenderemos tu solicitud dentro de los plazos máximos legales establecidos por el Ministerio de Justicia del Perú.
          </p>
        </section>
      </main>

      {/* Footer Legal */}
      <footer className="border-t border-stone-800/80 py-8 px-4 text-center text-xs text-stone-400 bg-stone-950">
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-6 text-stone-300 font-medium">
            <Link href="/terminos-y-condiciones" className="hover:text-amber-400 transition-colors">Términos y Condiciones</Link>
            <Link href="/politicas-de-privacidad" className="text-amber-400 underline">Políticas de Privacidad</Link>
            <Link href="/politicas-de-cookies" className="hover:text-amber-400 transition-colors">Política de Cookies</Link>
            <Link href="/login" className="hover:text-amber-400 transition-colors">Acceso a Clientes</Link>
          </div>
          <p>© {new Date().getFullYear()} KOMI. Todos los derechos reservados. Cumplimiento Ley N° 29733 - República del Perú.</p>
        </div>
      </footer>
    </div>
  );
}
