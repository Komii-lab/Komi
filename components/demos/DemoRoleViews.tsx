"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Minus,
  Search,
  Receipt,
  QrCode,
  CookingPot,
  ChefHat,
  Smartphone,
  Store,
  ArrowRight,
  Check,
  CreditCard,
  Banknote,
  UtensilsCrossed,
  Printer,
  ChevronRight,
  Flame,
  BadgePercent
} from "lucide-react";

export type BusinessType = "sangucheria" | "cevicheria" | "criollo" | "restobar";

export const BUSINESS_DATA: Record<BusinessType, {
  name: string;
  tagline: string;
  planName: string;
  planBadge: string;
  ownerName: string;
  cashierName: string;
  chefName: string;
  waiterName: string;
  metrics: {
    hoy: { sales: string; orders: number; ticket: string; tables: string; growth: string };
    semana: { sales: string; orders: number; ticket: string; tables: string; growth: string };
    mes: { sales: string; orders: number; ticket: string; tables: string; growth: string };
  };
  recentOrders: Array<{ id: string; table: string; waiter: string; items: string; total: string; status: string; time: string }>;
  topDishes: Array<{ name: string; sales: number; revenue: string; tag: string }>;
  menuItems: Array<{ id: string; name: string; price: number; category: string; icon: string; desc?: string; taper?: number }>;
  categories: Array<{ id: string; label: string }>;
  tables: Array<{ num: number; status: "libre" | "ocupada" | "cuenta" | "activa"; total: string; people: number }>;
  kdsTickets: Array<{ id: string; table: string; time: string; status: "nuevo" | "preparando" | "listo"; items: Array<{ name: string; notes?: string; qty: number }> }>;
}> = {
  // 1. SANGUCHERÍA & HAMBURGUESERÍA (Plan Starter S/79)
  sangucheria: {
    name: "El Bajonero Sánguches & Burgers",
    tagline: "Sánguches Criollos, Burgers & Mostrador Rápido",
    planName: "Plan Starter (S/ 79 / mes)",
    planBadge: "Starter / Emprendedor",
    ownerName: "Mateo Quispe",
    cashierName: "Luciana Vega",
    chefName: "Bryan Rojas (Planchero)",
    waiterName: "Diego Campos",
    metrics: {
      hoy: { sales: "S/ 1,840.00", orders: 62, ticket: "S/ 29.60", tables: "7/10 Ocupadas", growth: "+15.2%" },
      semana: { sales: "S/ 12,880.00", orders: 435, ticket: "S/ 29.60", tables: "80% Mostrador", growth: "+9.8%" },
      mes: { sales: "S/ 52,100.00", orders: 1760, ticket: "S/ 29.60", tables: "85% Rotación", growth: "+18.0%" },
    },
    recentOrders: [
      { id: "#ORD-301", table: "Mesa 2", waiter: "Diego Campos", items: "1x La Bajonera Doble, 1x Chicha 1L", total: "S/ 36.00", status: "Cobrado", time: "Hace 2 min" },
      { id: "#ORD-300", table: "Mostrador", waiter: "Luciana Vega", items: "2x Pan con Chicharrón, 2x Cafés", total: "S/ 38.00", status: "En Cocina", time: "Hace 6 min" },
      { id: "#ORD-299", table: "Mesa 5", waiter: "Diego Campos", items: "1x Club Sánguche, 1x Tequeños", total: "S/ 36.00", status: "Cobrado", time: "Hace 14 min" },
      { id: "#ORD-298", table: "Delivery", waiter: "WhatsApp", items: "1x Hamburguesa Royal, 1x Papas", total: "S/ 26.50", status: "En Reparto", time: "Hace 20 min" },
    ],
    topDishes: [
      { name: "La Bajonera Doble Burger", sales: 184, revenue: "S/ 4,416", tag: "Estrella" },
      { name: "Pan con Chicharrón Criollo", sales: 162, revenue: "S/ 2,592", tag: "Top Mañanas" },
      { name: "Club Sánguche Especial", sales: 98, revenue: "S/ 2,156", tag: "Popular" },
      { name: "Jarra Chicha Morada (1L)", sales: 210, revenue: "S/ 2,520", tag: "Bebida Top" },
    ],
    menuItems: [
      { id: "s1", name: "La Bajonera Doble Burger", price: 24, category: "burgers", icon: "🍔", desc: "Doble carne 150g, queso cheddar, tocino crocante y papas al hilo.", taper: 1 },
      { id: "s2", name: "Pan con Chicharrón Criollo", price: 16, category: "sanguches", icon: "🥪", desc: "Panceta dorada, camote frito y abundante sarza criolla casera.", taper: 1 },
      { id: "s3", name: "Hamburguesa Royal Clásica", price: 18.5, category: "burgers", icon: "🍔", desc: "Carne artesanal, queso edam, huevo frito montado y ensalada.", taper: 1 },
      { id: "s4", name: "Sánguche de Pavo a la Leña", price: 15, category: "sanguches", icon: "🥪", desc: "Pechuga de pavo horneada, lechuga y salsa tártara casera.", taper: 1 },
      { id: "s5", name: "Club Sánguche Especial", price: 22, category: "sanguches", icon: "🥪", desc: "3 pisos de pollo deshilachado, jamón inglés, queso, huevo y papas.", taper: 1 },
      { id: "s6", name: "Tequeños con Guacamole (8u)", price: 14, category: "piqueos", icon: "🥟", desc: "Rellenos de queso andino fundido con crema de palta fresca.", taper: 1 },
      { id: "s7", name: "Porción Papas Nativas Tumbay", price: 8, category: "piqueos", icon: "🍟", desc: "Papas amarillas crocantes con crema huancaína.", taper: 0.5 },
      { id: "s8", name: "Jarra Chicha Morada (1L)", price: 12, category: "bebidas", icon: "🥤", desc: "Hervida con piña, membrillo, manzana, canela y clavo.", taper: 0 },
      { id: "s9", name: "Inca Kola 500ml", price: 4.5, category: "bebidas", icon: "🥤", desc: "Botella no retornable helada.", taper: 0 },
    ],
    categories: [
      { id: "todos", label: "Todo" },
      { id: "burgers", label: "Hamburguesas" },
      { id: "sanguches", label: "Sánguches" },
      { id: "piqueos", label: "Piqueos" },
      { id: "bebidas", label: "Bebidas" },
    ],
    tables: [
      { num: 1, status: "ocupada", total: "S/ 48.00", people: 2 },
      { num: 2, status: "activa", total: "S/ 36.00", people: 2 },
      { num: 3, status: "cuenta", total: "S/ 52.50", people: 3 },
      { num: 4, status: "libre", total: "S/ 0.00", people: 0 },
      { num: 5, status: "ocupada", total: "S/ 36.00", people: 1 },
      { num: 6, status: "libre", total: "S/ 0.00", people: 0 },
    ],
    kdsTickets: [
      { id: "#B-101", table: "Mesa 2", time: "Hace 2 min", status: "nuevo", items: [{ name: "La Bajonera Doble", notes: "Sin cebolla, cremas aparte", qty: 1 }, { name: "Chicha Morada 1L", qty: 1 }] },
      { id: "#B-100", table: "Mostrador", time: "Hace 5 min", status: "preparando", items: [{ name: "Pan con Chicharrón", notes: "Camote bien frito", qty: 2 }] },
      { id: "#B-099", table: "Delivery", time: "Hace 9 min", status: "listo", items: [{ name: "Club Sánguche", qty: 1 }, { name: "Papas Nativas", qty: 1 }] },
    ],
  },

  // 2. CEVICHERÍA & RESTOBAR MARINO (Plan Pro S/149)
  cevicheria: {
    name: "El Arrecife Marino Cevichería",
    tagline: "Pescados & Mariscos, Barra Fría y Salón Restobar",
    planName: "Plan Pro (S/ 149 / mes)",
    planBadge: "Pro / Restaurante",
    ownerName: "Walter Mendoza",
    cashierName: "Andrea Soto",
    chefName: "Chef Roberto Paz (Cocina)",
    waiterName: "Juan Pérez / Rosa Díaz",
    metrics: {
      hoy: { sales: "S/ 4,680.00", orders: 74, ticket: "S/ 63.20", tables: "18/24 Activas", growth: "+21.4%" },
      semana: { sales: "S/ 32,450.00", orders: 512, ticket: "S/ 63.30", tables: "95% Salón", growth: "+16.3%" },
      mes: { sales: "S/ 138,200.00", orders: 2180, ticket: "S/ 63.40", tables: "90% Ocupación", growth: "+26.0%" },
    },
    recentOrders: [
      { id: "#ORD-512", table: "Mesa 12", waiter: "Rosa Díaz", items: "1x Ceviche Mixto, 1x Jalea Especial, 1x Maracuyá", total: "S/ 97.00", status: "Cobrado", time: "Hace 3 min" },
      { id: "#ORD-511", table: "Mesa 7", waiter: "Juan Pérez", items: "2x Arroz con Mariscos, 2x Chilcanos", total: "S/ 100.00", status: "En Cocina", time: "Hace 8 min" },
      { id: "#ORD-510", table: "Mesa 4", waiter: "Rosa Díaz", items: "1x Ceviche Clásico, 1x Parihuela", total: "S/ 64.00", status: "Cobrado", time: "Hace 15 min" },
      { id: "#ORD-509", table: "Delivery", waiter: "Web Online", items: "1x Chaufa de Mariscos, 1x Causa Cangrejo", total: "S/ 56.00", status: "En Reparto", time: "Hace 22 min" },
    ],
    topDishes: [
      { name: "Ceviche Mixto con Chicharrón", sales: 168, revenue: "S/ 5,712", tag: "Estrella" },
      { name: "Jalea Mixta Marina Especial", sales: 112, revenue: "S/ 5,376", tag: "Familiar" },
      { name: "Arroz con Mariscos a la Chalaca", sales: 135, revenue: "S/ 4,320", tag: "Top Caliente" },
      { name: "Chilcano Clásico de Pisco", sales: 194, revenue: "S/ 3,492", tag: "Barra Top" },
    ],
    menuItems: [
      { id: "c1", name: "Ceviche Mixto con Chicharrón", price: 34, category: "ceviches", icon: "🐟", desc: "Pesca del día, calamar crocante, camote glaseado y canchita.", taper: 1 },
      { id: "c2", name: "Ceviche Clásico Pesca del Día", price: 28, category: "ceviches", icon: "🐟", desc: "Filete fresco marinado en limón norteño, cebolla roja y ají limo.", taper: 1 },
      { id: "c3", name: "Arroz con Mariscos a la Chalaca", price: 32, category: "calientes", icon: "🍤", desc: "Flambeado al vino blanco con mixtura marina y queso parmesano.", taper: 1 },
      { id: "c4", name: "Jalea Mixta Marina Especial", price: 48, category: "calientes", icon: "🦑", desc: "Trozos crocantes de pescado, calamar y langostinos con sarza.", taper: 1.5 },
      { id: "c5", name: "Chaufa de Mariscos con Wok", price: 30, category: "calientes", icon: "🍚", desc: "Arroz salteado al fuego vivo con mariscos selectos y sillao.", taper: 1 },
      { id: "c6", name: "Causa con Pulpa de Cangrejo", price: 26, category: "ceviches", icon: "🥔", desc: "Papa amarilla batida con ají amarillo y corona de cangrejo fresco.", taper: 1 },
      { id: "c7", name: "Chilcano Clásico de Pisco", price: 18, category: "cocteles", icon: "🍸", desc: "Pisco Quebranta puro, ginger ale, zumo de limón y gotas de amargo.", taper: 0 },
      { id: "c8", name: "Pisco Sour Catedral", price: 24, category: "cocteles", icon: "🍸", desc: "Receta clásica 3-1-1 con pisco aromático y clara batida.", taper: 0 },
      { id: "c9", name: "Jarra Maracuyá Frozen (1L)", price: 15, category: "bebidas", icon: "🥤", desc: "Pulpa natural frapeada bien helada.", taper: 0 },
    ],
    categories: [
      { id: "todos", label: "Todo" },
      { id: "ceviches", label: "Ceviches & Fríos" },
      { id: "calientes", label: "Platos Calientes" },
      { id: "cocteles", label: "Coctelería" },
      { id: "bebidas", label: "Bebidas" },
    ],
    tables: [
      { num: 1, status: "libre", total: "S/ 0.00", people: 0 },
      { num: 4, status: "cuenta", total: "S/ 64.00", people: 2 },
      { num: 7, status: "ocupada", total: "S/ 100.00", people: 4 },
      { num: 12, status: "activa", total: "S/ 97.00", people: 4 },
      { num: 15, status: "ocupada", total: "S/ 142.00", people: 5 },
      { num: 18, status: "libre", total: "S/ 0.00", people: 0 },
    ],
    kdsTickets: [
      { id: "#M-204", table: "Mesa 12", time: "Hace 1 min", status: "nuevo", items: [{ name: "Ceviche Mixto", notes: "Barra Fría: picante medio", qty: 1 }, { name: "Jalea Mixta Familiar", notes: "Cocina: tártara doble", qty: 1 }] },
      { id: "#M-203", table: "Mesa 7", time: "Hace 6 min", status: "preparando", items: [{ name: "Arroz con Mariscos", qty: 2 }] },
      { id: "#M-202", table: "Mesa 4", time: "Hace 11 min", status: "listo", items: [{ name: "Ceviche Clásico", qty: 1 }, { name: "Parihuela de Pescado", qty: 1 }] },
    ],
  },

  // 3. CALDOS, CRIOLLO & BROASTER (Plan Pro S/149)
  criollo: {
    name: "El Rincón de la Gallina & Broaster",
    tagline: "Caldos Tradicionales, Wok Criollo & Pollo Broaster",
    planName: "Plan Pro (S/ 149 / mes)",
    planBadge: "Pro / Restaurante",
    ownerName: "Carmen Flores",
    cashierName: "Víctor Ramos (Cajero Noche)",
    chefName: "Marco Tello (Cocina & Wok)",
    waiterName: "Kevin Paredes",
    metrics: {
      hoy: { sales: "S/ 3,180.00", orders: 115, ticket: "S/ 27.60", tables: "14/18 Activas", growth: "+19.1%" },
      semana: { sales: "S/ 22,400.00", orders: 810, ticket: "S/ 27.60", tables: "90% Nocturno", growth: "+14.0%" },
      mes: { sales: "S/ 94,800.00", orders: 3430, ticket: "S/ 27.60", tables: "Alta Rotación", growth: "+22.5%" },
    },
    recentOrders: [
      { id: "#ORD-810", table: "Mesa 4", waiter: "Kevin Paredes", items: "1x Caldo Gallina Pecho, 1x Mostrito", total: "S/ 35.50", status: "Cobrado", time: "Hace 4 min" },
      { id: "#ORD-809", table: "Mostrador", waiter: "Víctor Ramos", items: "2x Mostritos Broaster, 1x Inca Gordita", total: "S/ 42.00", status: "En Cocina", time: "Hace 7 min" },
      { id: "#ORD-808", table: "Mesa 9", waiter: "Kevin Paredes", items: "1x Tallarín Saltado, 1x Chaufa Especial", total: "S/ 38.00", status: "Cobrado", time: "Hace 16 min" },
      { id: "#ORD-807", table: "Delivery", waiter: "Motorizado 1", items: "1x Chanfainita Combinada, 1x Caldo Doble", total: "S/ 35.00", status: "En Reparto", time: "Hace 24 min" },
    ],
    topDishes: [
      { name: "Mostrito Broaster con Chaufa", sales: 245, revenue: "S/ 4,532", tag: "Nº 1 Nocturno" },
      { name: "Caldo de Gallina Especial Pecho", sales: 218, revenue: "S/ 3,706", tag: "Tradición" },
      { name: "Tallarín Saltado Criollo de Carne", sales: 130, revenue: "S/ 2,600", tag: "Wok Top" },
      { name: "Inca Kola Gordita 625ml", sales: 290, revenue: "S/ 1,450", tag: "Bebida Top" },
    ],
    menuItems: [
      { id: "g1", name: "Caldo de Gallina Especial", price: 17, category: "caldos", icon: "🍲", desc: "Presa pierna o pecho, huevo duro, fideos largos y papa amarilla.", taper: 1 },
      { id: "g2", name: "Mostrito Broaster con Chaufa", price: 18.5, category: "broaster", icon: "🍗", desc: "1/4 pollo broaster crocante + porción generosa de arroz chaufa + papas.", taper: 1 },
      { id: "g3", name: "1/4 Pollo Broaster Clásico", price: 15, category: "broaster", icon: "🍗", desc: "Pollo broaster crocante con papas fritas y ensalada fresca con cremas.", taper: 1 },
      { id: "g4", name: "Tallarín Saltado Criollo Carne", price: 20, category: "criollos", icon: "🍝", desc: "Trozos de carne salteados con cebolla, tomate, ají y fideos gruesos.", taper: 1 },
      { id: "g5", name: "Arroz Chaufa Pollo y Carne", price: 18, category: "criollos", icon: "🍚", desc: "Al wok con pollo, carne, huevo revuelto y cebolla china con aroma ahumado.", taper: 1 },
      { id: "g6", name: "Chanfainita con Tallarines y Huancaína", price: 16, category: "criollos", icon: "🍛", desc: "El clásico combinado limeño de chanfainita, tallarín rojo y papa huancaína.", taper: 1 },
      { id: "g7", name: "Caldo de Gallina Huevo Doble", price: 19, category: "caldos", icon: "🍲", desc: "Caldo concentrado con doble huevo sancochado y canchita extra.", taper: 1 },
      { id: "g8", name: "Salchipapa Especial Frankfurt", price: 13, category: "broaster", icon: "🍟", desc: "Papas fritas crocantes, hot dog frankfurt y huevo montado.", taper: 0.5 },
      { id: "g9", name: "Inca Kola Gordita 625ml", price: 5, category: "bebidas", icon: "🥤", desc: "La clásica gordita de vidrio/retornable bien fría.", taper: 0 },
      { id: "g10", name: "Té o Anís Caliente con Limón", price: 3.5, category: "bebidas", icon: "☕", desc: "Infusión digestiva natural.", taper: 0 },
    ],
    categories: [
      { id: "todos", label: "Todo" },
      { id: "caldos", label: "Caldos & Sopas" },
      { id: "broaster", label: "Broaster" },
      { id: "criollos", label: "Al Wok & Criollos" },
      { id: "bebidas", label: "Bebidas" },
    ],
    tables: [
      { num: 1, status: "libre", total: "S/ 0.00", people: 0 },
      { num: 3, status: "ocupada", total: "S/ 35.50", people: 2 },
      { num: 4, status: "activa", total: "S/ 35.50", people: 2 },
      { num: 8, status: "cuenta", total: "S/ 54.00", people: 3 },
      { num: 9, status: "ocupada", total: "S/ 38.00", people: 2 },
      { num: 14, status: "libre", total: "S/ 0.00", people: 0 },
    ],
    kdsTickets: [
      { id: "#G-701", table: "Mesa 4", time: "Hace 2 min", status: "nuevo", items: [{ name: "Caldo de Gallina", notes: "Pecho, cebollita china extra", qty: 1 }, { name: "Mostrito Broaster", notes: "Papas bien crocantes", qty: 1 }] },
      { id: "#G-700", table: "Mostrador (Llevar)", time: "Hace 4 min", status: "preparando", items: [{ name: "Mostrito Broaster", qty: 2 }] },
      { id: "#G-699", table: "Mesa 9", time: "Hace 8 min", status: "listo", items: [{ name: "Tallarín Saltado", qty: 1 }, { name: "Arroz Chaufa", qty: 1 }] },
    ],
  },

  // 4. RESTOBAR & COCTELERÍA (Plan Pro S/149)
  restobar: {
    name: "¡Qué Bravazo! Restobar & Grill",
    tagline: "Restobar, Piques & Coctelería en Vivo",
    planName: "Plan Pro (S/ 149 / mes)",
    planBadge: "Pro / Restaurante",
    ownerName: "Marlon Pecho",
    cashierName: "Cajero 1",
    chefName: "Chef Roberto (Cocina)",
    waiterName: "Carlos R.",
    metrics: {
      hoy: { sales: "S/ 3,420.50", orders: 58, ticket: "S/ 58.90", tables: "8/12 Activas", growth: "+18.4%" },
      semana: { sales: "S/ 24,850.00", orders: 412, ticket: "S/ 60.30", tables: "92% Ocupación", growth: "+12.1%" },
      mes: { sales: "S/ 102,400.00", orders: 1740, ticket: "S/ 58.85", tables: "88% Ocupación", growth: "+24.5%" },
    },
    recentOrders: [
      { id: "#ORD-108", table: "Mesa 4", waiter: "Carlos R.", items: "2x Alitas BBQ, 1x Pisco Sour", total: "S/ 74.00", status: "Cobrado", time: "Hace 5 min" },
      { id: "#ORD-107", table: "Mesa 2", waiter: "Lucía M.", items: "1x Hamburguesa Bravaza, 2x Cervezas", total: "S/ 52.00", status: "En Cocina", time: "Hace 12 min" },
      { id: "#ORD-106", table: "Delivery", waiter: "Web Online", items: "1x Tequeños con Guacamole, 1x Alitas", total: "S/ 48.00", status: "En Reparto", time: "Hace 18 min" },
      { id: "#ORD-105", table: "Mesa 7", waiter: "Carlos R.", items: "3x Cervezas Cusqueña", total: "S/ 36.00", status: "Cobrado", time: "Hace 25 min" },
    ],
    topDishes: [
      { name: "Alitas BBQ Artesanales x12", sales: 154, revenue: "S/ 4,928", tag: "Piqueo Top" },
      { name: "Pisco Sour Catedral Quebranta", sales: 138, revenue: "S/ 3,312", tag: "Coctel Rey" },
      { name: "Hamburguesa La Bravaza", sales: 110, revenue: "S/ 2,860", tag: "Favorito" },
      { name: "Chilcano Maracuyá Frozen", sales: 165, revenue: "S/ 2,970", tag: "Refrescante" },
    ],
    menuItems: [
      { id: "r1", name: "Alitas BBQ Artesanales x12", price: 32, category: "piques", icon: "🍗", desc: "Alitas bañadas en salsa BBQ de la casa y papas fritas.", taper: 1 },
      { id: "r2", name: "Pisco Sour Catedral", price: 24, category: "tragos", icon: "🍸", desc: "Con pisco puro de Pisco, jarabe y clara espumosa.", taper: 0 },
      { id: "r3", name: "Hamburguesa La Bravaza", price: 26, category: "platos", icon: "🍔", desc: "Doble carne, tocino, queso edam y aros de cebolla crocantes.", taper: 1 },
      { id: "r4", name: "Tequeños con Guacamole x10", price: 22, category: "piques", icon: "🥟", desc: "Rellenos de queso fresco derretido con abundante palta.", taper: 1 },
      { id: "r5", name: "Chilcano Maracuyá", price: 18, category: "tragos", icon: "🍹", desc: "Pisco macerado, extracto de maracuyá y ginger ale.", taper: 0 },
      { id: "r6", name: "Cerveza Cusqueña 310ml", price: 10, category: "bebidas", icon: "🍺", desc: "Trigo o Dorada helada.", taper: 0 },
    ],
    categories: [
      { id: "todos", label: "Todo" },
      { id: "piques", label: "Piques & Entradas" },
      { id: "platos", label: "Fondos" },
      { id: "tragos", label: "Coctelería" },
      { id: "bebidas", label: "Cervezas" },
    ],
    tables: [
      { num: 1, status: "libre", total: "S/ 0.00", people: 0 },
      { num: 2, status: "ocupada", total: "S/ 52.00", people: 2 },
      { num: 4, status: "activa", total: "S/ 74.00", people: 3 },
      { num: 5, status: "libre", total: "S/ 0.00", people: 0 },
      { num: 7, status: "cuenta", total: "S/ 36.00", people: 2 },
      { num: 10, status: "ocupada", total: "S/ 88.00", people: 4 },
    ],
    kdsTickets: [
      { id: "#Q-108", table: "Mesa 4", time: "Hace 3 min", status: "nuevo", items: [{ name: "Alitas BBQ x12", notes: "Salsa picante aparte", qty: 2 }] },
      { id: "#Q-107", table: "Mesa 2", time: "Hace 7 min", status: "preparando", items: [{ name: "Hamburguesa Bravaza", notes: "Término medio", qty: 1 }] },
      { id: "#Q-105", table: "Mesa 7", time: "Hace 12 min", status: "listo", items: [{ name: "Cervezas Cusqueña", qty: 3 }] },
    ],
  },
};

// =========================================================================
// 1. DUEÑO / ADMINISTRADOR DEMO VIEW
// =========================================================================
export function AdminDemoView({
  isCompact = false,
  businessType = "sangucheria",
}: {
  isCompact?: boolean;
  businessType?: BusinessType;
}) {
  const [period, setPeriod] = useState<"hoy" | "semana" | "mes">("hoy");
  const data = BUSINESS_DATA[businessType] || BUSINESS_DATA.sangucheria;
  const current = data.metrics[period];

  return (
    <div className="bg-stone-950 text-stone-100 min-h-full p-3 sm:p-5 flex flex-col gap-4 font-sans select-none">
      {/* Header Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold text-sm">
            👑
          </div>
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-white leading-tight">
              Dashboard Gerencial
            </h3>
            <p className="text-[11px] text-stone-400">
              {data.name} • {data.planName}
            </p>
          </div>
        </div>

        {/* Selector de periodo */}
        <div className="flex items-center gap-1 bg-stone-900 border border-stone-800 p-1 rounded-xl text-xs">
          {(["hoy", "semana", "mes"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1 rounded-lg font-bold capitalize transition-all cursor-pointer ${
                period === p
                  ? "bg-amber-500 text-black shadow-md"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Grid de Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/60 border border-stone-800/80">
          <div className="flex items-center justify-between text-stone-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ventas Totales</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">{current.sales}</div>
          <span className="text-[10px] text-emerald-400 font-bold mt-1 inline-flex items-center gap-0.5">
            <TrendingUp className="w-3 h-3" /> {current.growth} vs período ant.
          </span>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/60 border border-stone-800/80">
          <div className="flex items-center justify-between text-stone-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Comandas</span>
            <ShoppingCart className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">{current.orders}</div>
          <span className="text-[10px] text-stone-400 mt-1 block">Pedidos finalizados</span>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/60 border border-stone-800/80">
          <div className="flex items-center justify-between text-stone-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ticket Promedio</span>
            <Receipt className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">{current.ticket}</div>
          <span className="text-[10px] text-stone-400 mt-1 block">Gasto por mesa/orden</span>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-stone-900/60 border border-stone-800/80">
          <div className="flex items-center justify-between text-stone-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ocupación</span>
            <Users className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">{current.tables}</div>
          <span className="text-[10px] text-stone-400 mt-1 block">Salón activo</span>
        </div>
      </div>

      {/* Secciones inferiores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1">
        {/* Últimas Ventas */}
        <div className="bg-stone-900/40 border border-stone-800/80 rounded-2xl p-3 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between border-b border-stone-800/60 pb-2">
            <h4 className="font-bold text-xs sm:text-sm text-stone-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              Últimas Comandas en Vivo
            </h4>
            <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              Tiempo Real
            </span>
          </div>

          <div className="space-y-2">
            {data.recentOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex items-center justify-between p-2 rounded-xl bg-stone-900/80 border border-stone-800/60 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{ord.id}</span>
                    <span className="text-[10px] text-stone-400">• {ord.table}</span>
                    <span className="text-[10px] text-amber-400">({ord.waiter})</span>
                  </div>
                  <p className="text-[10px] text-stone-400 truncate max-w-[200px] sm:max-w-xs mt-0.5">
                    {ord.items}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-black text-white block">{ord.total}</span>
                  <span className="text-[9px] text-emerald-400 font-bold">{ord.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Platos Estrella */}
        <div className="bg-stone-900/40 border border-stone-800/80 rounded-2xl p-3 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between border-b border-stone-800/60 pb-2">
            <h4 className="font-bold text-xs sm:text-sm text-stone-200 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              Platos más Vendidos
            </h4>
            <span className="text-[10px] text-stone-400 font-medium">Top demanda</span>
          </div>

          <div className="space-y-2">
            {data.topDishes.map((dish, i) => (
              <div
                key={dish.name}
                className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900/80 border border-stone-800/60 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-stone-800 text-stone-300 font-bold text-[10px] flex items-center justify-center">
                    {i + 1}
                  </span>
                  <div>
                    <h5 className="font-bold text-white">{dish.name}</h5>
                    <span className="text-[10px] text-stone-400">{dish.sales} servidos</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-bold text-amber-400 block">{dish.revenue}</span>
                  <span className="text-[9px] text-emerald-400 font-bold">{dish.tag}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 2. MESERO / COMANDERO DEMO VIEW
// =========================================================================
export function WaiterDemoView({
  isCompact = false,
  businessType = "sangucheria",
}: {
  isCompact?: boolean;
  businessType?: BusinessType;
} = {}) {
  const data = BUSINESS_DATA[businessType] || BUSINESS_DATA.sangucheria;
  const [selectedTable, setSelectedTable] = useState<number>(data.tables[1]?.num || 2);
  const [cart, setCart] = useState<{ id: string; name: string; price: number; qty: number }[]>([
    { id: data.menuItems[0].id, name: data.menuItems[0].name, price: data.menuItems[0].price, qty: 1 },
    { id: data.menuItems[1].id, name: data.menuItems[1].name, price: data.menuItems[1].price, qty: 1 },
  ]);
  const [activeCategory, setActiveCategory] = useState<string>("todos");
  const [sentOrder, setSentOrder] = useState(false);

  const filteredItems =
    activeCategory === "todos"
      ? data.menuItems
      : data.menuItems.filter((i) => i.category === activeCategory);

  const addItem = (item: (typeof data.menuItems)[0]) => {
    setCart((prev) => {
      const exists = prev.find((p) => p.id === item.id);
      if (exists) {
        return prev.map((p) => (p.id === item.id ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
    setSentOrder(false);
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((p) => (p.id === id ? { ...p, qty: p.qty + delta } : p))
        .filter((p) => p.qty > 0)
    );
  };

  const total = cart.reduce((acc, curr) => acc + curr.price * curr.qty, 0);

  return (
    <div className="bg-stone-950 text-stone-100 min-h-full p-3 sm:p-5 flex flex-col gap-4 font-sans select-none">
      {/* Header Mesero */}
      <div className="flex items-center justify-between border-b border-stone-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30 flex items-center justify-center font-bold text-sm">
            📱
          </div>
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-white leading-tight">
              Comandero de Mesas
            </h3>
            <p className="text-[11px] text-stone-400">Atendiendo: {data.waiterName} • {data.name}</p>
          </div>
        </div>

        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
          Mesa {selectedTable} Seleccionada
        </span>
      </div>

      {/* Selector de Mesas Rápido */}
      <div className="space-y-1.5">
        <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
          Mesas del Salón ({data.tables.length}):
        </span>
        <div className="grid grid-cols-6 gap-2">
          {data.tables.map((t) => (
            <button
              key={t.num}
              onClick={() => setSelectedTable(t.num)}
              className={`p-2 rounded-xl text-center border transition-all cursor-pointer ${
                selectedTable === t.num
                  ? "bg-amber-500 text-black border-amber-400 font-extrabold shadow-md scale-105"
                  : t.status === "libre"
                  ? "bg-stone-900/60 text-stone-400 border-stone-800 hover:border-stone-700"
                  : t.status === "cuenta"
                  ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                  : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
              }`}
            >
              <div className="text-xs font-bold">M-{t.num}</div>
              <div className="text-[9px] opacity-80 mt-0.5">{t.status}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Área de Comanda: Carta y Carrito */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 flex-1">
        {/* Catálogo de Platos */}
        <div className="md:col-span-7 bg-stone-900/40 border border-stone-800 rounded-2xl p-3 flex flex-col gap-3">
          {/* Tabs de Categorías */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {data.categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveCategory(c.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold capitalize whitespace-nowrap cursor-pointer transition-all ${
                  activeCategory === c.id
                    ? "bg-amber-500 text-black font-extrabold"
                    : "bg-stone-800 text-stone-400 hover:text-white"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Grid de Platos */}
          <div className="grid grid-cols-2 gap-2 overflow-y-auto max-h-64 sm:max-h-80 pr-1">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => addItem(item)}
                className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 hover:border-amber-500/60 transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="text-xl mb-1">{item.icon}</div>
                  <h5 className="font-bold text-xs text-white line-clamp-1">{item.name}</h5>
                </div>
                <div className="flex items-center justify-between mt-2 pt-1 border-t border-stone-800">
                  <span className="font-black text-amber-400 text-xs">S/ {item.price.toFixed(2)}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 font-bold">+</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Resumen de Comanda Mesa Actual */}
        <div className="md:col-span-5 bg-stone-900/60 border border-stone-800 rounded-2xl p-3 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h4 className="font-bold text-xs text-white">Comanda Mesa {selectedTable}</h4>
              <span className="text-[10px] text-stone-400">{cart.length} platos</span>
            </div>

            <div className="space-y-1.5 mt-2 max-h-48 overflow-y-auto pr-1">
              {cart.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-1.5 rounded-lg bg-stone-950/80 text-xs">
                  <div className="min-w-0 pr-2">
                    <span className="font-bold text-white block truncate">{p.name}</span>
                    <span className="text-[10px] text-amber-400">S/ {(p.price * p.qty).toFixed(2)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => updateQty(p.id, -1)}
                      className="w-5 h-5 rounded bg-stone-800 text-stone-300 hover:bg-stone-700 flex items-center justify-center cursor-pointer font-bold"
                    >
                      -
                    </button>
                    <span className="text-xs font-bold text-white w-4 text-center">{p.qty}</span>
                    <button
                      onClick={() => updateQty(p.id, 1)}
                      className="w-5 h-5 rounded bg-stone-800 text-stone-300 hover:bg-stone-700 flex items-center justify-center cursor-pointer font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-stone-800 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-stone-400 font-semibold">Total a Cobrar:</span>
              <span className="text-base font-black text-amber-400">S/ {total.toFixed(2)}</span>
            </div>

            {sentOrder ? (
              <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-bold text-center border border-emerald-500/30 flex items-center justify-center gap-1.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ¡Comanda enviada a Cocina KDS!
              </div>
            ) : (
              <button
                disabled={cart.length === 0}
                onClick={() => setSentOrder(true)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs shadow-lg transition-all cursor-pointer disabled:opacity-50"
              >
                ⚡ Enviar Comanda a Cocina
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 3. CAJERO / PUNTO DE VENTA (POS) DEMO VIEW
// =========================================================================
export function CashierDemoView({
  isCompact = false,
  businessType = "sangucheria",
}: {
  isCompact?: boolean;
  businessType?: BusinessType;
} = {}) {
  const data = BUSINESS_DATA[businessType] || BUSINESS_DATA.sangucheria;
  const [method, setMethod] = useState<"yape" | "plin" | "efectivo" | "tarjeta">("yape");
  const [amountPaid, setAmountPaid] = useState<number>(100);
  const [paidSuccess, setPaidSuccess] = useState(false);

  const orderToPay = {
    id: "#ORD-109",
    table: "Mesa 3",
    waiter: data.waiterName,
    items: data.menuItems.slice(0, 3).map((it) => ({ name: it.name, price: it.price, qty: 1 })),
    total: data.menuItems.slice(0, 3).reduce((acc, it) => acc + it.price, 0),
  };

  const change = Math.max(0, amountPaid - orderToPay.total);

  return (
    <div className="bg-stone-950 text-stone-100 min-h-full p-3 sm:p-5 flex flex-col gap-4 font-sans select-none">
      <div className="flex items-center justify-between border-b border-stone-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-sm">
            💳
          </div>
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-white leading-tight">
              Punto de Venta & Caja
            </h3>
            <p className="text-[11px] text-stone-400">Cajero: {data.cashierName} • {data.name}</p>
          </div>
        </div>

        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
          Caja Abierta (Turno Activo)
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 flex-1">
        {/* Detalle de Cuenta a Cobrar */}
        <div className="md:col-span-6 bg-stone-900/40 border border-stone-800 rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-stone-800 pb-2 mb-3">
              <span className="font-black text-white text-xs sm:text-sm">Cobro {orderToPay.table}</span>
              <span className="text-[10px] text-stone-400">Atendido por: {orderToPay.waiter}</span>
            </div>

            <div className="space-y-2">
              {orderToPay.items.map((it, idx) => (
                <div key={idx} className="flex justify-between items-center text-xs">
                  <span className="text-stone-300">1x {it.name}</span>
                  <span className="font-bold text-white">S/ {it.price.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-stone-800 space-y-1.5">
            <div className="flex justify-between items-center text-xs text-stone-400">
              <span>Subtotal:</span>
              <span>S/ {(orderToPay.total / 1.18).toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-xs text-stone-400">
              <span>I.G.V. (18%):</span>
              <span>S/ {(orderToPay.total - orderToPay.total / 1.18).toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-base font-black text-amber-400 pt-1 border-t border-stone-800">
              <span>Total a Pagar:</span>
              <span>S/ {orderToPay.total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Métodos de Pago */}
        <div className="md:col-span-6 bg-stone-900/60 border border-stone-800 rounded-2xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
              Seleccionar Método de Pago:
            </span>

            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "yape", label: "Yape QR", icon: "🟣" },
                { id: "plin", label: "Plin QR", icon: "🔵" },
                { id: "efectivo", label: "Efectivo", icon: "💵" },
                { id: "tarjeta", label: "Tarjeta / POS", icon: "💳" },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMethod(m.id as any)}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                    method === m.id
                      ? "bg-amber-500 text-black border-amber-400 shadow-md font-extrabold"
                      : "bg-stone-950 text-stone-300 border-stone-800 hover:border-stone-700"
                  }`}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            {/* Simulación del método */}
            {method === "yape" && (
              <div className="p-3 rounded-xl bg-purple-950/20 border border-purple-500/30 flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl bg-purple-900/60 border border-purple-400/40 flex items-center justify-center shrink-0">
                  <QrCode className="w-8 h-8 text-purple-300" />
                </div>
                <div className="text-xs">
                  <h6 className="font-bold text-white">QR Yape Oficial</h6>
                  <p className="text-[11px] text-purple-300">{data.name}</p>
                  <span className="text-[10px] text-stone-400 block mt-0.5">Celular: 983495868</span>
                </div>
              </div>
            )}

            {method === "efectivo" && (
              <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-stone-400">Monto recibido:</span>
                  <div className="flex gap-1.5">
                    {[50, 100, 200].map((val) => (
                      <button
                        key={val}
                        onClick={() => setAmountPaid(val)}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                          amountPaid === val ? "bg-amber-500 text-black" : "bg-stone-800 text-stone-300"
                        }`}
                      >
                        S/ {val}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between font-bold text-emerald-400 pt-1 border-t border-stone-800">
                  <span>Vuelto a entregar:</span>
                  <span className="text-sm font-black">S/ {change.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>

          <div>
            {paidSuccess ? (
              <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-center text-xs font-bold space-y-1 animate-in fade-in">
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>¡Venta Procesada con Éxito!</span>
                </div>
                <p className="text-[10px] text-stone-300">Ticket emitido • Mesa 3 liberada</p>
              </div>
            ) : (
              <button
                onClick={() => setPaidSuccess(true)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-xl shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Cobrar S/ {orderToPay.total.toFixed(2)} & Imprimir Boleta</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 4. COCINERO / COCINA KDS DEMO VIEW
// =========================================================================
export function ChefDemoView({
  isCompact = false,
  businessType = "sangucheria",
}: {
  isCompact?: boolean;
  businessType?: BusinessType;
} = {}) {
  const data = BUSINESS_DATA[businessType] || BUSINESS_DATA.sangucheria;
  const [tickets, setTickets] = useState(data.kdsTickets);

  const updateStatus = (id: string, status: "nuevo" | "preparando" | "listo") => {
    setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
  };

  return (
    <div className="bg-stone-950 text-stone-100 min-h-full p-3 sm:p-5 flex flex-col gap-4 font-sans select-none">
      <div className="flex items-center justify-between border-b border-stone-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold text-sm">
            👨‍🍳
          </div>
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-white leading-tight">
              Pantalla de Cocina (KDS)
            </h3>
            <p className="text-[11px] text-stone-400">{data.chefName} • {data.name}</p>
          </div>
        </div>

        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/20">
          KDS Activo
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 flex-1">
        {/* Columna 1: Nuevos Pedidos */}
        <div className="bg-stone-900/50 border border-stone-800 rounded-2xl p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2">
            <span className="font-bold text-xs text-rose-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
              Nuevos ({tickets.filter((t) => t.status === "nuevo").length})
            </span>
          </div>

          <div className="space-y-2">
            {tickets
              .filter((t) => t.status === "nuevo")
              .map((t) => (
                <div key={t.id} className="p-3 rounded-xl bg-stone-900 border border-rose-500/40 space-y-2 shadow-md">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-black text-white">{t.id} • {t.table}</span>
                    <span className="text-[10px] text-rose-400 font-bold bg-rose-500/15 px-2 py-0.5 rounded">
                      {t.time}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {t.items.map((it, idx) => (
                      <div key={idx} className="bg-stone-950/80 p-2 rounded-lg border border-stone-800">
                        <span className="font-bold text-white">{it.qty}x {it.name}</span>
                        {it.notes && (
                          <p className="text-[10px] text-amber-300 font-medium">⚠️ {it.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => updateStatus(t.id, "preparando")}
                    className="w-full py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    ▶ Empezar a Cocinar
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* Columna 2: En Preparación */}
        <div className="bg-stone-900/50 border border-stone-800 rounded-2xl p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2">
            <span className="font-bold text-xs text-amber-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-spin" />
              En Preparación ({tickets.filter((t) => t.status === "preparando").length})
            </span>
          </div>

          <div className="space-y-2">
            {tickets
              .filter((t) => t.status === "preparando")
              .map((t) => (
                <div key={t.id} className="p-3 rounded-xl bg-stone-900 border border-amber-500/40 space-y-2 shadow-md">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-black text-white">{t.id} • {t.table}</span>
                    <span className="text-[10px] text-amber-400 font-bold bg-amber-500/15 px-2 py-0.5 rounded">
                      {t.time}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {t.items.map((it, idx) => (
                      <div key={idx} className="bg-stone-950/80 p-2 rounded-lg border border-stone-800">
                        <span className="font-bold text-white">{it.qty}x {it.name}</span>
                        {it.notes && (
                          <p className="text-[10px] text-amber-300 font-medium">⚠️ {it.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => updateStatus(t.id, "listo")}
                    className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    ✓ Marcar como Listo
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* Columna 3: Listos para Servir */}
        <div className="bg-stone-900/50 border border-stone-800 rounded-2xl p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2">
            <span className="font-bold text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Listo ({tickets.filter((t) => t.status === "listo").length})
            </span>
          </div>

          <div className="space-y-2">
            {tickets
              .filter((t) => t.status === "listo")
              .map((t) => (
                <div key={t.id} className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-2 shadow-sm">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-black text-white">{t.id} • {t.table}</span>
                    <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/15 px-2 py-0.5 rounded">
                      Notificado
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-stone-300">
                    {t.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>{it.qty}x {it.name}</span>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 5. CARTA DIGITAL QR & TIENDA ONLINE DEMO VIEW
// =========================================================================
export function StorefrontDemoView({
  isCompact = false,
  businessType = "sangucheria",
}: {
  isCompact?: boolean;
  businessType?: BusinessType;
} = {}) {
  const data = BUSINESS_DATA[businessType] || BUSINESS_DATA.sangucheria;
  const [cartItems, setCartItems] = useState<{ id: string; name: string; price: number; taper: number; qty: number }[]>([
    { id: data.menuItems[0].id, name: data.menuItems[0].name, price: data.menuItems[0].price, taper: data.menuItems[0].taper || 0, qty: 1 }
  ]);

  const addToCart = (d: (typeof data.menuItems)[0]) => {
    setCartItems((prev) => {
      const exists = prev.find((p) => p.id === d.id);
      if (exists) {
        return prev.map((p) => (p.id === d.id ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { id: d.id, name: d.name, price: d.price, taper: d.taper || 0, qty: 1 }];
    });
  };

  const subtotal = cartItems.reduce((acc, it) => acc + it.price * it.qty, 0);
  const totalTaper = cartItems.reduce((acc, it) => acc + it.taper * it.qty, 0);
  const grandTotal = subtotal + totalTaper;

  return (
    <div className="bg-stone-950 text-stone-100 min-h-full p-3 sm:p-5 flex flex-col gap-3 font-sans select-none relative">
      {/* Banner / Portada de la Tienda */}
      <div className="relative rounded-2xl overflow-hidden h-28 sm:h-32 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 p-4 flex flex-col justify-end border border-amber-500/30">
        <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[10px] text-amber-300 font-bold border border-white/10">
          Abierto • Delivery & Salón
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-full overflow-hidden bg-white shrink-0 border-2 border-white/60 shadow-lg">
            <Image src="/logokomi.png" alt="Komi" fill className="object-cover scale-[1.2]" unoptimized />
          </div>
          <div>
            <h3 className="font-black text-white text-base sm:text-lg leading-tight">
              {data.name}
            </h3>
            <p className="text-[11px] text-white/90">{data.tagline}</p>
          </div>
        </div>
      </div>

      {/* Grid de Platos del Catálogo */}
      <div className="space-y-2 flex-1 overflow-y-auto">
        <div className="flex justify-between items-center text-xs font-bold text-stone-400 uppercase tracking-wider">
          <span>Platos Recomendados de la Carta</span>
          <span>{data.menuItems.length} opciones</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {data.menuItems.slice(0, 6).map((dish) => (
            <div
              key={dish.id}
              className="p-3 rounded-xl bg-stone-900 border border-stone-800 hover:border-amber-500/50 flex justify-between items-center gap-2 transition-all"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-base">{dish.icon}</span>
                  <h5 className="font-bold text-xs text-white truncate">{dish.name}</h5>
                </div>
                <p className="text-[10px] text-stone-400 line-clamp-1 mt-0.5">{dish.desc}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-extrabold text-amber-400 text-xs">S/ {dish.price.toFixed(2)}</span>
                  {dish.taper && dish.taper > 0 ? (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-bold">
                      🥡 Táper +S/ {dish.taper.toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-[9px] text-stone-500">Exento de táper</span>
                  )}
                </div>
              </div>

              <button
                onClick={() => addToCart(dish)}
                className="w-7 h-7 rounded-lg bg-orange-600 hover:bg-orange-500 text-white flex items-center justify-center font-bold text-xs shrink-0 cursor-pointer shadow-md active:scale-90 transition-all"
                title="Agregar al pedido"
              >
                +
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Barra Flotante de Carrito */}
      {cartItems.length > 0 && (
        <div className="pt-2 border-t border-stone-800 flex items-center justify-between gap-3 text-xs bg-stone-950">
          <div>
            <span className="text-stone-400 block text-[10px]">
              {cartItems.length} ítems • Incluye S/ {totalTaper.toFixed(2)} táperes
            </span>
            <span className="font-black text-sm text-emerald-400">Total: S/ {grandTotal.toFixed(2)}</span>
          </div>

          <a
            href="https://wa.me/51983495868?text=Hola,%20deseo%20confirmar%20mi%20pedido."
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-lg flex items-center gap-1.5 transition-all"
          >
            <span>Pedir por WhatsApp</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}
