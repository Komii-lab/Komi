import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Store, UtensilsCrossed, MapPin, Phone, ShieldCheck, ArrowRight } from "lucide-react";
import { superAdminService } from "@/lib/services/superadmin.service";

export const metadata = {
  title: "Restaurantes y Tiendas Online | Komi",
  description: "Explora los restaurantes y cartas digitales activas que operan con la tienda online y delivery 0% comisiones de Komi.",
};

// Revalidar cada 30 segundos para reflejar altas y bajas de tiendas
export const revalidate = 30;

// Metadatos visuales complementarios por slug de restaurante
const RESTAURANT_VISUALS: Record<string, { category: string; description: string; banner: string; badge: string }> = {
  "quebravazo": {
    category: "Restobar, Carnes y Tragos",
    description: "Platos a la brasa, carnes a la parrilla, piqueos marinos y cocteleria de autor con pedidos directos sin comisiones.",
    banner: "/Fondo restaurante.png",
    badge: "Tienda Oficial",
  },
  "el-rincon-criollo": {
    category: "Criollo, Caldos y Broaster",
    description: "Caldos de gallina reconfortantes, pollo broaster crujiente, chaufa al wok y carapulcra tradicional.",
    banner: "https://images.unsplash.com/photo-1547496502-affa22d38842?w=1200&auto=format&fit=crop&q=80",
    badge: "Tradicion Criolla",
  },
  "el-arrecife": {
    category: "Pescados, Mariscos y Ceviches",
    description: "Ceviches clasicos, arroz con mariscos, jaleas mixtas crocantes y leche de tigre preparados al instante.",
    banner: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=1200&auto=format&fit=crop&q=80",
    badge: "Cevicheria",
  },
  "el-bajonero": {
    category: "Hamburguesas y Sanguches Criollos",
    description: "Sanguches de chicharron, hamburguesas artesanales dobles y triples, salchipapas bravazas y cremas de la casa.",
    banner: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=1200&auto=format&fit=crop&q=80",
    badge: "Fast Food",
  },
  "district-51": {
    category: "Restobar & Burger Lounge",
    description: "Hamburguesas premium, alitas crispy, tablas de piqueos y cocteles para compartir en grupo o pedir a domicilio.",
    banner: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=1200&auto=format&fit=crop&q=80",
    badge: "Lounge & Bar",
  },
  "prueba": {
    category: "Cocina & Delivery Express",
    description: "Menu del dia, platos a la carta y pedidos rapidos con delivery local y atencion personalizada por WhatsApp.",
    banner: "/menú.webp",
    badge: "Carta Digital",
  },
};

export default async function RestaurantesPage() {
  // Consultar todas las cuentas reales desde el servicio unificado
  const allAccounts = await superAdminService.getAccounts();

  // Filtrar exclusivamente aquellas cuentas con estado activo y tienda online habilitada
  const activeStoreAccounts = allAccounts.filter(
    (acc) => acc.status === "active" && Boolean(acc.has_online_store)
  );

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-neutral-950/90 backdrop-blur-md border-b border-neutral-800 px-4 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <div className="relative w-8 h-8 rounded-full overflow-hidden bg-white border border-orange-500/30 shrink-0">
                <Image
                  src="/logokomi.png"
                  alt="Komi"
                  fill
                  className="object-cover scale-[1.2] object-center"
                  unoptimized
                />
              </div>
              <span className="font-bold text-lg tracking-tight">KOMI.COM</span>
            </Link>
            <span className="text-neutral-600">·</span>
            <span className="text-neutral-400 text-xs sm:text-sm font-medium">Tiendas de Restaurantes</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-neutral-400 hover:text-white text-xs sm:text-sm font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver a Inicio</span>
            </Link>
            <Link
              href="/register"
              className="hidden sm:inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-600 to-amber-600 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl transition-all shadow-md hover:brightness-110"
            >
              <UtensilsCrossed className="w-4 h-4" />
              <span>Crear mi Tienda Gratis</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero de Directorio */}
      <section className="relative py-14 sm:py-20 border-b border-neutral-900 overflow-hidden">
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-orange-600/10 blur-[140px] rounded-full -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-orange-400 bg-orange-950/40 border border-orange-500/20 rounded-full">
            <Store className="w-3.5 h-3.5" />
            DIRECTORIO DE TIENDAS ACTIVAS ({activeStoreAccounts.length})
          </span>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight">
            Restaurantes con Tienda Online y Delivery Propio
          </h1>

          <p className="text-neutral-300 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            Descubre los negocios gastronomicos que tienen su tienda online activa para pedidos directos a WhatsApp, pagos digitales y delivery sin comisiones.
          </p>
        </div>
      </section>

      {/* Grid de Restaurantes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {activeStoreAccounts.length === 0 ? (
          <div className="text-center py-16 bg-neutral-900/40 border border-neutral-800 rounded-2xl p-8 max-w-xl mx-auto">
            <Store className="w-12 h-12 text-neutral-600 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-white mb-2">No hay tiendas activas en este momento</h3>
            <p className="text-neutral-400 text-sm">
              Las tiendas online activadas desde el panel de administracion apareceran listadas aqui de forma automatica.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {activeStoreAccounts.map((account) => {
              const visuals = RESTAURANT_VISUALS[account.slug] || {
                category: account.planName || "Restaurante",
                description: `Carta digital y pedidos directos de ${account.name}. Atencion rapida con pagos Yape/Plin y delivery propio.`,
                banner: account.banner_url || "/Fondo restaurante.png",
                badge: account.planName || "Tienda Activa",
              };

              const bannerSrc = account.banner_url || visuals.banner || "/Fondo restaurante.png";
              const categoryText = visuals.category;
              const descriptionText = visuals.description;
              const badgeText = account.slug === "quebravazo" ? "Tienda Oficial" : visuals.badge;

              return (
                <div
                  key={account.id || account.slug}
                  className="bg-neutral-900/60 border border-neutral-800 hover:border-orange-500/40 rounded-2xl overflow-hidden transition-all duration-200 flex flex-col group shadow-xl hover:shadow-orange-500/5"
                >
                  {/* Imagen / Banner superior */}
                  <div className="relative h-44 sm:h-52 w-full overflow-hidden bg-neutral-950">
                    <Image
                      src={bannerSrc}
                      alt={account.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300 opacity-80"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent" />

                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-neutral-950/80 backdrop-blur-md text-orange-400 border border-neutral-800">
                        {badgeText}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                      <span className="text-xs text-neutral-300 font-medium flex items-center gap-1.5 truncate max-w-[60%]">
                        <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span className="truncate">{account.address || "Local Principal"}</span>
                      </span>
                      {account.phone && (
                        <span className="text-xs text-neutral-400 font-mono flex items-center gap-1.5 shrink-0">
                          <Phone className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>{account.phone}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Contenido */}
                  <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between space-y-4">
                    <div>
                      <div className="text-xs font-semibold text-orange-400 uppercase tracking-wider mb-1">
                        {categoryText}
                      </div>
                      <h2 className="text-xl font-bold text-white group-hover:text-orange-300 transition-colors">
                        {account.name}
                      </h2>
                      <p className="text-xs sm:text-sm text-neutral-400 mt-2 leading-relaxed">
                        {descriptionText}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>0% Comisiones</span>
                      </div>

                      <Link
                        href={`/t/${account.slug}`}
                        className="inline-flex items-center gap-2 bg-gradient-to-r from-orange-600 to-amber-600 hover:brightness-110 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all shadow-md group/btn"
                      >
                        <span>Ver Carta y Pedir</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Banner inferior para registrar su propio restaurante */}
        <div className="mt-14 bg-gradient-to-r from-neutral-900 to-neutral-900/60 border border-neutral-800 rounded-2xl p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h3 className="text-xl sm:text-2xl font-bold text-white">
              ¿Tienes un restaurante y quieres tu propia carta digital?
            </h3>
            <p className="text-neutral-400 text-xs sm:text-sm max-w-xl">
              Crea tu menú online hoy mismo, comparte tu enlace por redes sociales y recibe pedidos en tu WhatsApp con ticket para cocina.
            </p>
          </div>

          <a
            href="https://wa.me/51983495868?text=Hola,%20deseo%20pedir%20una%20demo%20por%20WhatsApp%20de%20Komi%20para%20mi%20restaurante"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-orange-600 to-amber-600 hover:brightness-110 text-white font-semibold text-sm px-6 py-3.5 rounded-xl transition-all shadow-lg shadow-orange-600/20 whitespace-nowrap shrink-0"
          >
            <Image src="/Wspicono.png" alt="WhatsApp" width={18} height={18} className="w-4 h-4 object-contain shrink-0" />
            <span>Pedir demo por WhatsApp</span>
          </a>
        </div>
      </section>
    </div>
  );
}
