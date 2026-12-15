// types/index.ts

// Los 3 modos de operación de tu app
export type AppMode = 'delivery' | 'waiter' | 'menu';

export interface Product {
  id: string;
  sku?: string;        // Código SKU del producto (ej: 'HAMB-005')
  title: string;       // Nombre del plato o producto
  price: number;
  image: string;       // URL de la imagen del producto
  category: string;
  category_id?: string;
  category_slug?: string; // Slug de la categoría local mapeada
  charges_taper?: boolean; // Si este producto cobra táper/empaque (+S/ 1.00)
  send_to_kitchen?: boolean; // Si se despacha a la cocina o comanda directa
  is_addon?: boolean; // Si este producto es un adicional / salsa / extra para completar pedidos
  available_for_delivery?: boolean; // Si este producto está disponible para delivery (false = Solo consumo en local/salón)
  description?: string;
  stock?: number | null; // null si es comida/plato de cocina sin control de inventario
  track_stock?: boolean; // true para gaseosas/bebidas con control de unidades, false para comidas
  featured?: boolean;  // Producto destacado
  isMenuDelDia?: boolean; // Si es parte del menú del día
  minPrice?: number;   // Precio mínimo permitido para descuentos
  is_active?: boolean; // Si el producto está activo en el panel admin
}

export interface CartItem extends Product {
  quantity: number;
  notes?: string;      // Ej: "Sin mayonesa" (Importante para meseros/delivery)
}

// Estructura para registrar el pedido
export interface OrderPayload {
  customer: {
    name: string;
    email?: string;
    phone: string;
    address?: string;
  };
  tableNumber?: string; // Exclusivo para modo 'waiter'
  notes?: string;       // Notas generales + info de pago
  paymentMethod?: string; // 'Efectivo', 'Yape', 'Plin', etc.
  type?: 'DELIVERY' | 'DINE_IN';
  items: {
    id: string;
    title: string;
    quantity: number;
    price: number;
    notes?: string;
  }[];
  total: number;
}

// Modelos Multi-Tenant SaaS
export type SaaSPlan = 'starter' | 'pro' | 'enterprise';

export interface RestaurantTenant {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  phone?: string;
  email?: string;
  address?: string;
  logo_url?: string;
  banner_url?: string;
  primary_color?: string;
  plan: SaaSPlan;
  status: 'active' | 'suspended' | 'trial';
  trial_ends_at?: string;
  settings?: {
    allow_delivery?: boolean;
    allow_dine_in?: boolean;
    currency?: string;
    currency_symbol?: string;
    tax_rate?: number;
    yape_number?: string;
    yape_holder?: string;
    tables_count?: number;
  };
  created_at?: string;
}

export interface TableReservation {
  time: string;
  guests: number;
  customer_name?: string;
  notes?: string;
  created_at?: string;
}

export interface RestaurantTable {
  id: string;
  number: string;
  label: string;
  capacity: number;
  zone: string;
  is_active: boolean;
  reservation?: TableReservation | null;
}

export interface TablesConfig {
  total_tables: number;
  default_capacity: number;
  tables: RestaurantTable[];
}

export interface PaymentMethodConfig {
  id: string;
  name: string;
  type: "efectivo" | "digital" | "terminal_pos" | "mixto" | "creditos";
  enabled: boolean;
  commission: number;
  commissionRule: "negocio" | "cliente";
  reportCategory: "efectivo" | "digital" | "tarjeta" | "creditos";
  provider?: string;
  terminalName?: string;
  phoneOrHolder?: string;
  qrUrl?: string;
}

export interface PaymentGlobalSettings {
  allowMixed: boolean;
  allowFastSale: boolean;
  defaultMethod: string;
  methods: PaymentMethodConfig[];
}

export const DEFAULT_PAYMENT_CONFIG: PaymentGlobalSettings = {
  allowMixed: true,
  allowFastSale: true,
  defaultMethod: "Efectivo",
  methods: [
    {
      id: "efectivo",
      name: "Efectivo",
      type: "efectivo",
      enabled: true,
      commission: 0,
      commissionRule: "negocio",
      reportCategory: "efectivo",
    },
    {
      id: "yape",
      name: "Yape",
      type: "digital",
      enabled: true,
      commission: 0,
      commissionRule: "negocio",
      reportCategory: "digital",
      phoneOrHolder: "946826535",
    },
    {
      id: "plin",
      name: "Plin",
      type: "digital",
      enabled: true,
      commission: 0,
      commissionRule: "negocio",
      reportCategory: "digital",
      phoneOrHolder: "946826535",
    },
    {
      id: "transferencia",
      name: "Transferencia",
      type: "digital",
      enabled: true,
      commission: 0,
      commissionRule: "negocio",
      reportCategory: "digital",
      phoneOrHolder: "BCP / Interbank",
    },
    {
      id: "tarjeta",
      name: "Tarjeta / CULQI",
      type: "terminal_pos",
      enabled: true,
      commission: 4,
      commissionRule: "negocio",
      reportCategory: "tarjeta",
      provider: "Culqi",
      terminalName: "CULQI",
    },
    {
      id: "mixto",
      name: "Mixto",
      type: "mixto",
      enabled: true,
      commission: 0,
      commissionRule: "negocio",
      reportCategory: "tarjeta",
    },
    {
      id: "creditos",
      name: "Créditos",
      type: "creditos",
      enabled: false,
      commission: 0,
      commissionRule: "negocio",
      reportCategory: "creditos",
    },
  ],
};
