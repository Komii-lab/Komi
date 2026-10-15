"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { UtensilsCrossed, ShieldCheck, Heart, Smartphone, ChefHat, Store, BarChart3, Scale, Lock, Cookie, Download } from "lucide-react";
import DownloadAppModal from "./DownloadAppModal";

export default function SaasFooter() {
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  return (
    <footer className="bg-neutral-950 border-t border-neutral-900 text-neutral-400 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8 sm:gap-10">
          {/* Logo y Marca */}
          <div className="sm:col-span-2 md:col-span-3 lg:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-full overflow-hidden bg-white shadow-lg border border-orange-500/30 shrink-0">
                <Image
                  src="/logokomi.png"
                  alt="Komi"
                  fill
                  className="object-cover scale-[1.2] object-center"
                  unoptimized
                />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-white text-base tracking-tight leading-none">KOMI.COM</span>
                <span className="text-[11px] text-neutral-400 font-medium mt-1">Software Operativo para Restaurantes y Bares</span>
              </div>
            </Link>

            <p className="text-sm text-neutral-400 max-w-sm leading-relaxed">
              La plataforma en la nube todo-en-uno para restaurantes, bares, pollerías y dark kitchens. Optimiza tus comandas, KDS de cocina y delivery sin comisiones.
            </p>

            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Plataforma 100% en la nube con alta disponibilidad</span>
            </div>

            <button
              type="button"
              onClick={() => setShowDownloadModal(true)}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white text-sm font-black shadow-lg shadow-orange-600/25 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Descargar App
            </button>
          </div>

          {/* Demos del Sistema */}
          <div className="space-y-3">
            <p className="font-bold text-xs uppercase tracking-wider text-neutral-200">
              Demos del Sistema
            </p>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/waiter" className="hover:text-orange-400 transition-colors flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-neutral-500" />
                  Comandero Meseros
                </Link>
              </li>
              <li>
                <Link href="/chef" className="hover:text-orange-400 transition-colors flex items-center gap-1.5">
                  <ChefHat className="w-3.5 h-3.5 text-neutral-500" />
                  Pantalla Cocina KDS
                </Link>
              </li>
              <li>
                <Link href="/t/quebravazo" className="hover:text-orange-400 transition-colors flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-neutral-500" />
                  Carta Digital QR
                </Link>
              </li>
              <li>
                <Link href="/owner" className="hover:text-orange-400 transition-colors flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-neutral-500" />
                  Panel de Dueño
                </Link>
              </li>
              <li>
                <Link href="/restaurantes" className="hover:text-orange-400 transition-colors">
                  Tiendas Delivery Clientes
                </Link>
              </li>
            </ul>
          </div>

          {/* Producto y Planes */}
          <div className="space-y-3">
            <p className="font-bold text-xs uppercase tracking-wider text-neutral-200">
              Plataforma
            </p>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="#modulos" className="hover:text-white transition-colors">
                  Módulos y Funciones
                </a>
              </li>
              <li>
                <a href="#calculadora" className="hover:text-white transition-colors">
                  Calculadora de Ahorro
                </a>
              </li>
              <li>
                <a href="#precios" className="hover:text-white transition-colors">
                  Planes y Precios
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-white transition-colors">
                  Preguntas Frecuentes
                </a>
              </li>
              <li>
                <Link href="/register" className="hover:text-white transition-colors">
                  Prueba Gratis (14 días)
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal y Cumplimiento */}
          <div className="space-y-3">
            <p className="font-bold text-xs uppercase tracking-wider text-neutral-200">
              Legal y Privacidad
            </p>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/terminos-y-condiciones" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-neutral-500" />
                  Términos y Condiciones
                </Link>
              </li>
              <li>
                <Link href="/politicas-de-privacidad" className="hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-neutral-500" />
                  Políticas de Privacidad
                </Link>
              </li>
              <li>
                <Link href="/politicas-de-cookies" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
                  <Cookie className="w-3.5 h-3.5 text-neutral-500" />
                  Política de Cookies
                </Link>
              </li>
              <li>
                <Link href="/politicas-de-privacidad#arco" className="hover:text-neutral-200 transition-colors">
                  Derechos ARCO (Ley 29733)
                </Link>
              </li>
            </ul>
          </div>

          {/* Acceso y Soporte */}
          <div className="space-y-3">
            <p className="font-bold text-xs uppercase tracking-wider text-neutral-200">
              Acceso Clientes
            </p>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/login" className="hover:text-orange-400 transition-colors">
                  Iniciar Sesión
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-orange-400 transition-colors">
                  Registrar Restaurante
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-orange-400 transition-colors">
                  Panel de Administrador
                </Link>
              </li>
              <li>
                <a
                  href="https://wa.me/51983495868?text=Hola,%20necesito%20soporte%20o%20informaci%C3%B3n%20sobre%20el%20SaaS"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-emerald-400 transition-colors"
                >
                  Soporte WhatsApp
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Barra inferior */}
        <div className="border-t border-neutral-900 mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} Komi SaaS. Todos los derechos reservados.</p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5 text-neutral-400">
            <Link href="/terminos-y-condiciones" className="hover:text-amber-400 transition-colors">
              Términos de Servicio
            </Link>
            <span>·</span>
            <Link href="/politicas-de-privacidad" className="hover:text-emerald-400 transition-colors">
              Privacidad de Datos (Perú)
            </Link>
            <span>·</span>
            <Link href="/politicas-de-cookies" className="hover:text-amber-400 transition-colors">
              Cookies y Seguridad
            </Link>
          </div>
        </div>
      </div>
      <DownloadAppModal open={showDownloadModal} onClose={() => setShowDownloadModal(false)} />
    </footer>
  );
}
