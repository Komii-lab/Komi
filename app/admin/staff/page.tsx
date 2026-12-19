"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAuthStore } from "@/lib/stores/auth";
import {
  Users,
  UserPlus,
  CheckCircle2,
  Shield,
  UserX,
  Search,
  Download,
  DollarSign,
  MoreVertical,
  Edit2,
  Key,
  Trash2,
  ToggleLeft,
  ToggleRight,
  ChevronDown,
  ChevronUp,
  X,
  Loader2,
  Crown,
  Calculator,
  Coffee,
  Flame,
  Utensils,
  ShoppingBag,
  BarChart3,
  Building2,
  Check,
  FileSpreadsheet,
  AlertCircle,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Trophy,
  TrendingUp,
  Receipt,
  Calendar,
  Award,
} from "lucide-react";

// --- TYPES & INTERFACES ---
export interface StaffOrderRecord {
  id: string;
  waiter_id?: string | null;
  waiter_name?: string | null;
  total?: number | string | null;
  status?: string | null;
  payment_status?: string | null;
  payment_method?: string | null;
  order_type?: string | null;
  table_number?: string | null;
  customer_name?: string | null;
  created_at?: string | null;
}

export interface StaffSalesStats {
  totalSales: number;
  paidSales: number;
  pendingSales: number;
  orderCount: number;
  avgTicket: number;
  sharePercent: number;
  rank: number;
  byType: { mesa: number; llevar: number; delivery: number };
  byMethod: Record<string, number>;
  recentOrders: StaffOrderRecord[];
}

export type SalesPeriod = "today" | "7d" | "30d" | "all";
export type StaffSortBy = "sales_desc" | "orders_desc" | "name_asc";
export interface StaffMember {
  id: string;
  email: string;
  name: string;
  dni?: string | null;
  role: string;
  is_active: boolean;
  branch?: string;
  base_salary?: number;
  permissions?: string[];
  created_at: string;
}

export type StaffRole = "owner" | "admin" | "cashier" | "staff" | "chef";

export type PermissionCategory =
  | "Ventas"
  | "Cocina & KDS"
  | "Carta & Menú"
  | "Caja & Finanzas"
  | "Administración"
  | "Pestañas (acceso al menú)";

export interface PermissionItem {
  id: string;
  label: string;
  category: PermissionCategory;
}

export const PERMISSION_CATEGORIES: PermissionCategory[] = [
  "Ventas",
  "Cocina & KDS",
  "Carta & Menú",
  "Caja & Finanzas",
  "Administración",
  "Pestañas (acceso al menú)",
];

// --- PERMISSIONS DEFINITIONS (QueBravazo! / Komi) ---
export const PERMISSIONS_LIST: PermissionItem[] = [
  // 1. Ventas
  { id: "pos.orders.create", label: "Registrar ventas y comandas (Mesas)", category: "Ventas" },
  { id: "pos.orders.takeaway", label: "Crear pedidos para llevar", category: "Ventas" },
  { id: "pos.orders.checkout", label: "Cobrar y emitir comprobantes", category: "Ventas" },
  { id: "pos.orders.cancel", label: "Procesar anulaciones y devoluciones", category: "Ventas" },
  { id: "pos.price.modify", label: "Modificar precios y aplicar descuentos", category: "Ventas" },

  // 2. Cocina & KDS
  { id: "kds.view", label: "Ver pantalla KDS de comandas en vivo", category: "Cocina & KDS" },
  { id: "kds.update_status", label: "Cambiar estado de platillos (Preparando / Listo)", category: "Cocina & KDS" },
  { id: "kds.dispatch.view", label: "Ver historial de despachos completados", category: "Cocina & KDS" },
  { id: "chef.menu_dia.manage", label: "Armar menú del día y raciones", category: "Cocina & KDS" },
  { id: "chef.stock.toggle", label: "Marcar platillos como agotados / disponibles", category: "Cocina & KDS" },

  // 3. Carta & Menú
  { id: "menu.view", label: "Consultar carta y catálogo", category: "Carta & Menú" },
  { id: "menu.manage", label: "Crear y editar platillos", category: "Carta & Menú" },
  { id: "menu.categories.manage", label: "Crear y editar categorías", category: "Carta & Menú" },
  { id: "menu.schedules.manage", label: "Gestionar horarios y turnos de disponibilidad", category: "Carta & Menú" },
  { id: "menu.delete", label: "Eliminar platillos del sistema", category: "Carta & Menú" },

  // 4. Caja & Finanzas
  { id: "cash.shift.manage", label: "Apertura y cierre de caja (Arqueo de turno)", category: "Caja & Finanzas" },
  { id: "cash.expenses.register", label: "Registrar egresos y adelantos", category: "Caja & Finanzas" },
  { id: "cash.reports.view", label: "Ver informes y reportes de caja (Informe Z)", category: "Caja & Finanzas" },

  // 5. Administración
  { id: "admin.dashboard.view", label: "Acceder al dashboard de métricas globales", category: "Administración" },
  { id: "admin.staff.manage", label: "Gestionar personal y usuarios", category: "Administración" },
  { id: "admin.settings.manage", label: "Configurar datos del negocio y tienda online", category: "Administración" },
  { id: "admin.tables.manage", label: "Configurar distribución de mesas", category: "Administración" },

  // 6. Pestañas (acceso al menú lateral)
  { id: "tab.dashboard", label: "Panel / Dashboard", category: "Pestañas (acceso al menú)" },
  { id: "tab.mesas", label: "Tomar Pedido (Mesas)", category: "Pestañas (acceso al menú)" },
  { id: "tab.pos", label: "Punto de Venta (POS)", category: "Pestañas (acceso al menú)" },
  { id: "tab.pending_orders", label: "Pedidos Pendientes (Delivery & Llevar)", category: "Pestañas (acceso al menú)" },
  { id: "tab.orders", label: "Historial de Pedidos", category: "Pestañas (acceso al menú)" },
  { id: "tab.kds", label: "Cocina (KDS)", category: "Pestañas (acceso al menú)" },
  { id: "tab.despachos", label: "Historial de Despachos", category: "Pestañas (acceso al menú)" },
  { id: "tab.menu_dia", label: "Menú del Día", category: "Pestañas (acceso al menú)" },
  { id: "tab.products", label: "Productos / Carta", category: "Pestañas (acceso al menú)" },
  { id: "tab.categories", label: "Categorías", category: "Pestañas (acceso al menú)" },
  { id: "tab.caja", label: "Caja & Arqueo", category: "Pestañas (acceso al menú)" },
  { id: "tab.store", label: "Tienda Online", category: "Pestañas (acceso al menú)" },
  { id: "tab.staff", label: "Personal / Usuarios", category: "Pestañas (acceso al menú)" },
  { id: "tab.settings", label: "Configuración del Negocio", category: "Pestañas (acceso al menú)" },
];

const ALL_PERMISSION_IDS = PERMISSIONS_LIST.map((p) => p.id);

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  owner: [...ALL_PERMISSION_IDS],
  admin: [...ALL_PERMISSION_IDS],
  cashier: [
    "pos.orders.create",
    "pos.orders.takeaway",
    "pos.orders.checkout",
    "pos.orders.cancel",
    "cash.shift.manage",
    "cash.expenses.register",
    "cash.reports.view",
    "menu.view",
    "tab.pos",
    "tab.pending_orders",
    "tab.orders",
    "tab.caja",
  ],
  staff: [
    "pos.orders.create",
    "pos.orders.takeaway",
    "menu.view",
    "tab.mesas",
    "tab.pending_orders",
    "tab.orders",
    "tab.menu_dia",
  ],
  chef: [
    "kds.view",
    "kds.update_status",
    "kds.dispatch.view",
    "chef.menu_dia.manage",
    "chef.stock.toggle",
    "menu.view",
    "menu.manage",
    "tab.kds",
    "tab.despachos",
    "tab.menu_dia",
    "tab.products",
  ],
};

const ROLE_CONFIG: Record<string, { label: string; icon: any; badgeClass: string; avatarBg: string }> = {
  owner: {
    label: "Propietario",
    icon: Crown,
    badgeClass: "bg-purple-500/10 text-purple-400 border border-purple-500/20",
    avatarBg: "bg-purple-600/30 text-purple-300 border-purple-500/30"
  },
  admin: {
    label: "Administrador",
    icon: Shield,
    badgeClass: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
    avatarBg: "bg-amber-600/30 text-amber-300 border-amber-500/30"
  },
  cashier: {
    label: "Cajero",
    icon: Calculator,
    badgeClass: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    avatarBg: "bg-emerald-600/30 text-emerald-300 border-emerald-500/30"
  },
  staff: {
    label: "Mesero",
    icon: Coffee,
    badgeClass: "bg-sky-500/10 text-sky-400 border border-sky-500/20",
    avatarBg: "bg-sky-600/30 text-sky-300 border-sky-500/30"
  },
  chef: {
    label: "Cocina",
    icon: Flame,
    badgeClass: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
    avatarBg: "bg-orange-600/30 text-orange-300 border-orange-500/30"
  },
};

export interface TenantPlanInfo {
  planId: string;
  planName: string;
  planSlug: string;
  limits: {
    maxUsers: number;
    usersLimitType: 'hard' | 'soft' | 'unlimited';
  };
}

export default function AdminStaffPage() {
  const { user: currentUser } = useAuthStore();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [orders, setOrders] = useState<StaffOrderRecord[]>([]);
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriod>("30d");
  const [sortBy, setSortBy] = useState<StaffSortBy>("sales_desc");
  const [selectedSalesUser, setSelectedSalesUser] = useState<StaffMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [planInfo, setPlanInfo] = useState<TenantPlanInfo | null>(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [filterBranch, setFilterBranch] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  // Notifications
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffMember | null>(null);
  const [isPayrollModalOpen, setIsPayrollModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordTargetUser, setPasswordTargetUser] = useState<StaffMember | null>(null);

  // Actions menu state
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Form fields for User Modal (Create/Edit)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    dni: "",
    password: "",
    role: "staff" as StaffRole,
    branch: "Sucursal Principal",
    baseSalary: 1200,
    permissions: [] as string[],
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isPermissionsOpen, setIsPermissionsOpen] = useState(false);
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    "Ventas": true,
  });
  const [isSaving, setIsSaving] = useState(false);

  const toggleCategory = (cat: string) => {
    setOpenCategories((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  // Password reset modal state
  const [newPassword, setNewPassword] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Close actions menu when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-staff-menu]")) {
        setActiveMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const showToast = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const { user } = useAuthStore();
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || '';
  const tenantHeaders: Record<string, string> = {};
  if (tenantTarget) tenantHeaders['x-restaurant-id'] = tenantTarget;
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

  // Fetch staff list + orders for sales ranking
  const fetchStaff = useCallback(async () => {
    try {
      const [staffRes, ordersRes] = await Promise.all([
        fetch(`/api/admin/staff${tenantQs}`, { headers: tenantHeaders }),
        fetch(`/api/admin/orders${tenantQs}`, { headers: tenantHeaders }).catch(() => null),
      ]);
      const json = await staffRes.json();
      if (json.plan) {
        setPlanInfo(json.plan);
      }
      if (json.data) {
        setStaff(json.data);
      }
      if (ordersRes && ordersRes.ok) {
        const ordersJson = await ordersRes.json().catch(() => ({}));
        const list = Array.isArray(ordersJson?.data)
          ? ordersJson.data
          : Array.isArray(ordersJson)
            ? ordersJson
            : [];
        setOrders(list);
      }
    } catch {
      showToast("error", "Error al cargar la lista de usuarios.");
    } finally {
      setLoading(false);
    }
  }, [tenantTarget]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  // Dynamic roles present in the tenant staff list
  const roleOptions = useMemo(() => {
    const presentRoles = new Set<string>();
    staff.forEach((s) => {
      if (s.role) presentRoles.add(s.role);
    });
    return Array.from(presentRoles).sort();
  }, [staff]);

  // Unique branches for the filter dropdown (derived dynamically from actual staff or tenant)
  const defaultBranchName = user?.branch || user?.restaurantName || "Sucursal Principal";
  const branchOptions = useMemo(() => {
    const list = new Set<string>();
    staff.forEach((s) => {
      if (s.branch && s.branch.trim()) list.add(s.branch.trim());
    });
    if (list.size === 0) {
      list.add(defaultBranchName);
    }
    return Array.from(list);
  }, [staff, defaultBranchName]);

  // Per-staff sales stats for the selected period
  const { staffSalesMap, teamTotalSales, teamTotalOrders, topSeller, rankedStaff } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoffMs =
      salesPeriod === "today"
        ? startOfToday
        : salesPeriod === "7d"
          ? now.getTime() - 7 * 24 * 60 * 60 * 1000
          : salesPeriod === "30d"
            ? now.getTime() - 30 * 24 * 60 * 60 * 1000
            : 0;

    const validOrders = orders.filter((o) => {
      const st = String(o.status || "").toLowerCase();
      if (st === "cancelled" || st === "canceled") return false;
      if (cutoffMs > 0 && o.created_at) {
        const ts = new Date(o.created_at).getTime();
        if (!Number.isNaN(ts) && ts < cutoffMs) return false;
      }
      return true;
    });

    const normalizeName = (s?: string | null) =>
      String(s || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    const nameToStaffId = new Map<string, string>();
    const staffIdSet = new Set<string>();
    staff.forEach((m) => {
      staffIdSet.add(m.id);
      const norm = normalizeName(m.name);
      if (norm) nameToStaffId.set(norm, m.id);
    });

    const accum = new Map<
      string,
      {
        totalSales: number;
        paidSales: number;
        pendingSales: number;
        orderCount: number;
        byType: { mesa: number; llevar: number; delivery: number };
        byMethod: Record<string, number>;
        recentOrders: StaffOrderRecord[];
      }
    >();

    staff.forEach((m) => {
      accum.set(m.id, {
        totalSales: 0,
        paidSales: 0,
        pendingSales: 0,
        orderCount: 0,
        byType: { mesa: 0, llevar: 0, delivery: 0 },
        byMethod: {},
        recentOrders: [],
      });
    });

    let totalSalesAll = 0;
    let totalOrdersAll = 0;

    validOrders.forEach((o) => {
      const amount = Number(o.total) || 0;
      totalSalesAll += amount;
      totalOrdersAll += 1;

      let matchedId = o.waiter_id && staffIdSet.has(o.waiter_id) ? o.waiter_id : undefined;
      if (!matchedId && o.waiter_name) {
        matchedId = nameToStaffId.get(normalizeName(o.waiter_name));
      }
      if (!matchedId) return;

      const entry = accum.get(matchedId);
      if (!entry) return;

      entry.totalSales += amount;
      entry.orderCount += 1;
      if (String(o.payment_status || "").toLowerCase() === "paid") {
        entry.paidSales += amount;
        const methodKey = String(o.payment_method || "otros").toLowerCase();
        entry.byMethod[methodKey] = (entry.byMethod[methodKey] || 0) + amount;
      } else {
        entry.pendingSales += amount;
      }

      const oType = String(o.order_type || "mesa").toLowerCase();
      if (oType === "delivery") entry.byType.delivery += 1;
      else if (oType === "llevar" || oType === "takeaway") entry.byType.llevar += 1;
      else entry.byType.mesa += 1;

      entry.recentOrders.push(o);
    });

    const sortedIds = [...staff]
      .sort((a, b) => {
        const sa = accum.get(a.id)?.totalSales || 0;
        const sb = accum.get(b.id)?.totalSales || 0;
        if (sb !== sa) return sb - sa;
        const oa = accum.get(a.id)?.orderCount || 0;
        const ob = accum.get(b.id)?.orderCount || 0;
        if (ob !== oa) return ob - oa;
        return a.name.localeCompare(b.name);
      })
      .map((s) => s.id);

    const map = new Map<string, StaffSalesStats>();
    sortedIds.forEach((id, idx) => {
      const e = accum.get(id)!;
      e.recentOrders.sort(
        (x, y) => new Date(y.created_at || 0).getTime() - new Date(x.created_at || 0).getTime()
      );
      map.set(id, {
        totalSales: e.totalSales,
        paidSales: e.paidSales,
        pendingSales: e.pendingSales,
        orderCount: e.orderCount,
        avgTicket: e.orderCount > 0 ? e.totalSales / e.orderCount : 0,
        sharePercent: totalSalesAll > 0 ? (e.totalSales / totalSalesAll) * 100 : 0,
        rank: idx + 1,
        byType: e.byType,
        byMethod: e.byMethod,
        recentOrders: e.recentOrders,
      });
    });

    const ranked = sortedIds
      .map((id) => ({
        member: staff.find((s) => s.id === id)!,
        stats: map.get(id)!,
      }))
      .filter((r) => Boolean(r.member));

    const top = ranked.find((r) => r.stats.totalSales > 0) || null;

    return {
      staffSalesMap: map,
      teamTotalSales: totalSalesAll,
      teamTotalOrders: totalOrdersAll,
      topSeller: top,
      rankedStaff: ranked,
    };
  }, [staff, orders, salesPeriod]);

  // Filtered & sorted users
  const filteredStaff = useMemo(() => {
    const filtered = staff.filter((u) => {
      const matchesSearch =
        u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.dni && u.dni.includes(searchTerm));

      const matchesRole = filterRole === "all" || u.role === filterRole;
      const userBranch = u.branch?.trim() || defaultBranchName;
      const matchesBranch = filterBranch === "all" || userBranch === filterBranch;
      const matchesStatus =
        filterStatus === "all" ||
        (filterStatus === "active" && u.is_active) ||
        (filterStatus === "inactive" && !u.is_active);

      return matchesSearch && matchesRole && matchesBranch && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      const sa = staffSalesMap.get(a.id);
      const sb = staffSalesMap.get(b.id);
      if (sortBy === "sales_desc") {
        const diff = (sb?.totalSales || 0) - (sa?.totalSales || 0);
        if (diff !== 0) return diff;
        return (sb?.orderCount || 0) - (sa?.orderCount || 0);
      }
      if (sortBy === "orders_desc") {
        const diff = (sb?.orderCount || 0) - (sa?.orderCount || 0);
        if (diff !== 0) return diff;
        return (sb?.totalSales || 0) - (sa?.totalSales || 0);
      }
      return a.name.localeCompare(b.name);
    });
  }, [staff, searchTerm, filterRole, filterBranch, filterStatus, defaultBranchName, sortBy, staffSalesMap]);

  // KPIs
  const totalCount = staff.length;
  const activeCount = staff.filter((s) => s.is_active).length;
  const adminCount = staff.filter((s) => s.role === "admin" || s.role === "owner").length;
  const inactiveCount = staff.filter((s) => !s.is_active).length;

  // Plan limits calculation
  const maxUsersAllowed = planInfo?.limits?.usersLimitType === 'unlimited'
    ? Infinity
    : (planInfo?.limits?.maxUsers ?? 10);
  const isUsersLimitReached = planInfo?.limits?.usersLimitType === 'hard' && activeCount >= maxUsersAllowed;
  const maxUsersLabel = planInfo?.limits?.usersLimitType === 'unlimited'
    ? '∞'
    : (planInfo?.limits?.maxUsers ?? 10);

  // Total payroll for active staff
  const totalPayroll = useMemo(() => {
    return staff
      .filter((s) => s.is_active)
      .reduce((sum, s) => sum + (Number(s.base_salary) || 0), 0);
  }, [staff]);

  // Open modal for creating new user
  const handleOpenCreateModal = () => {
    if (isUsersLimitReached) {
      showToast("error", `Has alcanzado el límite de usuarios de tu plan (${planInfo?.planName || 'Emprendedor'}: máximo ${maxUsersAllowed} colaboradores activos). Actualiza tu plan en SuperAdmin para registrar más personal.`);
      return;
    }
    setEditingUser(null);
    const initialRole: StaffRole = "staff";
    setFormData({
      name: "",
      email: "",
      dni: "",
      password: "",
      role: initialRole,
      branch: user?.branch || user?.restaurantName || "Principal",
      baseSalary: 1200,
      permissions: [...(DEFAULT_ROLE_PERMISSIONS[initialRole] || [])],
    });
    setIsPermissionsOpen(false);
    setShowPassword(false);
    setIsUserModalOpen(true);
  };

  // Open modal for editing user
  const handleOpenEditModal = (user: StaffMember) => {
    setEditingUser(user);
    const role = (user.role as StaffRole) || "staff";
    const userPermissions = Array.isArray(user.permissions) && user.permissions.length > 0
      ? user.permissions
      : DEFAULT_ROLE_PERMISSIONS[role] || [];

    setFormData({
      name: user.name,
      email: user.email,
      dni: user.dni || "",
      password: "",
      role,
      branch: user.branch || defaultBranchName,
      baseSalary: user.base_salary !== undefined ? Number(user.base_salary) : 1200,
      permissions: [...userPermissions],
    });
    setIsPermissionsOpen(false);
    setShowPassword(false);
    setIsUserModalOpen(true);
    setActiveMenuId(null);
  };

  // Change role in form: updates permissions to default for that role if not modified
  const handleRoleChange = (newRole: StaffRole) => {
    setFormData((prev) => ({
      ...prev,
      role: newRole,
      permissions: [...(DEFAULT_ROLE_PERMISSIONS[newRole] || [])],
    }));
  };

  // Toggle permission checkbox
  const handleTogglePermission = (permId: string) => {
    setFormData((prev) => {
      const exists = prev.permissions.includes(permId);
      const nextPermissions = exists
        ? prev.permissions.filter((p) => p !== permId)
        : [...prev.permissions, permId];
      return { ...prev, permissions: nextPermissions };
    });
  };

  // Select all permissions in a category
  const handleSelectAllCategory = (cat: string) => {
    const perms = PERMISSIONS_LIST.filter((p) => p.category === cat).map((p) => p.id);
    setFormData((prev) => ({
      ...prev,
      permissions: Array.from(new Set([...prev.permissions, ...perms])),
    }));
  };

  // Deselect all permissions in a category
  const handleDeselectAllCategory = (cat: string) => {
    const permIdsToRemove = new Set(PERMISSIONS_LIST.filter((p) => p.category === cat).map((p) => p.id));
    setFormData((prev) => ({
      ...prev,
      permissions: prev.permissions.filter((p) => !permIdsToRemove.has(p)),
    }));
  };

  // Expand all categories
  const handleExpandAllCategories = () => {
    const nextState: Record<string, boolean> = {};
    PERMISSION_CATEGORIES.forEach((c) => { nextState[c] = true; });
    setOpenCategories(nextState);
  };

  // Collapse all categories
  const handleCollapseAllCategories = () => {
    setOpenCategories({});
  };

  // Reset permissions to role defaults
  const handleResetToRolePermissions = () => {
    setFormData((prev) => ({
      ...prev,
      permissions: [...(DEFAULT_ROLE_PERMISSIONS[prev.role] || [])],
    }));
  };

  // Check if permissions are customized compared to defaults
  const isCustomizedPermissions = useMemo(() => {
    const defaults = DEFAULT_ROLE_PERMISSIONS[formData.role] || [];
    if (defaults.length !== formData.permissions.length) return true;
    return !defaults.every((p) => formData.permissions.includes(p));
  }, [formData.role, formData.permissions]);

  // Submit User Create / Edit
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) {
      showToast("error", "Por favor completa el nombre y correo electrónico.");
      return;
    }

    if (!editingUser && (!formData.password || formData.password.length < 6)) {
      showToast("error", "La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setIsSaving(true);
    try {
      const FUNCTIONAL_TAB_MAP: Record<string, string[]> = {
        "tab.pos": ["pos.orders.checkout", "pos.orders.create", "pos.orders.takeaway", "pos.orders.cancel", "pos.price.modify"],
        "tab.mesas": ["pos.orders.create", "pos.orders.takeaway"],
        "tab.orders": ["pos.orders.create", "pos.orders.checkout", "pos.orders.cancel"],
        "tab.kds": ["kds.view", "kds.update_status"],
        "tab.despachos": ["kds.dispatch.view"],
        "tab.menu_dia": ["chef.menu_dia.manage"],
        "tab.products": ["menu.manage", "menu.view", "menu.delete"],
        "tab.categories": ["menu.categories.manage"],
        "tab.caja": ["cash.shift.manage", "cash.expenses.register", "cash.reports.view"],
        "tab.store": ["admin.settings.manage"],
        "tab.staff": ["admin.staff.manage"],
        "tab.settings": ["admin.settings.manage", "admin.tables.manage"],
        "tab.dashboard": ["admin.dashboard.view"],
      };

      const finalPermissions = Array.from(new Set(formData.permissions));

      if (editingUser) {
        // Edit existing
        const payload: any = {
          name: formData.name.trim(),
          dni: formData.dni.trim() || null,
          role: formData.role,
          branch: formData.branch.trim(),
          base_salary: Number(formData.baseSalary) || 0,
          permissions: finalPermissions,
        };
        if (formData.password.trim()) {
          payload.new_password = formData.password.trim();
        }

        const res = await fetch(`/api/admin/staff/${editingUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!json.ok) {
          showToast("error", json.error || "Error al actualizar usuario.");
        } else {
          showToast("success", `Usuario "${formData.name}" actualizado correctamente.`);
          setIsUserModalOpen(false);
          await fetchStaff();

          // Sincronizar en tiempo real en pestañas abiertas (mesero, cocina, cajero, etc.)
          try {
            const now = Date.now().toString();
            localStorage.setItem("komi_permissions_updated_at", now);
            window.dispatchEvent(new CustomEvent("komi_permissions_updated", { detail: { userId: editingUser.id, permissions: finalPermissions } }));
          } catch {}
        }
      } else {
        // Create new
        const payload = {
          name: formData.name.trim(),
          email: formData.email.toLowerCase().trim(),
          dni: formData.dni.trim() || null,
          password: formData.password,
          role: formData.role,
          branch: formData.branch.trim(),
          base_salary: Number(formData.baseSalary) || 0,
          permissions: finalPermissions,
        };

        const res = await fetch(`/api/admin/staff${tenantQs}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...tenantHeaders },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!json.ok) {
          showToast("error", json.error || "Error al crear usuario.");
        } else {
          showToast("success", `Usuario "${formData.name}" creado con éxito.`);
          setIsUserModalOpen(false);
          await fetchStaff();

          try {
            const now = Date.now().toString();
            localStorage.setItem("komi_permissions_updated_at", now);
            window.dispatchEvent(new CustomEvent("komi_permissions_updated", { detail: { permissions: finalPermissions } }));
          } catch {}
        }
      }
    } catch {
      showToast("error", "Error de conexión con el servidor.");
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle user active status
  const handleToggleStatus = async (user: StaffMember) => {
    const nextStatus = !user.is_active;
    try {
      const res = await fetch(`/api/admin/staff/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextStatus }),
      });
      const json = await res.json();
      if (!json.ok) {
        showToast("error", json.error || "No se pudo cambiar el estado.");
      } else {
        showToast("success", `Usuario "${user.name}" ${nextStatus ? "activado" : "desactivado"}.`);
        await fetchStaff();
      }
    } catch {
      showToast("error", "Error de red al actualizar estado.");
    } finally {
      setActiveMenuId(null);
    }
  };

  // Delete user
  const handleDeleteUser = async (user: StaffMember) => {
    if (!confirm(`¿Estás seguro de eliminar al usuario "${user.name}"? Esta acción no se puede deshacer.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/staff/${user.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!json.ok) {
        showToast("error", json.error || "Error al eliminar usuario.");
      } else {
        showToast("success", `Usuario "${user.name}" eliminado del sistema.`);
        await fetchStaff();
      }
    } catch {
      showToast("error", "Error al eliminar usuario.");
    } finally {
      setActiveMenuId(null);
    }
  };

  // Open password modal
  const handleOpenPasswordModal = (user: StaffMember) => {
    setPasswordTargetUser(user);
    setNewPassword("");
    setIsPasswordModalOpen(true);
    setActiveMenuId(null);
  };

  // Submit Password Change
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTargetUser) return;
    if (newPassword.length < 6) {
      showToast("error", "La contraseña debe tener mínimo 6 caracteres.");
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await fetch(`/api/admin/staff/${passwordTargetUser.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ new_password: newPassword }),
      });
      const json = await res.json();
      if (!json.ok) {
        showToast("error", json.error || "Error al cambiar la contraseña.");
      } else {
        showToast("success", `Contraseña de "${passwordTargetUser.name}" actualizada con éxito.`);
        setIsPasswordModalOpen(false);
      }
    } catch {
      showToast("error", "Error de conexión al actualizar contraseña.");
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Export Users to CSV
  const handleExportCSV = () => {
    if (filteredStaff.length === 0) {
      showToast("error", "No hay usuarios para exportar.");
      return;
    }

    const tenantFileSlug = (user?.storeSlug || user?.restaurantName || "restaurante").toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const headers = ["Nombre", "Email", "DNI", "Rol", "Sucursal", "Ventas (PEN)", "Pedidos", "Ticket Promedio (PEN)", "Sueldo Base", "Estado", "Fecha Registro"];
    const rows = filteredStaff.map((u) => {
      const sStats = staffSalesMap.get(u.id);
      return [
        `"${u.name.replace(/"/g, '""')}"`,
        `"${u.email}"`,
        `"${u.dni || ""}"`,
        `"${ROLE_CONFIG[u.role]?.label || u.role}"`,
        `"${u.branch || defaultBranchName}"`,
        `"${(sStats?.totalSales || 0).toFixed(2)}"`,
        `"${sStats?.orderCount || 0}"`,
        `"${(sStats?.avgTicket || 0).toFixed(2)}"`,
        `"${Number(u.base_salary || 0).toFixed(2)}"`,
        `"${u.is_active ? "Activo" : "Inactivo"}"`,
        `"${new Date(u.created_at).toLocaleDateString()}"`,
      ];
    });

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `usuarios_${tenantFileSlug}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "Archivo CSV de usuarios generado exitosamente.");
  };

  // Export Payroll to CSV
  const handleExportPayrollCSV = () => {
    const activeStaff = staff.filter((s) => s.is_active);
    if (activeStaff.length === 0) {
      showToast("error", "No hay personal activo para exportar en nómina.");
      return;
    }

    const tenantFileSlug = (user?.storeSlug || user?.restaurantName || "restaurante").toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const headers = ["Colaborador", "Email", "DNI", "Rol", "Sucursal", "Sueldo Base (PEN)"];
    const rows = activeStaff.map((u) => [
      `"${u.name.replace(/"/g, '""')}"`,
      `"${u.email}"`,
      `"${u.dni || ""}"`,
      `"${ROLE_CONFIG[u.role]?.label || u.role}"`,
      `"${u.branch || defaultBranchName}"`,
      `"${Number(u.base_salary || 0).toFixed(2)}"`,
    ]);

    // Summary row
    rows.push(["\"TOTAL PLANILLA MENSUAL\"", "\"\"", "\"\"", "\"\"", "\"\"", `"${totalPayroll.toFixed(2)}"`]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `nomina_${tenantFileSlug}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "Planilla exportada correctamente.");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 space-y-4">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-stone-400 text-sm font-medium">Cargando gestión de usuarios...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notifications */}
      {feedback && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border transition-all duration-300 animate-in fade-in slide-in-from-bottom-5 ${
            feedback.type === "success"
              ? "bg-stone-900 border-emerald-500/40 text-emerald-400"
              : "bg-stone-900 border-rose-500/40 text-rose-400"
          }`}
        >
          {feedback.type === "success" ? <Check size={18} /> : <AlertCircle size={18} />}
          <span className="text-sm font-medium">{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="ml-2 text-stone-500 hover:text-stone-300">
            <X size={14} />
          </button>
        </div>
      )}

      {/* --- TOP HEADER --- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Usuarios</h1>
          <p className="text-stone-400 text-sm mt-0.5">Gestiona los usuarios que tienen acceso al sistema.</p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Limit Badge */}
          <div className="px-3.5 py-2 bg-stone-900/90 border border-stone-800 rounded-xl text-xs font-semibold text-stone-300 flex items-center gap-2 shadow-sm">
            <span className={`w-2 h-2 rounded-full inline-block ${isUsersLimitReached ? 'bg-rose-500' : 'bg-amber-400 animate-pulse'}`} />
            <span>
              Plan: <strong className="text-amber-400 font-bold">{planInfo?.planName || 'Emprendedor'}</strong> | Límite: <strong className="text-white">{activeCount} / {maxUsersLabel}</strong>
            </span>
          </div>

          {/* Export Button */}
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-stone-700 text-stone-300 hover:text-white rounded-xl text-xs font-medium transition-all shadow-sm"
          >
            <Download size={14} />
            <span>Exportar</span>
          </button>

          {/* New User Button */}
          <button
            onClick={handleOpenCreateModal}
            disabled={isUsersLimitReached}
            title={isUsersLimitReached ? `Límite de ${maxUsersAllowed} usuarios alcanzado en tu plan` : "Crear nuevo usuario"}
            className={`flex items-center gap-2 px-4 py-2 font-semibold rounded-xl text-xs transition-all shadow-md ${
              isUsersLimitReached
                ? "bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed"
                : "bg-amber-500 hover:bg-amber-400 text-black shadow-amber-500/10 active:scale-95 cursor-pointer"
            }`}
          >
            <UserPlus size={15} />
            <span>{isUsersLimitReached ? `Límite (${activeCount}/${maxUsersLabel})` : "+ Nuevo Usuario"}</span>
          </button>

          {/* Payroll (Nómina) Button */}
          <button
            onClick={() => setIsPayrollModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-stone-700 text-stone-300 hover:text-white rounded-xl text-xs font-medium transition-all shadow-sm"
          >
            <DollarSign size={14} className="text-emerald-400" />
            <span>Nómina</span>
          </button>
        </div>
      </div>

      {/* --- 4 KPI CARDS --- */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Usuarios en Plan */}
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 flex flex-col justify-between shadow-sm hover:border-stone-700/70 transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-400">Personal Activo</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
              <Users size={16} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {activeCount} / {maxUsersLabel}
            </div>
            <div className="mt-2 w-full bg-stone-800 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-amber-500 h-full rounded-full transition-all duration-500"
                style={{
                  width: `${
                    maxUsersAllowed === Infinity
                      ? Math.min((activeCount / 10) * 100, 100)
                      : Math.min((activeCount / maxUsersAllowed) * 100, 100)
                  }%`,
                }}
              />
            </div>
            <p className="text-[11px] text-stone-500 mt-1.5">
              {adminCount} admin · {inactiveCount} inactivos
            </p>
          </div>
        </div>

        {/* Card 2: Vendedor Top */}
        <div
          onClick={() => topSeller && setSelectedSalesUser(topSeller.member)}
          className={`bg-gradient-to-br from-amber-500/10 via-stone-900 to-stone-900 border border-amber-500/30 rounded-2xl p-4 flex flex-col justify-between shadow-sm transition-all ${
            topSeller ? "cursor-pointer hover:border-amber-400/60" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-amber-300">Vendedor Top</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Trophy size={16} />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <div className="text-base sm:text-lg font-extrabold text-white tracking-tight truncate">
              {topSeller ? topSeller.member.name : "Sin ventas aún"}
            </div>
            <p className="text-xs font-bold text-amber-400 mt-0.5">
              {topSeller ? `S/ ${topSeller.stats.totalSales.toFixed(2)}` : "S/ 0.00"}
            </p>
            <p className="text-[11px] text-stone-400 mt-0.5">
              {topSeller
                ? `${topSeller.stats.orderCount} ${topSeller.stats.orderCount === 1 ? "pedido" : "pedidos"} · ${topSeller.stats.sharePercent.toFixed(0)}% del total`
                : "Registra ventas en POS o Mesas"}
            </p>
          </div>
        </div>

        {/* Card 3: Ventas del Equipo */}
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 flex flex-col justify-between shadow-sm hover:border-stone-700/70 transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-400">Ventas del Equipo</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-bold text-emerald-400 tracking-tight">
              S/ {teamTotalSales.toFixed(2)}
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              {teamTotalOrders} {teamTotalOrders === 1 ? "pedido registrado" : "pedidos registrados"}
            </p>
          </div>
        </div>

        {/* Card 4: Ticket Promedio */}
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 flex flex-col justify-between shadow-sm hover:border-stone-700/70 transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-400">Ticket Promedio</span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center shrink-0">
              <Receipt size={16} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-bold text-sky-400 tracking-tight">
              S/ {(teamTotalOrders > 0 ? teamTotalSales / teamTotalOrders : 0).toFixed(2)}
            </div>
            <p className="text-[11px] text-stone-500 mt-1">Promedio por pedido</p>
          </div>
        </div>
      </div>

      {/* --- RANKING DE VENTAS DEL PERSONAL --- */}
      <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Award size={18} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">Ranking de Ventas por Colaborador</h2>
              <p className="text-[11px] text-stone-400">
                Visualiza quién vendió más y toca cualquier colaborador para ver su detalle.
              </p>
            </div>
          </div>

          {/* Selector de Período */}
          <div className="flex items-center gap-1 p-1 bg-stone-950 border border-stone-800 rounded-xl overflow-x-auto no-scrollbar shrink-0">
            {[
              { id: "today", label: "Hoy" },
              { id: "7d", label: "7 días" },
              { id: "30d", label: "30 días" },
              { id: "all", label: "Todo" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSalesPeriod(p.id as SalesPeriod)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  salesPeriod === p.id
                    ? "bg-amber-500 text-black shadow"
                    : "text-stone-400 hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {rankedStaff.length === 0 || rankedStaff.every((r) => r.stats.totalSales === 0) ? (
          <div className="py-6 text-center rounded-xl bg-stone-950/60 border border-stone-800/70">
            <BarChart3 size={26} className="mx-auto text-stone-600 mb-1.5" />
            <p className="text-xs font-medium text-stone-400">
              No hay ventas atribuidas al personal en este período.
            </p>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Prueba seleccionando &ldquo;Todo&rdquo; o registra pedidos desde Mesas / POS.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rankedStaff
              .filter((r) => r.stats.totalSales > 0 || r.stats.orderCount > 0)
              .slice(0, 6)
              .map(({ member, stats }) => {
                const roleCfg = ROLE_CONFIG[member.role] || ROLE_CONFIG.staff;
                const medal =
                  stats.rank === 1
                    ? { label: "#1 TOP", cls: "bg-amber-500 text-black" }
                    : stats.rank === 2
                      ? { label: "#2", cls: "bg-stone-300 text-stone-950" }
                      : stats.rank === 3
                        ? { label: "#3", cls: "bg-orange-400/90 text-stone-950" }
                        : { label: `#${stats.rank}`, cls: "bg-stone-800 text-stone-300 border border-stone-700" };
                const maxSales = rankedStaff[0]?.stats.totalSales || 1;
                const barWidth = Math.max(4, Math.min(100, (stats.totalSales / maxSales) * 100));

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedSalesUser(member)}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer group ${
                      stats.rank === 1
                        ? "bg-gradient-to-br from-amber-500/12 via-stone-950/90 to-stone-950 border-amber-500/40 hover:border-amber-400"
                        : "bg-stone-950/75 border-stone-800 hover:border-stone-600"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${medal.cls}`}>
                          {medal.label}
                        </span>
                        <span className="text-sm font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                          {member.name}
                        </span>
                      </div>
                      <span className="text-xs sm:text-sm font-black text-emerald-400 shrink-0">
                        S/ {stats.totalSales.toFixed(2)}
                      </span>
                    </div>

                    <div className="mt-2.5 w-full bg-stone-800/90 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          stats.rank === 1
                            ? "bg-gradient-to-r from-amber-400 to-orange-500"
                            : "bg-emerald-500/80"
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-stone-400 mt-2">
                      <span>{roleCfg.label}</span>
                      <span>
                        {stats.orderCount} {stats.orderCount === 1 ? "pedido" : "pedidos"} · Prom. S/ {stats.avgTicket.toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {/* --- SEARCH & FILTERS BAR --- */}
      <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-3.5 flex flex-col lg:flex-row items-center gap-3 shadow-sm">
        {/* Search input */}
        <div className="relative w-full lg:flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar usuario por nombre, email o DNI..."
            className="w-full pl-9 pr-3.5 py-2 bg-stone-950/70 border border-stone-800 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50 transition-colors"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Roles Filter */}
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="bg-stone-950/70 border border-stone-800 rounded-xl px-3 py-2 text-xs font-medium text-stone-300 focus:outline-none focus:border-amber-500/50 transition-colors"
          >
            <option value="all">Todos los roles</option>
            {roleOptions.map((r) => (
              <option key={r} value={r}>
                {ROLE_CONFIG[r as StaffRole]?.label || r}
              </option>
            ))}
          </select>

          {/* Sucursal Filter */}
          <select
            value={filterBranch}
            onChange={(e) => setFilterBranch(e.target.value)}
            className="bg-stone-950/70 border border-stone-800 rounded-xl px-3 py-2 text-xs font-medium text-stone-300 focus:outline-none focus:border-amber-500/50 transition-colors"
          >
            <option value="all">Todas las sucursales</option>
            {branchOptions.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          {/* Estado Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-stone-950/70 border border-stone-800 rounded-xl px-3 py-2 text-xs font-medium text-stone-300 focus:outline-none focus:border-amber-500/50 transition-colors"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Activo</option>
            <option value="inactive">Inactivo</option>
          </select>

          {/* Ordenar por */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as StaffSortBy)}
            className="bg-stone-950/70 border border-stone-800 rounded-xl px-3 py-2 text-xs font-medium text-amber-300 focus:outline-none focus:border-amber-500/50 transition-colors"
          >
            <option value="sales_desc">Orden: Mayor venta</option>
            <option value="orders_desc">Orden: Más pedidos</option>
            <option value="name_asc">Orden: Nombre A-Z</option>
          </select>
        </div>
      </div>

      {/* --- DESKTOP USERS TABLE (>= 768px) --- */}
      <div className="hidden md:block bg-stone-900/90 border border-stone-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-800/80 bg-stone-950/40 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                <th className="py-3.5 px-4">Usuario</th>
                <th className="py-3.5 px-4">Rol</th>
                <th className="py-3.5 px-4">Ventas</th>
                <th className="py-3.5 px-4">Ticket Prom.</th>
                <th className="py-3.5 px-4">Sucursal</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/50 text-sm">
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <Users size={32} className="mx-auto text-stone-600 mb-2" />
                    <p className="text-stone-400 font-medium text-sm">No se encontraron usuarios</p>
                    <p className="text-stone-500 text-xs mt-0.5">Prueba cambiando los filtros o agregando uno nuevo.</p>
                  </td>
                </tr>
              ) : (
                filteredStaff.map((user) => {
                  const roleCfg = ROLE_CONFIG[user.role] || ROLE_CONFIG.staff;
                  const RoleIcon = roleCfg.icon;
                  const initial = user.name.trim().charAt(0).toUpperCase() || "U";
                  const isSelf = user.id === currentUser?.uid;

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-stone-800/30 transition-colors group"
                    >
                      {/* USUARIO */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border ${roleCfg.avatarBg}`}
                          >
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white truncate">{user.name}</span>
                              {isSelf && (
                                <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.2 rounded-md font-semibold">
                                  Tú
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-stone-400 mt-0.5">
                              <span className="truncate">{user.email}</span>
                              {user.dni && (
                                <span className="text-stone-500 font-mono text-[11px] bg-stone-800/70 px-1.5 py-0.5 rounded">
                                  DNI: {user.dni}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* ROL */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold ${roleCfg.badgeClass}`}
                        >
                          <RoleIcon size={13} />
                          {roleCfg.label}
                        </span>
                      </td>

                      {/* VENTAS */}
                      <td className="py-3.5 px-4">
                        {(() => {
                          const sStats = staffSalesMap.get(user.id);
                          const totalS = sStats?.totalSales || 0;
                          const countO = sStats?.orderCount || 0;
                          const rankN = sStats?.rank || 0;
                          return (
                            <button
                              type="button"
                              onClick={() => setSelectedSalesUser(user)}
                              className="text-left group/sales cursor-pointer"
                              title="Ver detalle de ventas"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-emerald-400 group-hover/sales:text-emerald-300 text-xs">
                                  S/ {totalS.toFixed(2)}
                                </span>
                                {rankN === 1 && totalS > 0 && (
                                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500 text-black">
                                    #1
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-stone-400 block">
                                {countO} {countO === 1 ? "pedido" : "pedidos"}
                              </span>
                            </button>
                          );
                        })()}
                      </td>

                      {/* TICKET PROMEDIO */}
                      <td className="py-3.5 px-4">
                        {(() => {
                          const sStats = staffSalesMap.get(user.id);
                          return (
                            <span className="text-xs font-semibold text-stone-200">
                              S/ {(sStats?.avgTicket || 0).toFixed(2)}
                            </span>
                          );
                        })()}
                      </td>

                      {/* SUCURSAL */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-stone-300 text-xs font-medium">
                          <Building2 size={13} className="text-stone-500 shrink-0" />
                          <span>{user.branch || defaultBranchName}</span>
                        </div>
                      </td>

                      {/* ESTADO */}
                      <td className="py-3.5 px-4">
                        {user.is_active ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Activo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-800/80 text-stone-400 border border-stone-700/60">
                            <span className="w-1.5 h-1.5 rounded-full bg-stone-500" />
                            Inactivo
                          </span>
                        )}
                      </td>

                      {/* ACCIONES */}
                      <td className="py-3.5 px-4 text-right relative">
                        <div className="relative inline-block text-left" data-staff-menu={user.id}>
                          <button
                            type="button"
                            onClick={() => setActiveMenuId(activeMenuId === user.id ? null : user.id)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                            title="Opciones de usuario"
                          >
                            <MoreVertical size={16} />
                          </button>

                          {/* Floating Dropdown */}
                          {activeMenuId === user.id && (
                            <div className="absolute right-0 mt-1 w-48 bg-stone-900 border border-stone-700/80 rounded-2xl shadow-2xl z-40 py-1.5 animate-in fade-in zoom-in-95 text-left">
                              <button
                                type="button"
                                onClick={() => { setActiveMenuId(null); handleOpenEditModal(user); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-200 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                              >
                                <Edit2 size={14} className="text-amber-400" />
                                <span>Editar usuario</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => { setActiveMenuId(null); handleOpenPasswordModal(user); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-200 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                              >
                                <Key size={14} className="text-sky-400" />
                                <span>Cambiar contraseña</span>
                              </button>

                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => { setActiveMenuId(null); handleToggleStatus(user); }}
                                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-200 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                                >
                                  {user.is_active ? (
                                    <>
                                      <ToggleLeft size={14} className="text-amber-400" />
                                      <span>Desactivar usuario</span>
                                    </>
                                  ) : (
                                    <>
                                      <ToggleRight size={14} className="text-emerald-400" />
                                      <span>Activar usuario</span>
                                    </>
                                  )}
                                </button>
                              )}

                              {!isSelf && (
                                <>
                                  <div className="my-1 border-t border-stone-800" />
                                  <button
                                    type="button"
                                    onClick={() => { setActiveMenuId(null); handleDeleteUser(user); }}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                    <span>Eliminar usuario</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- MOBILE USERS CARDS (< 768px) --- */}
      <div className="block md:hidden space-y-3">
        {filteredStaff.length === 0 ? (
          <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-8 text-center">
            <Users size={32} className="mx-auto text-stone-600 mb-2" />
            <p className="text-stone-400 font-medium text-sm">No se encontraron usuarios</p>
            <p className="text-stone-500 text-xs mt-0.5">Prueba cambiando los filtros o agregando uno nuevo.</p>
          </div>
        ) : (
          filteredStaff.map((user) => {
            const roleCfg = ROLE_CONFIG[user.role] || ROLE_CONFIG.staff;
            const RoleIcon = roleCfg.icon;
            const initial = user.name.trim().charAt(0).toUpperCase() || "U";
            const isSelf = user.id === currentUser?.uid;

            return (
              <div
                key={user.id}
                className="bg-stone-900/90 border border-stone-800/80 rounded-2xl p-4 shadow-sm space-y-3 relative"
              >
                {/* Cabecera de la tarjeta: Avatar, Nombre, Estado y Menú de opciones */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border ${roleCfg.avatarBg}`}
                    >
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white text-sm truncate">{user.name}</span>
                        {isSelf && (
                          <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.2 rounded-md font-semibold">
                            Tú
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-stone-400 block truncate">{user.email}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 relative" data-staff-menu={user.id}>
                    {user.is_active ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Activo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-stone-800 text-stone-400 border border-stone-700/60">
                        <span className="w-1.5 h-1.5 rounded-full bg-stone-500" />
                        Inactivo
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveMenuId(activeMenuId === user.id ? null : user.id)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                      title="Opciones"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {/* Menú desplegable flotante móvil */}
                    {activeMenuId === user.id && (
                      <div className="absolute right-0 top-8 w-48 bg-stone-900 border border-stone-700/80 rounded-2xl shadow-2xl z-40 py-1.5 animate-in fade-in zoom-in-95 text-left">
                        <button
                          type="button"
                          onClick={() => { setActiveMenuId(null); handleOpenEditModal(user); }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-200 hover:text-white hover:bg-stone-800 transition-colors"
                        >
                          <Edit2 size={14} className="text-amber-400" />
                          <span>Editar usuario</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => { setActiveMenuId(null); handleOpenPasswordModal(user); }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-200 hover:text-white hover:bg-stone-800 transition-colors"
                        >
                          <Key size={14} className="text-sky-400" />
                          <span>Cambiar contraseña</span>
                        </button>

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => { setActiveMenuId(null); handleToggleStatus(user); }}
                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-200 hover:text-white hover:bg-stone-800 transition-colors"
                          >
                            {user.is_active ? (
                              <>
                                <ToggleLeft size={14} className="text-amber-400" />
                                <span>Desactivar usuario</span>
                              </>
                            ) : (
                              <>
                                <ToggleRight size={14} className="text-emerald-400" />
                                <span>Activar usuario</span>
                              </>
                            )}
                          </button>
                        )}

                        {!isSelf && (
                          <>
                            <div className="my-1 border-t border-stone-800" />
                            <button
                              type="button"
                              onClick={() => { setActiveMenuId(null); handleDeleteUser(user); }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                            >
                              <Trash2 size={14} />
                              <span>Eliminar usuario</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Fila intermedia: Badges de Rol, DNI y Sucursal */}
                <div className="flex items-center gap-2 flex-wrap pt-0.5 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold ${roleCfg.badgeClass}`}
                  >
                    <RoleIcon size={12} />
                    {roleCfg.label}
                  </span>

                  {user.dni && (
                    <span className="text-stone-400 font-mono text-[11px] bg-stone-800/80 px-2 py-0.5 rounded-md border border-stone-750">
                      DNI: {user.dni}
                    </span>
                  )}

                  <div className="flex items-center gap-1 text-stone-400 text-[11px] ml-auto">
                    <Building2 size={12} className="text-stone-500 shrink-0" />
                    <span>{user.branch || defaultBranchName}</span>
                  </div>
                </div>

                {/* Mini resumen de ventas en móvil */}
                {(() => {
                  const sStats = staffSalesMap.get(user.id);
                  const totalS = sStats?.totalSales || 0;
                  const countO = sStats?.orderCount || 0;
                  const avgT = sStats?.avgTicket || 0;
                  const rankN = sStats?.rank || 0;
                  return (
                    <button
                      type="button"
                      onClick={() => setSelectedSalesUser(user)}
                      className="w-full grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-stone-950/80 border border-stone-800/90 text-left cursor-pointer hover:border-amber-500/40 transition-colors"
                    >
                      <div>
                        <span className="text-[10px] text-stone-500 block">
                          Ventas {rankN === 1 && totalS > 0 ? "🏆 #1" : rankN <= 3 && totalS > 0 ? `#${rankN}` : ""}
                        </span>
                        <span className="text-xs font-black text-emerald-400">S/ {totalS.toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-stone-500 block">Pedidos</span>
                        <span className="text-xs font-bold text-white">{countO}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-stone-500 block">Ticket Prom.</span>
                        <span className="text-xs font-bold text-sky-400">S/ {avgT.toFixed(2)}</span>
                      </div>
                    </button>
                  );
                })()}

                {/* Acciones Rápidas Móviles */}
                <div className="flex items-center gap-2 pt-2 border-t border-stone-800/60">
                  <button
                    type="button"
                    onClick={() => setSelectedSalesUser(user)}
                    className="py-1.5 px-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center justify-center gap-1 border border-emerald-500/25 transition-colors"
                  >
                    <BarChart3 size={12} />
                    <span>Ventas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(user)}
                    className="flex-1 py-1.5 px-2 rounded-xl bg-stone-800/90 hover:bg-stone-750 text-stone-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 border border-stone-700/60 transition-colors"
                  >
                    <Edit2 size={12} className="text-amber-400" />
                    <span>Editar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenPasswordModal(user)}
                    className="py-1.5 px-3 rounded-xl bg-stone-800/90 hover:bg-stone-750 text-stone-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 border border-stone-700/60 transition-colors"
                    title="Contraseña"
                  >
                    <Key size={12} className="text-sky-400" />
                    <span>Clave</span>
                  </button>

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(user)}
                      className={`p-1.5 rounded-xl border transition-colors ${
                        user.is_active
                          ? "bg-amber-500/10 border-amber-500/20 text-amber-400 hover:bg-amber-500/20"
                          : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20"
                      }`}
                      title={user.is_active ? "Desactivar" : "Activar"}
                    >
                      {user.is_active ? <ToggleLeft size={16} /> : <ToggleRight size={16} />}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ============================================================ */}
      {/* --- MODAL: NUEVO / EDITAR USUARIO (Images 2 & 3 Match) --- */}
      {/* ============================================================ */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="sticky top-0 bg-stone-900/95 backdrop-blur-md px-6 py-4 border-b border-stone-800 flex items-center justify-between z-10">
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">
                  {editingUser ? "Editar Usuario" : "Nuevo Usuario"}
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  {editingUser
                    ? "Modifica los datos, rol y permisos específicos del colaborador."
                    : "Crea una nueva cuenta de acceso para tu equipo con permisos personalizados."}
                </p>
              </div>
              <button
                onClick={() => setIsUserModalOpen(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleSaveUser} className="p-6 space-y-4 flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Nombre completo */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">Nombre completo</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ej. Juan Pérez"
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50"
                  />
                </div>

                {/* Correo electrónico */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">Correo electrónico</label>
                  <input
                    type="email"
                    required
                    disabled={!!editingUser}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="cajero@quebravazo.com"
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50 disabled:opacity-60"
                  />
                  {editingUser && (
                    <span className="text-[10px] text-stone-500 mt-1 block">El email no se puede modificar.</span>
                  )}
                </div>

                {/* DNI */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">DNI (Opcional / Login rápido)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={formData.dni}
                    onChange={(e) => setFormData({ ...formData, dni: e.target.value.replace(/\D/g, "") })}
                    placeholder="8 dígitos"
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-amber-500/50"
                  />
                </div>

                {/* Contraseña */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">
                    {editingUser ? "Nueva contraseña (opcional)" : "Contraseña"}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required={!editingUser}
                      minLength={6}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder={editingUser ? "Dejar en blanco para conservar" : "Mínimo 6 caracteres"}
                      className="w-full pl-3.5 pr-10 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Rol */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">Rol</label>
                  <select
                    value={formData.role}
                    onChange={(e) => handleRoleChange(e.target.value as StaffRole)}
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50"
                  >
                    <option value="owner">Propietario</option>
                    <option value="admin">Administrador</option>
                    <option value="cashier">Cajero</option>
                    <option value="staff">Mesero</option>
                    <option value="chef">Cocina</option>
                  </select>
                </div>

                {/* Sucursal */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">Sucursal</label>
                  <input
                    type="text"
                    value={formData.branch}
                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                    placeholder={defaultBranchName}
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50"
                  />
                </div>

                {/* Sueldo base */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">Sueldo base (PEN)</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-xs">
                      S/.
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.baseSalary}
                      onChange={(e) => setFormData({ ...formData, baseSalary: Number(e.target.value) })}
                      placeholder="1200.00"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* --- COLLAPSIBLE PERMISSIONS ACCORDION (Matching Ventify Reference) --- */}
              <div className="space-y-3 mt-4">
                <div
                  onClick={() => setIsPermissionsOpen(!isPermissionsOpen)}
                  className="flex items-center justify-between px-4 py-3 rounded-2xl bg-stone-950/60 border border-stone-800 hover:border-stone-700/80 transition-colors cursor-pointer select-none"
                >
                  <div className="flex items-center gap-2.5">
                    <SlidersHorizontal size={15} className="text-amber-400" />
                    <span className="text-xs font-semibold text-white">Personalizar permisos</span>
                    {isCustomizedPermissions && (
                      <span className="text-[10px] bg-amber-500/15 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded-md font-medium">
                        Personalizado
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="text-xs text-stone-400 hover:text-white transition-colors cursor-pointer font-medium"
                  >
                    {isPermissionsOpen ? "Ocultar" : "Mostrar"}
                  </button>
                </div>

                {/* Expanded Permissions Section */}
                {isPermissionsOpen && (
                  <div className="space-y-3 pt-1 animate-in fade-in duration-200">
                    {/* Header info & Reset button */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 px-1 pb-1">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                          <Shield size={14} className="text-stone-300" />
                          <span>Permisos Personalizados</span>
                        </div>
                        <p className="text-[11px] text-stone-400 leading-relaxed">
                          Los permisos marcados con{" "}
                          <span className="inline-block text-[10px] text-stone-300 border border-stone-700/80 rounded-full px-1.5 py-0.2 bg-stone-800/80 font-mono">
                            del rol
                          </span>{" "}
                          vienen del rol base. Puedes agregar o quitar permisos individualmente.
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-start">
                        <button
                          type="button"
                          onClick={() => {
                            const anyOpen = Object.values(openCategories).some(Boolean);
                            if (anyOpen) handleCollapseAllCategories();
                            else handleExpandAllCategories();
                          }}
                          className="text-[11px] text-stone-400 hover:text-white transition-colors cursor-pointer"
                        >
                          {Object.values(openCategories).some(Boolean) ? "Colapsar todo" : "Expandir todo"}
                        </button>
                        {isCustomizedPermissions && (
                          <button
                            type="button"
                            onClick={handleResetToRolePermissions}
                            className="text-[11px] text-orange-400 hover:text-orange-300 hover:underline font-medium cursor-pointer"
                          >
                            Restablecer por defecto
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Accordion List Container */}
                    <div className="border border-stone-800 rounded-2xl bg-[#0b1120]/70 divide-y divide-stone-800/80 overflow-hidden shadow-inner">
                      {PERMISSION_CATEGORIES.map((cat) => {
                        const perms = PERMISSIONS_LIST.filter((p) => p.category === cat);
                        const defaultRolePerms = DEFAULT_ROLE_PERMISSIONS[formData.role] || [];
                        const activeCount = perms.filter((p) => formData.permissions.includes(p.id)).length;
                        const totalCount = perms.length;
                        const isOpen = !!openCategories[cat];
                        const isAllSelected = activeCount === totalCount && totalCount > 0;

                        return (
                          <div key={cat} className="transition-colors">
                            {/* Accordion Category Row */}
                            <div className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-stone-800/40 transition-colors select-none">
                              <button
                                type="button"
                                onClick={() => toggleCategory(cat)}
                                className="flex items-center gap-2 flex-1 text-left cursor-pointer"
                              >
                                <span className="text-xs font-semibold text-stone-200">{cat}</span>
                                <ChevronDown
                                  size={14}
                                  className={`text-stone-400 transition-transform duration-200 ${
                                    isOpen ? "rotate-180" : ""
                                  }`}
                                />
                              </button>
                              <div className="flex items-center gap-2.5">
                                <span className="text-xs text-stone-400 font-mono">
                                  {activeCount}/{totalCount}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isAllSelected) handleDeselectAllCategory(cat);
                                    else handleSelectAllCategory(cat);
                                  }}
                                  className="text-[10px] font-semibold text-stone-400 hover:text-amber-400 transition-colors px-1.5 py-0.5 rounded bg-stone-800/60 hover:bg-stone-800 cursor-pointer"
                                  title={isAllSelected ? "Deseleccionar todos de esta categoría" : "Seleccionar todos de esta categoría"}
                                >
                                  {isAllSelected ? "Quitar todos" : "Todos"}
                                </button>
                              </div>
                            </div>

                            {/* Accordion Category Items */}
                            {isOpen && (
                              <div className="divide-y divide-stone-800/40 bg-[#070c18]/80 max-h-[300px] overflow-y-auto">
                                {perms.map((perm) => {
                                  const isChecked = formData.permissions.includes(perm.id);
                                  const isDefaultFromRole = defaultRolePerms.includes(perm.id);

                                  return (
                                    <div
                                      key={perm.id}
                                      onClick={() => handleTogglePermission(perm.id)}
                                      className="px-4 py-2.5 flex items-center justify-between hover:bg-stone-800/30 cursor-pointer transition-colors select-none group"
                                    >
                                      <div className="flex items-center gap-3">
                                        <div
                                          className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                                            isChecked
                                              ? "bg-orange-500 border border-orange-500 text-white shadow-sm shadow-orange-500/30"
                                              : "border border-stone-600 bg-transparent group-hover:border-stone-400"
                                          }`}
                                        >
                                          {isChecked && <Check size={11} strokeWidth={3} />}
                                        </div>
                                        <span
                                          className={`text-xs transition-colors ${
                                            isChecked ? "text-stone-100 font-medium" : "text-stone-400 group-hover:text-stone-300"
                                          }`}
                                        >
                                          {perm.label}
                                        </span>
                                      </div>

                                      {isDefaultFromRole && (
                                        <span className="text-[10px] text-stone-400 border border-stone-700/80 rounded-full px-2 py-0.5 font-mono bg-stone-900/60">
                                          del rol
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold rounded-xl text-xs transition-all shadow-md shadow-amber-500/10"
                >
                  {isSaving && <Loader2 size={14} className="animate-spin" />}
                  <span>{editingUser ? "Guardar cambios" : "Crear usuario"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* --- MODAL: NÓMINA / PLANILLA SUMMARY --- */}
      {/* ============================================================ */}
      {isPayrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
            {/* Header */}
            <div className="sticky top-0 bg-stone-900/95 backdrop-blur-md px-6 py-4 border-b border-stone-800 flex items-center justify-between z-10">
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                  <DollarSign size={18} className="text-emerald-400" />
                  <span>Resumen de Nómina y Planilla</span>
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Cálculo mensual proyectado según el sueldo base asignado a los usuarios activos.
                </p>
              </div>
              <button
                onClick={() => setIsPayrollModalOpen(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-6 flex-1">
              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800">
                  <span className="text-[11px] font-medium text-stone-400 block">Personal activo</span>
                  <span className="text-xl font-bold text-white mt-1 block">
                    {staff.filter((s) => s.is_active).length} colaboradores
                  </span>
                </div>
                <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800">
                  <span className="text-[11px] font-medium text-stone-400 block">Gasto mensual proyectado</span>
                  <span className="text-xl font-bold text-emerald-400 mt-1 block font-mono">
                    S/. {totalPayroll.toFixed(2)}
                  </span>
                </div>
                <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800">
                  <span className="text-[11px] font-medium text-stone-400 block">Promedio por colaborador</span>
                  <span className="text-xl font-bold text-amber-400 mt-1 block font-mono">
                    S/. {activeCount > 0 ? (totalPayroll / activeCount).toFixed(2) : "0.00"}
                  </span>
                </div>
              </div>

              {/* Breakdown list */}
              <div>
                <h4 className="text-xs font-bold text-stone-300 uppercase tracking-wider mb-2.5">
                  Desglose por Colaborador
                </h4>
                <div className="bg-stone-950 rounded-2xl border border-stone-800 divide-y divide-stone-800/60 overflow-hidden">
                  {staff
                    .filter((s) => s.is_active)
                    .map((member) => (
                      <div key={member.id} className="p-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-stone-800 text-stone-200 flex items-center justify-center font-bold text-xs">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="text-xs font-semibold text-white block">{member.name}</span>
                            <span className="text-[11px] text-stone-500">
                              {ROLE_CONFIG[member.role]?.label || member.role} • {member.branch || defaultBranchName}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-mono font-bold text-white block">
                            S/. {Number(member.base_salary || 0).toFixed(2)}
                          </span>
                          <span className="text-[10px] text-stone-500">Sueldo Base</span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-stone-800 flex items-center justify-between">
              <button
                onClick={handleExportPayrollCSV}
                className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-medium transition-colors"
              >
                <FileSpreadsheet size={14} className="text-emerald-400" />
                <span>Descargar Reporte CSV</span>
              </button>
              <button
                onClick={() => setIsPayrollModalOpen(false)}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-xl text-xs transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* --- MODAL: CAMBIAR CONTRASEÑA --- */}
      {/* ============================================================ */}
      {isPasswordModalOpen && passwordTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-md shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
                  <Key size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Cambiar contraseña</h3>
                  <p className="text-[11px] text-stone-400">Usuario: {passwordTargetUser.name}</p>
                </div>
              </div>
              <button
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-stone-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSavePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">
                  Nueva contraseña
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-400 hover:text-white rounded-xl hover:bg-stone-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingPassword}
                  className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold rounded-xl text-xs transition-colors"
                >
                  {isSavingPassword && <Loader2 size={13} className="animate-spin" />}
                  <span>Guardar contraseña</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- STAFF SALES DETAIL MODAL --- */}
      {selectedSalesUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setSelectedSalesUser(null)}
        >
          <div
            className="w-full max-w-lg bg-stone-900 border border-stone-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const sStats = staffSalesMap.get(selectedSalesUser.id);
              const roleCfg = ROLE_CONFIG[selectedSalesUser.role] || ROLE_CONFIG.staff;
              const periodLabel =
                salesPeriod === "today"
                  ? "Hoy"
                  : salesPeriod === "7d"
                    ? "Últimos 7 días"
                    : salesPeriod === "30d"
                      ? "Últimos 30 días"
                      : "Histórico total";
              const methodEntries = Object.entries(sStats?.byMethod || {}).sort((a, b) => b[1] - a[1]);

              return (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                          {selectedSalesUser.name}
                        </h3>
                        {sStats && sStats.rank <= 3 && sStats.totalSales > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-black">
                            #{sStats.rank} en Ranking
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        {roleCfg.label} · Rendimiento ({periodLabel})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSalesUser(null)}
                      className="p-1.5 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-2xl bg-stone-950 border border-stone-800">
                      <span className="text-[10px] text-stone-400 block">Total Vendido</span>
                      <span className="text-sm font-black text-emerald-400">
                        S/ {(sStats?.totalSales || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-stone-950 border border-stone-800">
                      <span className="text-[10px] text-stone-400 block">Pedidos</span>
                      <span className="text-sm font-black text-white">{sStats?.orderCount || 0}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-stone-950 border border-stone-800">
                      <span className="text-[10px] text-stone-400 block">Ticket Prom.</span>
                      <span className="text-sm font-black text-sky-400">
                        S/ {(sStats?.avgTicket || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-stone-950 border border-stone-800">
                      <span className="text-[10px] text-stone-400 block">Participación</span>
                      <span className="text-sm font-black text-amber-400">
                        {(sStats?.sharePercent || 0).toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-stone-950/70 border border-stone-800/80">
                      <span className="text-[10px] text-stone-400 block">Salón / Mesa</span>
                      <span className="font-bold text-white">{sStats?.byType.mesa || 0}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-stone-950/70 border border-stone-800/80">
                      <span className="text-[10px] text-stone-400 block">Para Llevar</span>
                      <span className="font-bold text-white">{sStats?.byType.llevar || 0}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-stone-950/70 border border-stone-800/80">
                      <span className="text-[10px] text-stone-400 block">Delivery</span>
                      <span className="font-bold text-white">{sStats?.byType.delivery || 0}</span>
                    </div>
                  </div>

                  {methodEntries.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-stone-300">Cobros por método de pago</p>
                      <div className="flex flex-wrap gap-2">
                        {methodEntries.map(([method, amount]) => (
                          <span
                            key={method}
                            className="px-2.5 py-1 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-200 font-semibold capitalize"
                          >
                            {method}: <strong className="text-emerald-400">S/ {amount.toFixed(2)}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-stone-300">
                      Últimos pedidos ({sStats?.recentOrders.length || 0})
                    </p>
                    {!sStats || sStats.recentOrders.length === 0 ? (
                      <p className="text-xs text-stone-500 py-4 text-center bg-stone-950/50 rounded-xl border border-stone-800/70">
                        Sin pedidos registrados en este período.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                        {sStats.recentOrders.slice(0, 12).map((ord) => (
                          <div
                            key={ord.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-stone-950/70 border border-stone-800/80 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-white truncate">
                                {ord.table_number
                                  ? `Mesa ${ord.table_number}`
                                  : ord.customer_name || "Para Llevar"}
                              </p>
                              <p className="text-[10px] text-stone-500">
                                {ord.created_at
                                  ? new Date(ord.created_at).toLocaleString("es-PE", {
                                      day: "2-digit",
                                      month: "short",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })
                                  : "—"}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-bold text-emerald-400 block">
                                S/ {(Number(ord.total) || 0).toFixed(2)}
                              </span>
                              <span className="text-[10px] text-stone-400">
                                {ord.payment_status === "paid" ? "Pagado" : "Por cobrar"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
