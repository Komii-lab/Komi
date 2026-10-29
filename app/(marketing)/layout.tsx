import GoogleTagManager from '@/components/analytics/GoogleTagManager';

/**
 * Layout de Rutas de Marketing (Públicas).
 *
 * Inyecta exclusivamente el contenedor oficial de Google Tag Manager (GTM).
 * Las rutas privadas y operativas (/admin, /cashier, /chef, /waiter, /owner)
 * se encuentran fuera de este Route Group para proteger la privacidad operativa
 * de los clientes y evitar fuga de datos sensibles hacia plataformas de terceros.
 */
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <GoogleTagManager />
      {children}
    </>
  );
}
