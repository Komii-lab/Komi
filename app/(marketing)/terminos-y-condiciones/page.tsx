// app/terminos-y-condiciones/page.tsx
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShieldCheck, FileText, ArrowLeft, Lock, Scale, AlertTriangle, CheckCircle2, Building, RefreshCw } from 'lucide-react';

export const metadata = {
  title: 'Términos y Condiciones de Servicio | Komi SaaS',
  description: 'Términos y condiciones legales de contratación, uso del software SaaS para restaurantes y limitación de responsabilidad.',
};

export default function TerminosYCondicionesPage() {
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
              <span className="text-[10px] text-amber-400 font-mono tracking-wider uppercase block -mt-1">Plataforma Gastronómica SaaS</span>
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
            <Scale size={14} />
            <span>Marco Jurídico y Contractual Vinculante</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
            Términos y Condiciones de Uso
          </h1>
          <p className="text-sm sm:text-base text-stone-400 max-w-2xl mx-auto leading-relaxed">
            Reglas de contratación, prestación del software SaaS para restaurantes, licencias de uso, limitación estricta de responsabilidad y protección legal.
          </p>
          <div className="flex items-center justify-center gap-6 text-xs text-stone-400 pt-2 font-mono">
            <span>Última actualización: Setiembre 2026</span>
            <span>·</span>
            <span>Jurisdicción: República del Perú</span>
          </div>
        </div>
      </div>

      {/* Navegación rápida entre documentos legales */}
      <div className="bg-stone-900/40 border-b border-stone-800/80 px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-4 text-xs font-semibold">
          <span className="text-amber-400 border-b-2 border-amber-400 pb-0.5">Términos y Condiciones</span>
          <Link href="/politicas-de-privacidad" className="text-stone-400 hover:text-stone-200 transition-colors">
            Políticas de Privacidad (Ley 29733)
          </Link>
          <Link href="/politicas-de-cookies" className="text-stone-400 hover:text-stone-200 transition-colors">
            Política de Cookies
          </Link>
        </div>
      </div>

      {/* Contenido Legal Completo */}
      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-10 leading-relaxed text-stone-300 text-sm sm:text-[15px]">
        {/* Banner de Aviso Legal */}
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-4">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-stone-300 space-y-1">
            <p className="font-bold text-amber-300">AVISO LEGAL IMPORTANTE:</p>
            <p>
              El acceso, registro, contratación o uso de la plataforma digital <strong>Komi</strong> constituye la aceptación plena, expresa e irrevocable de todas las cláusulas contenidas en el presente instrumento legal. Si no está de acuerdo con alguno de estos términos, deberá abstenerse de utilizar el sistema.
            </p>
          </div>
        </div>

        {/* 1. Objeto */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">1</span>
            Objeto y Partes del Contrato
          </h2>
          <p>
            El presente contrato de Términos y Condiciones de Servicio regula la relación jurídica entre <strong>KOMI</strong> (en adelante, &quot;La Plataforma&quot; o &quot;El Proveedor&quot;) y cualquier persona natural o jurídica (en adelante, &quot;El Usuario&quot;, &quot;El Cliente&quot; o &quot;El Restaurante&quot;) que acceda, se registre, configure o contrate los servicios tecnológicos de software como servicio (*SaaS*).
          </p>
        </section>

        {/* 2. Naturaleza del Servicio */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">2</span>
            Naturaleza del Software SaaS Gastronómico
          </h2>
          <p>
            Komi provee una solución informática integral basada en la nube que incluye módulos de:
          </p>
          <ul className="list-disc pl-6 space-y-1 text-stone-300 text-xs sm:text-sm">
            <li>Punto de Venta (*POS táctil*) y facturación electrónica integrada con operadores autorizados SUNAT.</li>
            <li>Comandero digital de mesas y pedidos para camareros y personal de salón.</li>
            <li>Pantalla digital de cocina KDS (*Kitchen Display System*) en tiempo real.</li>
            <li>Control de turnos de caja, cierres ciegos, arqueos y libro de ingresos.</li>
            <li>Catálogo interactivo web para clientes y canal de pedidos por WhatsApp.</li>
            <li>Panel de control administrativo multi-sucursal y gestión de membresías.</li>
          </ul>
          <p className="text-xs text-stone-400 italic">
            Komi es un proveedor estrictamente tecnológico. En ningún caso Komi elabora alimentos, contrata personal de cocina o salón, ni asume responsabilidad por la calidad sanitaria de los productos comercializados por los restaurantes suscritos.
          </p>
        </section>

        {/* 3. Cuentas y Credenciales */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">3</span>
            Registro, Custodia de Credenciales y Roles
          </h2>
          <p>
            El Cliente es el único y exclusivo responsable de la custodia, confidencialidad y uso de sus credenciales de acceso (usuario, correo electrónico y contraseña). Cualquier operación efectuada mediante credenciales válidas del restaurante será atribuida jurídicamente al titular de la cuenta.
          </p>
          <p>
            Komi cuenta con roles diferenciados (*SuperAdmin, Dueño, Administrador, Cajero, Mesero y Cocinero*). Es deber del Administrador revocar de inmediato el acceso a aquellos empleados o colaboradores que hayan dejado de pertenecer a la empresa.
          </p>
        </section>

        {/* 4. Planes y Membresías */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">4</span>
            Membresías, Facturación y Política de No Reembolso
          </h2>
          <p>
            El servicio se brinda bajo esquemas de suscripción periódica (mensual o anual) según el catálogo de planes vigente (Gratuito, Emprendedor, Pro Restobar, Enterprise Cadena).
          </p>
          <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800 space-y-2 text-xs sm:text-sm">
            <p className="font-bold text-white">Condiciones de Facturación:</p>
            <p>
              • <strong>No Reembolso:</strong> Dado que el software se habilita de forma inmediata con consumo de infraestructura en la nube, las tarifas devengadas no son reembolsables una vez activado el ciclo de servicio.
            </p>
            <p>
              • <strong>Comprobantes de Pago:</strong> Los pagos por transferencia o billeteras (Yape/Plin) están sujetos a revisión y aprobación administrativa mediante cotejo de voucher y número de operación bancaria.
            </p>
            <p>
              • <strong>Suspensión por Mora:</strong> Si una suscripción vence sin renovación tras un período de gracia de 5 días hábiles, Komi podrá suspender temporalmente el acceso al panel administrativo sin perjuicio de salvaguardar los datos históricos.
            </p>
          </div>
        </section>

        {/* 5. Limitación de Responsabilidad (Anti-Demandas) */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">5</span>
            Exclusión Estricta de Lucro Cesante y Limitación de Responsabilidad
          </h2>
          <p className="font-semibold text-white">
            CLÁUSULA DE SALVAGUARDA PATRIMONIAL Y EXONERACIÓN:
          </p>
          <p>
            En la máxima medida permitida por la legislación aplicable, <strong>KOMI NO SERÁ RESPONSABLE</strong> ante El Cliente, comensales, comisionistas o terceros por ningún daño indirecto, lucro cesante, pérdida de ingresos comerciales, pérdida de ventas, daño a la reputación, interrupción del negocio o pérdidas económicas derivadas de:
          </p>
          <ul className="list-disc pl-6 space-y-1 text-stone-300 text-xs sm:text-sm">
            <li>Interrupciones o cortes del servicio de internet contratado por el restaurante con su operador local.</li>
            <li>Cortes intempestivos de energía eléctrica en el local físico o fallas en el hardware (tablets, impresoras térmicas, routers).</li>
            <li>Mantenimientos programados o actualizaciones de emergencia en los servidores de la nube.</li>
            <li>Ataques cibernéticos masivos o eventos de fuerza mayor que escapen al control razonable de la tecnología.</li>
            <li>Inexactitud en los datos declarados por el cliente ante la administración tributaria (SUNAT).</li>
          </ul>
          <div className="p-3 bg-stone-900 border border-stone-800 rounded-xl text-xs text-stone-400">
            <strong>Límite Máximo Indemnizatorio:</strong> En cualquier circunstancia que diera lugar a responsabilidad comprobada y judicialmente declarada, el importe máximo total de indemnización a cargo de Komi frente al cliente estará estrictamente limitado al importe efectivamente pagado por el cliente por concepto de suscripción SaaS durante el último mes facturado.
          </div>
        </section>

        {/* 6. Pasarelas de Pago y Billeteras */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">6</span>
            Pasarelas de Pago, Yape, Plin y No Intermediación Financiera
          </h2>
          <p>
            Komi no es un banco, una entidad financiera ni una billetera electrónica regulada. La visualización de códigos QR (Yape / Plin) o enlaces de pago dentro de la carta digital es un servicio puramente informativo para facilitar la relación entre el comensal y el restaurante.
          </p>
          <p>
            El restaurante es el único custodio y receptor de los fondos transferidos por sus comensales. Cualquier discrepancia por montos, devoluciones de platos o consumos no reconocidos deberá ser ventilada directamente entre el consumidor final y el establecimiento gastronómico.
          </p>
        </section>

        {/* 7. Propiedad Intelectual */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">7</span>
            Propiedad Intelectual y Licencia Limitada
          </h2>
          <p>
            Todo el código fuente, diseño gráfico, experiencia de usuario (UX/UI), bases de datos, marcas, logos y algoritmos de Komi son de propiedad exclusiva de sus creadores y están protegidos por las leyes de propiedad intelectual y derechos de autor vigentes en el Perú y tratados internacionales.
          </p>
          <p>
            Se otorga al cliente una licencia de uso temporal, revocable, no exclusiva y no transferible, condicionada al cumplimiento de los presentes términos.
          </p>
        </section>

        {/* 8. Prohibiciones */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">8</span>
            Prohibiciones Expresas y Ciberdelincuencia
          </h2>
          <p>Queda terminantemente prohibido:</p>
          <ul className="list-disc pl-6 space-y-1 text-stone-300 text-xs sm:text-sm">
            <li>Intentar descompilar, realizar ingeniería inversa o extraer el código fuente del sistema.</li>
            <li>Ejecutar análisis de vulnerabilidades, escaneos de puertos (*port scanning*) o pruebas de penetración no autorizadas por escrito.</li>
            <li>Introducir scripts maliciosos, troyanos, ataques de inyección SQL o saturación de tráfico (*DDoS*).</li>
            <li>Suplantar la identidad de Super Administradores o alterar tokens criptográficos.</li>
          </ul>
          <p className="text-xs text-rose-400">
            Cualquier conducta descrita dará lugar al bloqueo inmediato de la cuenta sin derecho a reembolso y al inicio de las acciones penales correspondientes al amparo de la Ley N° 30096 (Ley de Delitos Informáticos del Perú).
          </p>
        </section>

        {/* 9. Ley Aplicable y Jurisdicción */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-stone-800 text-amber-400 text-sm flex items-center justify-center font-mono font-bold">9</span>
            Ley Aplicable, Domicilio y Jurisdicción Competente
          </h2>
          <p>
            El presente contrato se interpretará y regirá en su totalidad de conformidad con las leyes vigentes de la <strong>República del Perú</strong>.
          </p>
          <p>
            Para la resolución de cualquier litigio, discrepancia o reclamación derivada de la validez, ejecución o interpretación del presente contrato, las partes acuerdan someterse expresamente a la jurisdicción de los jueces y tribunales competentes del Distrito Judicial de Lima o Ica, Perú, renunciando expresamente a cualquier otro fuero que pudiera corresponderles por razón de sus domicilios presentes o futuros.
          </p>
        </section>
      </main>

      {/* Footer Legal */}
      <footer className="border-t border-stone-800/80 py-8 px-4 text-center text-xs text-stone-400 bg-stone-950">
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-6 text-stone-300 font-medium">
            <Link href="/terminos-y-condiciones" className="text-amber-400 underline">Términos y Condiciones</Link>
            <Link href="/politicas-de-privacidad" className="hover:text-amber-400 transition-colors">Políticas de Privacidad</Link>
            <Link href="/politicas-de-cookies" className="hover:text-amber-400 transition-colors">Política de Cookies</Link>
            <Link href="/login" className="hover:text-amber-400 transition-colors">Acceso a Clientes</Link>
          </div>
          <p>© {new Date().getFullYear()} KOMI. Todos los derechos reservados. Plataforma tecnológica registrada y protegida.</p>
        </div>
      </footer>
    </div>
  );
}
