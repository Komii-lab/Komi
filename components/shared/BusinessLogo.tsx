"use client";

import Image from "next/image";
import { useBusinessBranding } from "@/lib/hooks/useBusinessBranding";

/**
 * Logo del negocio (el que puso el dueño en Configuración → Apariencia).
 * Si el negocio aún no tiene logo, muestra el de Komi como respaldo.
 * Se usa en los sidebars de admin/dueño, cocina, mesero y cajero.
 */
export function BusinessLogoImage() {
  const { logoUrl, businessName } = useBusinessBranding();
  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt={businessName || "Negocio"}
        fill
        className="object-cover object-center"
        unoptimized
      />
    );
  }
  return (
    <Image
      src="/logokomi.png"
      alt="Komi"
      fill
      className="object-cover scale-[1.2] object-center"
      unoptimized
    />
  );
}

/**
 * Nombre del negocio para mostrar junto al logo en el sidebar.
 * No renderiza nada si no hay nombre configurado.
 */
export function BusinessName({ className }: { className?: string }) {
  const { businessName } = useBusinessBranding();
  if (!businessName) return null;
  return (
    <span className={className ?? "text-xs text-white font-bold truncate"}>
      {businessName}
    </span>
  );
}

/**
 * Avatar de la tarjeta de usuario (abajo del menú lateral y encabezados):
 * muestra el logo del negocio en vez de la inicial del nombre.
 * Si no hay logo, conserva la inicial como respaldo.
 */
export function BusinessAvatar({
  name,
  email,
  fallbackLetter,
  className,
}: {
  name?: string | null;
  email?: string | null;
  fallbackLetter?: string;
  className?: string;
}) {
  const { logoUrl, businessName } = useBusinessBranding();
  if (logoUrl) {
    return (
      <div
        className={`relative w-8 h-8 rounded-full overflow-hidden bg-white shrink-0 ${
          className ?? "border border-amber-500/30 shadow-md"
        }`}
        title={businessName || name || undefined}
      >
        <Image
          src={logoUrl}
          alt={businessName || "Negocio"}
          fill
          className="object-cover object-center"
          unoptimized
        />
      </div>
    );
  }
  return (
    <div
      className={
        className ??
        "w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 font-bold text-xs"
      }
    >
      {name?.charAt(0) || email?.charAt(0) || fallbackLetter || "A"}
    </div>
  );
}
