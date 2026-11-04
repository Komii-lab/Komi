// lib/tenant.ts
import { RestaurantTenant } from '@/types';

export const DEFAULT_TENANT: RestaurantTenant = {
  id: '383d5fba-ff21-49f7-9736-0c86a383bdab',
  name: '¡Qué Bravazo! Restobar & Grill',
  slug: 'quebravazo',
  phone: '51946826535',
  email: 'contacto@quebravazo.pe',
  address: 'Urb. Los Jardines de San Andrés Mz C-A Lt 05, Pisco, Ica',
  logo_url: '/logo_que_bravazo.png',
  primary_color: '#ea580c',
  plan: 'pro',
  status: 'active',
  settings: {
    allow_delivery: true,
    allow_dine_in: true,
    currency: 'PEN',
    currency_symbol: 'S/',
    tax_rate: 0.18,
    tables_count: 12,
  },
};

export const DEMO_TENANTS: RestaurantTenant[] = [
  DEFAULT_TENANT,
  {
    id: '00000000-0000-4000-a000-000000000002',
    name: 'El Bajonero Sánguches & Burgers',
    slug: 'el-bajonero',
    phone: '983495868',
    email: 'carlos@elbajonero.pe',
    address: 'Av. Gran Chimú 742, Zárate, Lima',
    logo_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=300&auto=format&fit=crop&q=80',
    primary_color: '#f59e0b',
    plan: 'starter',
    status: 'active',
    settings: {
      allow_delivery: true,
      allow_dine_in: true,
      currency: 'PEN',
      currency_symbol: 'S/',
      tax_rate: 0.18,
      tables_count: 8,
    },
  },
  {
    id: '00000000-0000-4000-a000-000000000003',
    name: 'El Arrecife Marino Cevichería & Restobar',
    slug: 'el-arrecife',
    phone: '981234567',
    email: 'walter@elarrecife.pe',
    address: 'Av. El Sol 410, Chorrillos, Lima',
    logo_url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=300&auto=format&fit=crop&q=80',
    primary_color: '#0284c7',
    plan: 'pro',
    status: 'active',
    settings: {
      allow_delivery: true,
      allow_dine_in: true,
      currency: 'PEN',
      currency_symbol: 'S/',
      tax_rate: 0.18,
      tables_count: 14,
    },
  },
  {
    id: '00000000-0000-4000-a000-000000000004',
    name: 'El Rincón de la Gallina & Broaster',
    slug: 'el-rincon-criollo',
    phone: '987654321',
    email: 'donlucho@elrinconcriollo.pe',
    address: 'Av. Próceres de la Independencia 1820, SJL, Lima',
    logo_url: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=300&auto=format&fit=crop&q=80',
    primary_color: '#dc2626',
    plan: 'pro',
    status: 'active',
    settings: {
      allow_delivery: true,
      allow_dine_in: true,
      currency: 'PEN',
      currency_symbol: 'S/',
      tax_rate: 0.18,
      tables_count: 16,
    },
  },
];

export function getTenantBySlug(slug?: string): RestaurantTenant {
  if (!slug || slug === 'quebravazo') return DEFAULT_TENANT;
  const clean = slug.toLowerCase().trim();
  const match = DEMO_TENANTS.find(t => t.slug === clean);
  if (match) return match;

  return {
    id: `tenant_${clean}`,
    name: clean.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    slug: clean,
    phone: '',
    email: '',
    address: '',
    logo_url: '',
    primary_color: '#f59e0b',
    plan: 'starter',
    status: 'active',
    settings: {
      allow_delivery: true,
      allow_dine_in: true,
      currency: 'PEN',
      currency_symbol: 'S/',
      tax_rate: 0.18,
      tables_count: 10,
    },
  };
}
