import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ThemeProvider } from "next-themes";
import "./App.css";
import { AppSidebar } from "@/components/app-sidebar";
import {
  AppUpdateDialog,
  useDesktopUpdater,
} from "@/components/app-update-dialog";
import { PosLoginView } from "@/components/pos-login-view";
import { PosRegisterView } from "@/components/pos-register-view";
import { PosForgotPasswordView } from "@/components/pos-forgot-password-view";
import { PosSetupPasswordView } from "@/components/pos-setup-password-view";
import {
  PosSelectStoreView,
  type PosOutletItem,
} from "@/components/pos-select-store-view";
import { SiteHeader } from "@/components/site-header";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import {
  BouncingScrollContainer,
  PullToRefresh,
} from "@/components/pull-to-refresh";
import { Toaster } from "@/components/ui/sonner";
import { useStoreHoursReminder } from "@/lib/store-hours-notifier";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  dispatchSubPageBack,
  exitNativeApp,
  isAndroidNativeApp,
  tryCloseOpenOverlay,
} from "@/lib/back-handler";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";

const PosCashierView = lazy(() =>
  import("@/components/pos-cashier-view").then((m) => ({
    default: m.PosCashierView,
  }))
);
const PosCatalogView = lazy(() =>
  import("@/components/pos-catalog-view").then((m) => ({
    default: m.PosCatalogView,
  }))
);
const PosDashboardView = lazy(() =>
  import("@/components/pos-dashboard-view").then((m) => ({
    default: m.PosDashboardView,
  }))
);
const PosHistoryView = lazy(() =>
  import("@/components/pos-history-view").then((m) => ({
    default: m.PosHistoryView,
  }))
);
const PosMenuView = lazy(() =>
  import("@/components/pos-menu-view").then((m) => ({
    default: m.PosMenuView,
  }))
);
const PosNotificationsView = lazy(() =>
  import("@/components/pos-notifications-view").then((m) => ({
    default: m.PosNotificationsView,
  }))
);
const PosProfileView = lazy(() =>
  import("@/components/pos-profile-view").then((m) => ({
    default: m.PosProfileView,
  }))
);
const PosStaffPerformanceView = lazy(() =>
  import("@/components/pos-staff-performance-view").then((m) => ({
    default: m.PosStaffPerformanceView,
  }))
);
const PosSubscriptionView = lazy(() =>
  import("@/components/pos-subscription-view").then((m) => ({
    default: m.PosSubscriptionView,
  }))
);
const PosRemindersView = lazy(() =>
  import("@/components/pos-reminders-view").then((m) => ({
    default: m.PosRemindersView,
  }))
);
const PosBroadcastView = lazy(() =>
  import("@/components/pos-broadcast-view").then((m) => ({
    default: m.PosBroadcastView,
  }))
);
const PosAccountView = lazy(() =>
  import("@/components/pos-account-view").then((m) => ({
    default: m.PosAccountView,
  }))
);
const PosReceiptView = lazy(() =>
  import("@/components/pos-receipt-view").then((m) => ({
    default: m.PosReceiptView,
  }))
);
const PosHardwareView = lazy(() =>
  import("@/components/pos-hardware-view").then((m) => ({
    default: m.PosHardwareView,
  }))
);
const PosReportsView = lazy(() =>
  import("@/components/pos-reports-view").then((m) => ({
    default: m.PosReportsView,
  }))
);
const PosSettingsView = lazy(() =>
  import("@/components/pos-settings-view").then((m) => ({
    default: m.PosSettingsView,
  }))
);
const PosStockMutationView = lazy(() =>
  import("@/components/pos-stock-mutation-view").then((m) => ({
    default: m.PosStockMutationView,
  }))
);
const PosStockView = lazy(() =>
  import("@/components/pos-stock-view").then((m) => ({
    default: m.PosStockView,
  }))
);
const PosSyncView = lazy(() =>
  import("@/components/pos-sync-view").then((m) => ({
    default: m.PosSyncView,
  }))
);
const PosUsersView = lazy(() =>
  import("@/components/pos-users-view").then((m) => ({
    default: m.PosUsersView,
  }))
);

function ViewFallback() {
  return (
    <div className="space-y-4 px-4 pt-2 lg:px-6">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-48 w-full rounded-2xl" />
    </div>
  );
}
import { getPosMenuMeta, type PosMenuId } from "@/lib/pos-menu"
import { useI18n } from "@/hooks/use-app-lang";
import {
  INITIAL_POS_CATEGORIES,
  INITIAL_POS_PRODUCTS,
  INITIAL_STOCK_MOVEMENTS,
  type PosCategory,
  type PosProduct,
  type PosStockMovement,
} from "@/lib/pos-catalog";
import { INITIAL_SYNC_QUEUE, mapSyncQueueRowToUi, type PosSyncItem } from "@/lib/pos-sync";
import {
  DEFAULT_STORE_SETTINGS,
  type PosStoreSettings,
} from "@/lib/pos-settings";
import {
  DEFAULT_HARDWARE_SETTINGS,
  type PosHardwareSettings,
} from "@/lib/pos-hardware";
import {
  DEFAULT_RECEIPT_SETTINGS,
  type PosReceiptSettings,
} from "@/lib/pos-receipt";
import { isTauriRuntime } from "@/lib/local-db";
import { localDb } from "@/lib/local-db-store";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  handleOAuthDeepLinkUrl,
  signOutSupabase,
  userNeedsPasswordSetup,
} from "@/lib/supabase-auth";
import {
  loadReceiptSettingsFromLocalStore,
  saveReceiptSettingsToSupabase,
} from "@/lib/receipt-service";
import {
  loadStoreSettingsFromLocal,
  saveStoreSettingsToSupabase,
} from "@/lib/store-service";
import { loadStoreStaffFromLocal } from "@/lib/staff-service";
import { runFullSync, startAutoSyncWatcher } from "@/lib/sync-engine";
import { mapBusinessCategoryToDb } from "@/lib/supabase-mappers";
import {
  mapDbProductToUi,
  mapDbStockHistoryToUi,
  mapUiProductToDb,
  mapUiStockTypeToDb,
} from "@/lib/supabase-mappers";
import {
  canAccessMenu,
  DEFAULT_ROLE_PERMISSIONS,
  INITIAL_POS_USERS,
  mergeRolePermissions,
  normalizeUserRole,
  type PosUser,
  type RolePermissionsMap,
} from "@/lib/pos-users";
import { PosAccessDenied } from "@/components/pos-access-denied";
import { PosProGate } from "@/components/pos-pro-gate";
import {
  canAccessMenuBySubscription,
  getStoreSubscriptionSummary,
  hasEntitlement,
  type EntitlementKey,
} from "@/lib/pos-subscription";
import { CheckCircle2Icon } from "lucide-react";

function PosModulePlaceholder({ menuId }: { menuId: PosMenuId }) {
  const { lang, t } = useI18n()
  const meta = getPosMenuMeta(menuId, lang)

  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-xl">{meta.title}</CardTitle>
            <Badge variant="secondary">{meta.milestone}</Badge>
          </div>
          <CardDescription>{meta.subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">
              {t(
                "Cakupan fitur pada modul ini:",
                "Feature scope in this module:"
              )}
            </p>
            <ul className="space-y-2">
              {meta.capabilities.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function App() {
  const { t } = useI18n();
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    try {
      return localStorage.getItem("tauri-pos-authenticated") === "true";
    } catch {
      return false;
    }
  });
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(() => {
    try {
      return localStorage.getItem("tauri-pos-selected-store-id");
    } catch {
      return null;
    }
  });
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(() => {
    try {
      return localStorage.getItem("tauri-pos-needs-password-setup") === "true";
    } catch {
      return false;
    }
  });
  const [authEmail, setAuthEmail] = useState(() => {
    try {
      return localStorage.getItem("tauri-pos-auth-email") ?? "";
    } catch {
      return "";
    }
  });
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith("sb-") || !key.endsWith("-auth-token")) {
          continue;
        }
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as { user?: { id?: string } };
        if (typeof parsed?.user?.id === "string" && parsed.user.id) {
          return parsed.user.id;
        }
      }
    } catch {
      // Abaikan error membaca cache sesi lokal
    }
    return null;
  });
  const [activeStoreRole, setActiveStoreRole] = useState<"OWNER" | "KARYAWAN">(() => {
    try {
      return localStorage.getItem("tauri-pos-active-store-role") === "KARYAWAN"
        ? "KARYAWAN"
        : "OWNER";
    } catch {
      return "OWNER";
    }
  });
  const [checkingSession, setCheckingSession] = useState(() => {
    if (!getSupabaseClient()) return false;
    try {
      // Offline-first: jika sudah ada sesi login ter-cache, langsung buka aplikasi
      // tanpa memblokir layar di "Memeriksa sesi..." saat jaringan lambat/offline.
      if (localStorage.getItem("tauri-pos-authenticated") === "true") {
        return false;
      }
    } catch {
      // Abaikan error penyimpanan localStorage
    }
    return true;
  });
  const [authScreen, setAuthScreen] = useState<
    "login" | "register" | "forgot"
  >("login");
  const [activeMenu, setActiveMenu] = useState<PosMenuId>("dashboard");

  const handleLogin = (payload: {
    email: string;
    provider: "email" | "google";
  }) => {
    setIsAuthenticated(true);
    setSelectedStoreId(null);
    setAuthEmail(payload.email);

    let shouldSetupPassword = false;
    try {
      const doneKey = `tauri-pos-password-setup-done:${payload.email.toLowerCase()}`;
      shouldSetupPassword =
        payload.provider === "google" &&
        localStorage.getItem(doneKey) !== "true";
      localStorage.setItem("tauri-pos-authenticated", "true");
      localStorage.setItem("tauri-pos-auth-email", payload.email);
      localStorage.removeItem("tauri-pos-selected-store-id");
      if (shouldSetupPassword) {
        localStorage.setItem("tauri-pos-needs-password-setup", "true");
      } else {
        localStorage.removeItem("tauri-pos-needs-password-setup");
      }
    } catch {
      shouldSetupPassword = payload.provider === "google";
    }
    setNeedsPasswordSetup(shouldSetupPassword);
  };

  const handleFinishPasswordSetup = (markDone: boolean) => {
    setNeedsPasswordSetup(false);
    try {
      localStorage.removeItem("tauri-pos-needs-password-setup");
      if (markDone) {
        localStorage.setItem(
          `tauri-pos-password-setup-done:${authEmail.toLowerCase()}`,
          "true"
        );
      }
    } catch {
      // Abaikan error penyimpanan localStorage
    }
  };

  const handleSelectStore = (outlet: PosOutletItem) => {
    setSelectedStoreId(outlet.id);
    setActiveStoreRole(outlet.role);
    setActiveMenu("dashboard");
    setVisitedRootTabs(["dashboard"]);
    navHistoryRef.current = [];
    setIsTxDetailOpen(false);
    setHistoryViewState({ txId: null, receiptOpen: false });
    setCatalogInitialSubPage("list");
    setCategoriesFromDashboard(false);
    setProducts(INITIAL_POS_PRODUCTS);
    setCategories(INITIAL_POS_CATEGORIES);
    setStockMovements(INITIAL_STOCK_MOVEMENTS);
    // Hanya buat baris awal di SQLite jika toko belum ada agar metadata asli tidak tertimpa null
    void localDb.listStores().then((existingStores) => {
      if (existingStores.some((s) => s.id === outlet.id)) return;
      return localDb.upsertPulledStore({
        id: outlet.id,
        owner_id: currentUserId,
        name: outlet.name,
        address: null,
        phone: null,
        email: null,
        business_type: mapBusinessCategoryToDb("retail"),
        country: "Indonesia",
        province: null,
        city: null,
        is_public: false,
        invite_code: null,
        logo_url: outlet.logoUrl ?? null,
        settings: {},
        created_at: new Date().toISOString(),
        deleted_at: null,
      });
    });
    try {
      localStorage.setItem("tauri-pos-selected-store-id", outlet.id);
      localStorage.setItem("tauri-pos-active-outlet", outlet.name);
      localStorage.setItem("tauri-pos-active-store-role", outlet.role);
    } catch {
      // Abaikan error penyimpanan localStorage
    }
  };

  const handleOpenSelectStore = () => {
    setSelectedStoreId(null);
    try {
      localStorage.removeItem("tauri-pos-selected-store-id");
    } catch {
      // Abaikan error penyimpanan localStorage
    }
  };

  const handleLogout = () => {
    void signOutSupabase();
    setIsAuthenticated(false);
    setSelectedStoreId(null);
    setCurrentUserId(null);
    setAuthEmail("");
    setNeedsPasswordSetup(false);
    setAuthScreen("login");
    navHistoryRef.current = [];
    setActiveMenu("dashboard");
    setVisitedRootTabs(["dashboard"]);
    try {
      localStorage.removeItem("tauri-pos-authenticated");
      localStorage.removeItem("tauri-pos-selected-store-id");
      localStorage.removeItem("tauri-pos-needs-password-setup");
      localStorage.removeItem("tauri-pos-outlets");
      localStorage.removeItem("tauri-pos-active-outlet");
      localStorage.removeItem("tauri-pos-active-store-role");
    } catch {
      // Abaikan error penyimpanan localStorage
    }
  };

  // Cek session Supabase saat startup & pantau perubahan auth (termasuk SIGNED_OUT & Google OAuth)
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setCheckingSession(false);
      return;
    }

    let active = true;

    const applySession = (session: { user?: { id?: string; email?: string; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown>; identities?: unknown[] } } | null) => {
      if (!active) return;
      if (session?.user) {
        const userEmail = session.user.email ?? "";
        setCurrentUserId(session.user.id ?? null);
        const doneKey = `tauri-pos-password-setup-done:${userEmail.toLowerCase()}`;
        let needSetup = false;
        try {
          needSetup =
            userNeedsPasswordSetup(session.user as never) &&
            localStorage.getItem(doneKey) !== "true";
          localStorage.setItem("tauri-pos-authenticated", "true");
          localStorage.setItem("tauri-pos-auth-email", userEmail);
          if (needSetup) {
            localStorage.setItem("tauri-pos-needs-password-setup", "true");
          } else {
            localStorage.removeItem("tauri-pos-needs-password-setup");
          }
        } catch {
          needSetup = userNeedsPasswordSetup(session.user as never);
        }
        setAuthEmail(userEmail);
        setIsAuthenticated(true);
        setNeedsPasswordSetup(needSetup);
      } else {
        setIsAuthenticated(false);
        setNeedsPasswordSetup(false);
        try {
          localStorage.removeItem("tauri-pos-authenticated");
          localStorage.removeItem("tauri-pos-needs-password-setup");
        } catch {
          // Abaikan error penyimpanan localStorage
        }
      }
    };

    const isOnline = () =>
      typeof navigator === "undefined" || navigator.onLine !== false;

    const hasCachedAuth = () => {
      try {
        return localStorage.getItem("tauri-pos-authenticated") === "true";
      } catch {
        return false;
      }
    };

    const verifySession = () => {
      if (!isOnline()) {
        // Offline: jangan panggil getSession() karena autoRefreshToken bisa hang
        // di Android WebView saat mencoba refresh token yang kedaluwarsa.
        if (active) setCheckingSession(false);
        return;
      }

      let settled = false;
      const timeoutId = window.setTimeout(() => {
        if (settled || !active) return;
        settled = true;
        console.warn("[auth] Pemeriksaan sesi timeout, gunakan cache lokal.");
        setCheckingSession(false);
      }, 3500);

      void supabase.auth
        .getSession()
        .then(({ data, error }) => {
          if (settled || !active) return;
          settled = true;
          window.clearTimeout(timeoutId);
          if (error) {
            console.warn("[auth] Gagal memeriksa sesi:", error.message);
            return;
          }
          // Jangan logout paksa jika sedang offline / gagal koneksi dengan cache lokal aktif
          if (!data.session && !isOnline() && hasCachedAuth()) {
            return;
          }
          applySession(data.session);
        })
        .catch((err) => {
          if (settled || !active) return;
          settled = true;
          window.clearTimeout(timeoutId);
          console.warn("[auth] Error memeriksa sesi:", err);
        })
        .finally(() => {
          if (active) setCheckingSession(false);
        });
    };

    verifySession();

    const handleOnline = () => {
      verifySession();
    };
    window.addEventListener("online", handleOnline);

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "SIGNED_OUT") {
          setSelectedStoreId(null);
          setAuthScreen("login");
          try {
            localStorage.removeItem("tauri-pos-selected-store-id");
          } catch {
            // Abaikan error penyimpanan localStorage
          }
          applySession(null);
          return;
        }
        if (session?.user) {
          applySession(session);
        }
      }
    );

    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      listener.subscription.unsubscribe();
    };
  }, []);

  // Tangkap deep link callback OAuth Google di Tauri Desktop / Android
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    void import("@tauri-apps/plugin-deep-link")
      .then(async ({ getCurrent, onOpenUrl }) => {
        const startUrls = await getCurrent();
        if (startUrls && startUrls.length > 0) {
          for (const url of startUrls) {
            void handleOAuthDeepLinkUrl(url);
          }
        }
        return onOpenUrl((urls) => {
          for (const url of urls) {
            void handleOAuthDeepLinkUrl(url);
          }
        });
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => undefined);

    return () => {
      unlisten?.();
    };
  }, []);
const ROOT_TAB_IDS = new Set<PosMenuId>([
  "dashboard",
  "kasir",
  "transaksi",
  "menu",
]);

  const navHistoryRef = useRef<PosMenuId[]>([]);
  const [visitedRootTabs, setVisitedRootTabs] = useState<PosMenuId[]>([
    "dashboard",
  ]);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [isTxDetailOpen, setIsTxDetailOpen] = useState(false);
  const [historyViewState, setHistoryViewState] = useState<{
    txId: string | null;
    receiptOpen: boolean;
  }>({ txId: null, receiptOpen: false });

  const isRootTab = ROOT_TAB_IDS.has(activeMenu);
  const showFloatingBottomNav =
    isRootTab && !(activeMenu === "transaksi" && isTxDetailOpen);

  const pushBrowserHistory = (menu: PosMenuId) => {
    try {
      window.history.pushState({ zelloGuard: true, menu }, "");
    } catch {
      // Abaikan jika WebView membatasi history API
    }
  };

  const navigateTo = (nextId: PosMenuId) => {
    if (!canAccessMenu(normalizeUserRole(activeStoreRole), rolePermissions, nextId)) {
      toast.error(
        t(
          "Akses ditolak. Level akun Anda tidak memiliki izin membuka halaman ini.",
          "Access denied. Your account role does not have permission to open this page."
        )
      );
      return;
    }
    if (nextId === activeMenu) return;

    // Pola Flutter BottomNavigationBar:
    // - Berpindah ke salah satu dari 4 tab utama (Home/Kasir/Riwayat/Menu) mereset stack child.
    // - Membuka halaman child (di luar 4 tab utama) mem-push route ke stack riwayat.
    if (ROOT_TAB_IDS.has(nextId)) {
      navHistoryRef.current = [];
      setVisitedRootTabs((prev) =>
        prev.includes(nextId) ? prev : [...prev, nextId]
      );
      if (nextId !== "transaksi") {
        setIsTxDetailOpen(false);
      }
      if (activeMenu !== nextId) {
        pushBrowserHistory(nextId);
      }
      setActiveMenu(nextId);
      return;
    }

    navHistoryRef.current = [...navHistoryRef.current.slice(-29), activeMenu];
    pushBrowserHistory(nextId);
    setActiveMenu(nextId);
  };

  const goBack = () => {
    if (dispatchSubPageBack()) return;
    const stack = navHistoryRef.current;
    if (stack.length > 0) {
      const target = stack[stack.length - 1];
      navHistoryRef.current = stack.slice(0, -1);
      setActiveMenu(target === activeMenu ? "dashboard" : target);
      return;
    }
    if (activeMenu !== "dashboard") {
      setActiveMenu("dashboard");
    }
  };

  const handleGlobalBackRef = useRef<() => boolean>(() => false);
  handleGlobalBackRef.current = () => {
    const canExitApp = isAndroidNativeApp() || isTauriRuntime();
    // 1. Jika dialog konfirmasi keluar sedang terbuka, tutup saja
    if (exitConfirmOpen) {
      setExitConfirmOpen(false);
      return true;
    }
    // 2. Tutup dialog / drawer / sheet / menu yang sedang terbuka
    if (tryCloseOpenOverlay()) {
      return true;
    }
    // 3. Tutup sub-halaman aktif (Struk -> Detail -> List, Form Produk -> Katalog, dll.)
    if (dispatchSubPageBack()) {
      return true;
    }
    // 4. Alur Auth
    if (!isAuthenticated) {
      if (authScreen !== "login") {
        setAuthScreen("login");
        return true;
      }
      if (canExitApp) {
        setExitConfirmOpen(true);
        return true;
      }
      return false;
    }
    // 5. Setup password atau Pilih Toko (root screen)
    if (needsPasswordSetup || !selectedStoreId) {
      if (canExitApp) {
        setExitConfirmOpen(true);
        return true;
      }
      return false;
    }
    // 6. Kembali ke halaman sebelumnya di riwayat navigasi
    const stack = navHistoryRef.current;
    if (stack.length > 0) {
      const target = stack[stack.length - 1];
      navHistoryRef.current = stack.slice(0, -1);
      setActiveMenu(target === activeMenu ? "dashboard" : target);
      return true;
    }
    // 7. Jika bukan Dashboard, kembali ke Dashboard dulu
    if (activeMenu !== "dashboard") {
      setActiveMenu("dashboard");
      return true;
    }
    // 8. Sudah di Dashboard (root) -> tampilkan konfirmasi keluar (khusus Android/Tauri)
    if (canExitApp) {
      setExitConfirmOpen(true);
      return true;
    }
    return false;
  };

  useEffect(() => {
    // Daftarkan callback global untuk tombol Back native Android (MainActivity.kt)
    window.__zelloHandleBack = () => handleGlobalBackRef.current();

    const canExitApp = isAndroidNativeApp() || isTauriRuntime();
    const hasOAuthParams =
      window.location.hash.includes("access_token=") ||
      window.location.hash.includes("refresh_token=") ||
      window.location.search.includes("code=");

    // Siapkan entry sentinel pada History API agar tombol back native/WebView tidak langsung keluar
    try {
      if (canExitApp && !hasOAuthParams && !window.history.state?.zelloGuard) {
        window.history.replaceState({ zelloGuard: true, menu: "root" }, "");
        window.history.pushState({ zelloGuard: true, menu: "active" }, "");
      }
    } catch {
      // Abaikan
    }

    const onPopState = (event: PopStateEvent) => {
      // Abaikan popstate yang dipicu oleh perubahan hash/state non-guard (mis. callback OAuth Supabase)
      if (!event.state?.zelloGuard) {
        return;
      }
      const handled = handleGlobalBackRef.current();
      if (handled) {
        try {
          window.history.pushState({ zelloGuard: true, menu: "active" }, "");
        } catch {
          // Abaikan
        }
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      if (window.__zelloHandleBack) {
        delete window.__zelloHandleBack;
      }
    };
  }, []);

  const handleConfirmExit = () => {
    setExitConfirmOpen(false);
    if (exitNativeApp()) return;
    if (isTauriRuntime()) {
      void import("@tauri-apps/api/window")
        .then(({ getCurrentWindow }) => getCurrentWindow().close())
        .catch(() => {
          window.close();
        });
      return;
    }
    if (!isAndroidNativeApp()) {
      window.close();
    }
  };
  const [catalogInitialSubPage, setCatalogInitialSubPage] = useState<
    "list" | "categories"
  >("list");
  const [catalogSubPageKey, setCatalogSubPageKey] = useState(0);
  const [catalogSubPage, setCatalogSubPage] = useState<
    "list" | "product-form" | "categories"
  >("list");
  const [categoriesFromDashboard, setCategoriesFromDashboard] = useState(false);

  const openCatalogList = () => {
    setCategoriesFromDashboard(false);
    setCatalogInitialSubPage("list");
    setCatalogSubPageKey((k) => k + 1);
    navigateTo("katalog");
  };

  const openCatalogCategories = (fromDashboard = false) => {
    setCategoriesFromDashboard(fromDashboard);
    setCatalogInitialSubPage("categories");
    setCatalogSubPageKey((k) => k + 1);
    navigateTo("katalog");
  };
  const activeStoreKey = selectedStoreId ?? "default";
  const dbHydratedRef = useRef<string | null>(null);

  const [products, setProducts] = useState<PosProduct[]>(INITIAL_POS_PRODUCTS);
  const [categories, setCategories] = useState<PosCategory[]>(
    INITIAL_POS_CATEGORIES
  );
  const [stockMovements, setStockMovements] = useState<PosStockMovement[]>(
    INITIAL_STOCK_MOVEMENTS
  );
  const [syncQueue, setSyncQueue] = useState<PosSyncItem[]>(INITIAL_SYNC_QUEUE);
  const [storeSettings, setStoreSettings] = useState<PosStoreSettings>(() => {
    try {
      const saved = localStorage.getItem("tauri-pos-store-settings");
      if (saved) {
        return { ...DEFAULT_STORE_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {
      // Abaikan error pembacaan localStorage
    }
    return DEFAULT_STORE_SETTINGS;
  });

  const handleSaveStoreSettings = (next: PosStoreSettings) => {
    setStoreSettings(next);
    setActiveStoreLogoUrl(next.logo || null);
    void saveStoreSettingsToSupabase(activeStoreKey, next).then((res) => {
      if (res.error) {
        toast.error(
          t(
            `Gagal menyimpan informasi toko ke Supabase: ${res.error}`,
            `Failed to save store info to Supabase: ${res.error}`
          )
        );
      }
    });
    try {
      localStorage.setItem("tauri-pos-store-settings", JSON.stringify(next));
      if (next.storeName.trim()) {
        localStorage.setItem("tauri-pos-active-outlet", next.storeName.trim());
      }
    } catch {
      // Abaikan error penyimpanan localStorage
    }
  };
  const [hardwareSettings, setHardwareSettings] =
    useState<PosHardwareSettings>(() => {
      try {
        const saved = localStorage.getItem("tauri-pos-hardware-settings");
        if (saved) {
          return { ...DEFAULT_HARDWARE_SETTINGS, ...JSON.parse(saved) };
        }
      } catch {
        // Abaikan error pembacaan localStorage
      }
      return DEFAULT_HARDWARE_SETTINGS;
    });
  const [users, setUsers] = useState<PosUser[]>(INITIAL_POS_USERS);
  const [rolePermissions, setRolePermissions] = useState<RolePermissionsMap>(
    DEFAULT_ROLE_PERMISSIONS
  );

  // Hydrate seluruh state UI dari Database Lokal terisolasi per toko
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await localDb.init();
      const [dbProducts, dbCategories, dbStockHistory] = await Promise.all([
        localDb.listProducts(activeStoreKey),
        localDb.listCategories(activeStoreKey),
        localDb.listStockHistory(activeStoreKey),
      ]);
      if (cancelled) return;

      const catNameById = new Map(dbCategories.map((c) => [c.id, c.name]));

      if (dbProducts.length > 0) {
        setProducts(
          dbProducts.map((row) => {
            const resolved = row.category_id
              ? catNameById.get(row.category_id)
              : undefined;
            return mapDbProductToUi(
              resolved ? { ...row, category: resolved } : row
            );
          })
        );
      } else {
        setProducts(INITIAL_POS_PRODUCTS);
      }

      if (dbCategories.length > 0) {
        setCategories(dbCategories.map((c) => c.name));
      } else {
        setCategories(INITIAL_POS_CATEGORIES);
      }

      if (dbStockHistory.length > 0) {
        setStockMovements(dbStockHistory.map(mapDbStockHistoryToUi));
      } else {
        setStockMovements(INITIAL_STOCK_MOVEMENTS);
      }

      const sqlQueue = await localDb.listSyncQueue(activeStoreKey);
      setSyncQueue(sqlQueue.map(mapSyncQueueRowToUi));

      const loadedStaff = await loadStoreStaffFromLocal(activeStoreKey);
      const savedUsers = localDb.readStoreScopedJson<PosUser[]>(
        "ui_users",
        activeStoreKey
      );
      setUsers(
        loadedStaff.users.length > 0
          ? loadedStaff.users
          : (savedUsers ?? INITIAL_POS_USERS)
      );
      setActiveStoreInviteCode(loadedStaff.inviteCode);

      const savedPerms = localDb.readStoreScopedJson<RolePermissionsMap>(
        "ui_role_permissions",
        activeStoreKey
      );
      setRolePermissions(mergeRolePermissions(savedPerms));

      const loadedStoreSettings =
        await loadStoreSettingsFromLocal(activeStoreKey);
      if (cancelled) return;
      setStoreSettings(loadedStoreSettings);

      const savedHardware = localDb.readStoreScopedJson<PosHardwareSettings>(
        "hardware_settings",
        activeStoreKey
      );
      setHardwareSettings(
        savedHardware
          ? { ...DEFAULT_HARDWARE_SETTINGS, ...savedHardware }
          : DEFAULT_HARDWARE_SETTINGS
      );

      const loadedReceipt = await loadReceiptSettingsFromLocalStore(
        activeStoreKey
      );
      if (cancelled) return;
      setReceiptSettings(loadedReceipt.settings);
      setActiveStoreLogoUrl(loadedReceipt.storeLogoUrl);

      dbHydratedRef.current = activeStoreKey;
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStoreKey]);

  // Muat ulang antrean sync tunggal (SQLite sync_queue) setiap kali ada perubahan
  const reloadSyncQueue = async () => {
    const rows = await localDb.listSyncQueue(activeStoreKey);
    setSyncQueue(rows.map(mapSyncQueueRowToUi));
  };

  useEffect(() => {
    const handler = () => {
      void localDb.listSyncQueue(activeStoreKey).then((rows) => {
        setSyncQueue(rows.map(mapSyncQueueRowToUi));
      });
    };
    window.addEventListener("tauri-pos-sync-queue-changed", handler);
    return () => {
      window.removeEventListener("tauri-pos-sync-queue-changed", handler);
    };
  }, [activeStoreKey]);

  // Auto-persist perubahan state kategori lokal saja (produk & stok dipersist eksplisit lewat service
  // agar cashier_id, reference_id, dan antrean sync tidak rusak atau tertimpa).
  useEffect(() => {
    if (dbHydratedRef.current !== activeStoreKey) return;
    void localDb.replaceCategories(activeStoreKey, categories);
  }, [categories, activeStoreKey]);

  useEffect(() => {
    if (dbHydratedRef.current !== activeStoreKey) return;
    localDb.writeStoreScopedJson("ui_users", activeStoreKey, users);
  }, [users, activeStoreKey]);

  useEffect(() => {
    if (dbHydratedRef.current !== activeStoreKey) return;
    localDb.writeStoreScopedJson(
      "ui_role_permissions",
      activeStoreKey,
      rolePermissions
    );
  }, [rolePermissions, activeStoreKey]);

  const [syncRevision, setSyncRevision] = useState(0);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    if (!selectedStoreId || isManualRefreshing) return;
    setIsManualRefreshing(true);
    try {
      await runFullSync(selectedStoreId, { mode: "manual" });
      const [dbProducts, dbCategories, dbStock] = await Promise.all([
        localDb.listProducts(selectedStoreId),
        localDb.listCategories(selectedStoreId),
        localDb.listStockHistory(selectedStoreId),
      ]);
      const catNameById = new Map(dbCategories.map((c) => [c.id, c.name]));
      setProducts(
        dbProducts.map((row) => {
          const resolved = row.category_id
            ? catNameById.get(row.category_id)
            : undefined;
          return mapDbProductToUi(
            resolved ? { ...row, category: resolved } : row
          );
        })
      );
      setCategories(
        dbCategories.length > 0
          ? dbCategories.map((c) => c.name)
          : INITIAL_POS_CATEGORIES
      );
      setStockMovements(dbStock.map(mapDbStockHistoryToUi));
      const [loadedReceipt, loadedStaff, loadedStoreSettings] =
        await Promise.all([
          loadReceiptSettingsFromLocalStore(selectedStoreId),
          loadStoreStaffFromLocal(selectedStoreId),
          loadStoreSettingsFromLocal(selectedStoreId),
        ]);
      setReceiptSettings(loadedReceipt.settings);
      setActiveStoreLogoUrl(loadedReceipt.storeLogoUrl);
      setStoreSettings(loadedStoreSettings);
      if (loadedStaff.users.length > 0) setUsers(loadedStaff.users);
      setActiveStoreInviteCode(loadedStaff.inviteCode);
      setSyncRevision((v) => v + 1);
    } finally {
      setIsManualRefreshing(false);
    }
  };

  // Auto-sync background saat online & setiap 60 detik, lalu refresh state UI
  useEffect(() => {
    if (!isAuthenticated || !selectedStoreId) return;
    let active = true;
    const refreshFromLocalDb = async () => {
      const [
        dbProducts,
        dbCategories,
        dbStock,
        loadedReceipt,
        loadedStaff,
        loadedStoreSettings,
      ] = await Promise.all([
        localDb.listProducts(selectedStoreId),
        localDb.listCategories(selectedStoreId),
        localDb.listStockHistory(selectedStoreId),
        loadReceiptSettingsFromLocalStore(selectedStoreId),
        loadStoreStaffFromLocal(selectedStoreId),
        loadStoreSettingsFromLocal(selectedStoreId),
      ]);
      if (!active) return;
      setReceiptSettings(loadedReceipt.settings);
      setActiveStoreLogoUrl(loadedReceipt.storeLogoUrl);
      setStoreSettings(loadedStoreSettings);
      if (loadedStaff.users.length > 0) setUsers(loadedStaff.users);
      setActiveStoreInviteCode(loadedStaff.inviteCode);
      const catNameById = new Map(dbCategories.map((c) => [c.id, c.name]));
      setProducts(
        dbProducts.map((row) => {
          const resolved = row.category_id
            ? catNameById.get(row.category_id)
            : undefined;
          return mapDbProductToUi(
            resolved ? { ...row, category: resolved } : row
          );
        })
      );
      setCategories(
        dbCategories.length > 0
          ? dbCategories.map((c) => c.name)
          : INITIAL_POS_CATEGORIES
      );
      setStockMovements(dbStock.map(mapDbStockHistoryToUi));
      setSyncRevision((v) => v + 1);
    };

    setIsManualRefreshing(true);
    void localDb
      .init()
      .then(() => runFullSync(selectedStoreId, { mode: "auto" }))
      .then(() => {
        if (!active) return;
        return refreshFromLocalDb();
      })
      .finally(() => {
        if (active) setIsManualRefreshing(false);
      });

    const stopWatcher = startAutoSyncWatcher(
      () => selectedStoreId,
      180_000,
      (res) => {
        if (
          res.pulledProducts > 0 ||
          res.pulledCategories > 0 ||
          res.pulledTransactions > 0 ||
          res.pulledStockHistory > 0
        ) {
          void refreshFromLocalDb();
        }
      }
    );

    return () => {
      active = false;
      stopWatcher();
    };
  }, [isAuthenticated, selectedStoreId]);

  const handleSaveHardwareSettings = (next: PosHardwareSettings) => {
    setHardwareSettings(next);
    localDb.writeStoreScopedJson("hardware_settings", activeStoreKey, next);
  };

  const [activeStoreLogoUrl, setActiveStoreLogoUrl] = useState<string | null>(
    null
  );
  const [activeStoreInviteCode, setActiveStoreInviteCode] = useState<
    string | null
  >(null);
  const [receiptSettings, setReceiptSettings] = useState<PosReceiptSettings>(
    () => {
      try {
        const saved = localStorage.getItem("tauri-pos-receipt-settings");
        if (saved) {
          return { ...DEFAULT_RECEIPT_SETTINGS, ...JSON.parse(saved) };
        }
      } catch {
        // Abaikan error pembacaan localStorage
      }
      return DEFAULT_RECEIPT_SETTINGS;
    }
  );

  const handleSaveReceiptSettings = (next: PosReceiptSettings) => {
    setReceiptSettings(next);
    void saveReceiptSettingsToSupabase(activeStoreKey, next).then((res) => {
      if (res.error) {
        toast.error(
          t(
            `Gagal menyimpan struk ke Supabase: ${res.error}`,
            `Failed to save receipt settings to Supabase: ${res.error}`
          )
        );
      }
    });
  };

  const currentUserRole = normalizeUserRole(activeStoreRole);
  const canAccess = (menuId: PosMenuId) =>
    canAccessMenu(currentUserRole, rolePermissions, menuId);
  const subscriptionSummary = getStoreSubscriptionSummary(activeStoreKey);
  const hasFeature = (key: EntitlementKey) =>
    hasEntitlement(subscriptionSummary, key);
  const isMenuProLocked = (menuId: PosMenuId) =>
    !canAccessMenuBySubscription(subscriptionSummary, menuId);

  const lowStockCount = products.filter(
    (product) =>
      !product.archived &&
      !product.isInfiniteStock &&
      product.stock <= product.minStock
  ).length;
  const pendingSyncCount = syncQueue.filter(
    (item) => item.status !== "Tersinkron"
  ).length;

  const desktopUpdater = useDesktopUpdater();
  const autoUpdateCheckedRef = useRef(false);

  useEffect(() => {
    if (!desktopUpdater.isSupported || autoUpdateCheckedRef.current) return;
    autoUpdateCheckedRef.current = true;
    const timer = window.setTimeout(() => {
      void desktopUpdater.checkForUpdate({ silent: true });
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [desktopUpdater.isSupported, desktopUpdater.checkForUpdate]);

  useStoreHoursReminder({
    storeId: selectedStoreId,
    storeName: storeSettings.storeName,
    openTime: storeSettings.openTime,
    closeTime: storeSettings.closeTime,
    pendingSyncCount,
    enabled: Boolean(isAuthenticated && !needsPasswordSetup && selectedStoreId),
  });

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {checkingSession ? (
        <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-3 bg-white text-neutral-950 dark:bg-background dark:text-foreground">
          <div className="size-8 animate-spin rounded-full border-[3px] border-neutral-200 border-t-[#9AE600]" />
          <p className="text-[13px] font-medium text-neutral-500">
            {t("Memeriksa sesi...", "Checking session...")}
          </p>
        </div>
      ) : !isAuthenticated ? (
        <BouncingScrollContainer className="min-h-dvh">
          {authScreen === "login" ? (
            <PosLoginView
              onLogin={handleLogin}
              onGoRegister={() => setAuthScreen("register")}
              onGoForgotPassword={() => setAuthScreen("forgot")}
            />
          ) : authScreen === "register" ? (
            <PosRegisterView
              onRegister={handleLogin}
              onGoLogin={() => setAuthScreen("login")}
            />
          ) : (
            <PosForgotPasswordView
              onBackToLogin={() => setAuthScreen("login")}
            />
          )}
          <Toaster />
        </BouncingScrollContainer>
      ) : needsPasswordSetup ? (
        <BouncingScrollContainer className="min-h-dvh">
          <PosSetupPasswordView
            email={authEmail}
            onComplete={() => handleFinishPasswordSetup(true)}
            onBack={handleLogout}
          />
          <Toaster />
        </BouncingScrollContainer>
      ) : !selectedStoreId ? (
        <BouncingScrollContainer className="min-h-dvh">
          <PosSelectStoreView
            onSelectStore={handleSelectStore}
            onLogout={handleLogout}
          />
          <Toaster />
        </BouncingScrollContainer>
      ) : (
      <TooltipProvider>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar
          variant="inset"
          activeId={activeMenu}
          onSelect={navigateTo}
          storeId={selectedStoreId}
          storeName={storeSettings.storeName}
          catalogSubPage={catalogSubPage}
          canAccess={canAccess}
          isProLocked={isMenuProLocked}
          onOpenProducts={openCatalogList}
          onOpenCategories={() => openCatalogCategories(false)}
          onOpenSelectStore={handleOpenSelectStore}
          onSwitchStore={handleSelectStore}
          onLogout={handleLogout}
          appVersion={desktopUpdater.currentVersion}
          isDesktopUpdaterAvailable={desktopUpdater.isSupported}
          isCheckingUpdate={desktopUpdater.checking}
          onCheckForUpdate={() => void desktopUpdater.checkForUpdate()}
        />
        <SidebarInset>
          {(activeMenu === "dashboard" ||
            activeMenu === "kasir" ||
            activeMenu === "menu" ||
            (activeMenu === "transaksi" && !isTxDetailOpen)) && (
              <SiteHeader
                activeId={activeMenu}
                lowStockCount={lowStockCount}
                pendingSyncCount={pendingSyncCount}
                isRefreshing={isManualRefreshing}
                onRefresh={() => void handleManualRefresh()}
                onNavigate={navigateTo}
                onBack={goBack}
              />
            )}
          <PullToRefresh onRefresh={handleManualRefresh}>
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-2">
              <div
                className={
                  showFloatingBottomNav
                    ? activeMenu === "dashboard" ||
                      activeMenu === "kasir" ||
                      activeMenu === "menu" ||
                      (activeMenu === "transaksi" && !isTxDetailOpen)
                      ? "flex flex-col gap-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(6.75rem+env(safe-area-inset-bottom))] md:gap-6 md:py-6"
                      : "flex flex-col gap-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] md:gap-6 md:pb-6"
                    : "flex flex-col gap-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:gap-6 md:pb-6"
                }
              >
                <Suspense fallback={<ViewFallback />}>
                {/* Flutter IndexedStack keep-alive untuk 4 tab utama (perpindahan tab instan 0 ms) */}
                {visitedRootTabs.includes("dashboard") && (
                  <div className={activeMenu === "dashboard" ? "block" : "hidden"}>
                    <PosDashboardView
                      key={`dash-${activeStoreKey}-${syncRevision}`}
                      products={products}
                      storeId={activeStoreKey}
                      canAccess={canAccess}
                      isProLocked={isMenuProLocked}
                      hasFullRange={hasFeature("full_dashboard_range")}
                      onNavigate={navigateTo}
                      onOpenProducts={openCatalogList}
                      onOpenCategories={() => openCatalogCategories(true)}
                    />
                  </div>
                )}
                {visitedRootTabs.includes("kasir") && canAccess("kasir") && (
                  <div className={activeMenu === "kasir" ? "block" : "hidden"}>
                    <PosCashierView
                      isActive={activeMenu === "kasir"}
                      hasUnlimitedTransactions={hasFeature("unlimited_transactions")}
                      onOpenSubscription={() => navigateTo("langganan")}
                      onViewTransactions={(txId) => {
                        if (txId) {
                          setHistoryViewState({ txId, receiptOpen: false });
                        }
                        navigateTo("transaksi");
                      }}
                      products={products}
                      setProducts={setProducts}
                      categories={categories}
                      storeId={activeStoreKey}
                      storeSettings={storeSettings}
                      hardware={hardwareSettings}
                      currentUserId={currentUserId}
                      onStockSale={(movements) => {
                        setStockMovements((prev) => [...movements, ...prev]);
                        for (const m of movements) {
                          void localDb.recordStockHistoryLocalOnly({
                            id: m.id,
                            store_id: activeStoreKey,
                            product_id: m.productId || null,
                            product_name: m.productName,
                            change_type: mapUiStockTypeToDb(m.type),
                            quantity_change: m.delta,
                            old_stock: m.beforeStock,
                            new_stock: m.afterStock,
                            reference_id: null,
                            cashier_id: currentUserId,
                            created_at: m.timestamp,
                          });
                        }
                      }}
                      onTransactionSaved={(tx, items) => {
                        void localDb.saveTransactionAtomic(tx, items).then(() => {
                          void reloadSyncQueue();
                        });
                        // Perbarui stok produk terbaru di SQLite tanpa enqueue ulang (sudah dipotong di RPC)
                        for (const item of items) {
                          if (!item.product_id) continue;
                          const existing = products.find((p) => p.id === item.product_id);
                          if (!existing || existing.isInfiniteStock) continue;
                          const nextStock = existing.stock - item.quantity;
                          void localDb.upsertPulledProduct(
                            mapUiProductToDb(
                              { ...existing, stock: nextStock },
                              activeStoreKey
                            ) as never
                          );
                        }
                      }}
                    />
                  </div>
                )}
                {visitedRootTabs.includes("transaksi") && canAccess("transaksi") && (
                  <div className={activeMenu === "transaksi" ? "block" : "hidden"}>
                    <PosHistoryView
                      key={`hist-${activeStoreKey}-${syncRevision}`}
                      isActive={activeMenu === "transaksi"}
                      products={products}
                      setProducts={setProducts}
                      users={users}
                      storeId={activeStoreKey}
                      storeName={storeSettings.storeName}
                      storeLogoUrl={activeStoreLogoUrl}
                      receiptSettings={receiptSettings}
                      hardware={hardwareSettings}
                      hasFullHistory={hasFeature("full_history")}
                      onOpenSubscription={() => navigateTo("langganan")}
                      onSaveHardware={handleSaveHardwareSettings}
                      onOpenPrinter={() => navigateTo("perangkat")}
                      onOpenReceipt={() => navigateTo("struk")}
                      onDetailModeChange={setIsTxDetailOpen}
                      initialTxId={historyViewState.txId}
                      initialReceiptOpen={historyViewState.receiptOpen}
                      onViewStateChange={(txId, receiptOpen) =>
                        setHistoryViewState((prev) =>
                          prev.txId === txId && prev.receiptOpen === receiptOpen
                            ? prev
                            : { txId, receiptOpen }
                        )
                      }
                    />
                  </div>
                )}
                {visitedRootTabs.includes("menu") && (
                  <div className={activeMenu === "menu" ? "block" : "hidden"}>
                    <PosMenuView
                      storeName={storeSettings.storeName}
                      storeLogoUrl={activeStoreLogoUrl}
                      canAccess={canAccess}
                      isProLocked={isMenuProLocked}
                      onNavigate={navigateTo}
                      onSwitchStore={handleSelectStore}
                      onLogout={handleLogout}
                      appVersion={desktopUpdater.currentVersion}
                      isDesktopUpdaterAvailable={desktopUpdater.isSupported}
                      isCheckingUpdate={desktopUpdater.checking}
                      onCheckForUpdate={() => void desktopUpdater.checkForUpdate()}
                    />
                  </div>
                )}

                {!canAccess(activeMenu) ? (
                  <PosAccessDenied
                    menuId={activeMenu}
                    role={currentUserRole}
                    onGoHome={() => navigateTo("dashboard")}
                  />
                ) : isMenuProLocked(activeMenu) ? (
                  <PosProGate
                    menuId={activeMenu}
                    planName={subscriptionSummary.planName}
                    isExpired={subscriptionSummary.isExpired}
                    onUpgrade={() => navigateTo("langganan")}
                    onGoHome={() => navigateTo("dashboard")}
                  />
                ) : activeMenu === "katalog" ? (
                  <PosCatalogView
                    storeId={selectedStoreId}
                    products={products}
                    setProducts={setProducts}
                    categories={categories}
                    setCategories={setCategories}
                    hasUnlimitedProducts={hasFeature("unlimited_products")}
                    onOpenSubscription={() => navigateTo("langganan")}
                    onBack={goBack}
                    onCategoriesBack={
                      categoriesFromDashboard
                        ? () => {
                            setCategoriesFromDashboard(false);
                            goBack();
                          }
                        : undefined
                    }
                    initialSubPage={catalogInitialSubPage}
                    subPageKey={catalogSubPageKey}
                    onSubPageChange={setCatalogSubPage}
                  />
                ) : activeMenu === "stok" ? (
                  <PosStockView
                    products={products}
                    setProducts={setProducts}
                    stockMovements={stockMovements}
                    setStockMovements={setStockMovements}
                    storeId={activeStoreKey}
                    currentUserId={currentUserId}
                    onBack={goBack}
                    onOpenHistory={() => navigateTo("mutasi")}
                  />
                ) : activeMenu === "mutasi" ? (
                  <PosStockMutationView
                    products={products}
                    setProducts={setProducts}
                    stockMovements={stockMovements}
                    setStockMovements={setStockMovements}
                    canExportCsv={hasFeature("stock_mutation_export")}
                    onOpenSubscription={() => navigateTo("langganan")}
                    onBack={goBack}
                  />
                ) : activeMenu === "laporan" ? (
                  <PosReportsView
                    key={`rep-${activeStoreKey}-${syncRevision}`}
                    products={products}
                    stockMovements={stockMovements}
                    storeId={activeStoreKey}
                    onBack={goBack}
                  />
                ) : activeMenu === "sync" ? (
                  <PosSyncView
                    syncQueue={syncQueue}
                    onReloadQueue={reloadSyncQueue}
                    storeId={activeStoreKey}
                    onBack={goBack}
                  />
                ) : activeMenu === "perangkat" ? (
                  <PosHardwareView
                    hardware={hardwareSettings}
                    onSaveHardware={handleSaveHardwareSettings}
                    onOpenReceipt={() => navigateTo("struk")}
                    onBack={goBack}
                  />
                ) : activeMenu === "pengguna" ? (
                  <PosUsersView
                    storeId={selectedStoreId}
                    inviteCode={activeStoreInviteCode}
                    onInviteCodeChange={setActiveStoreInviteCode}
                    currentUserId={currentUserId}
                    currentUserEmail={authEmail}
                    currentUserRole={activeStoreRole}
                    users={users}
                    setUsers={setUsers}
                    permissions={rolePermissions}
                    setPermissions={setRolePermissions}
                    canUseMultiStaff={hasFeature("multi_staff")}
                    onOpenSubscription={() => navigateTo("langganan")}
                    onOpenPerformance={() => navigateTo("kinerja-staf")}
                    onBack={goBack}
                  />
                ) : activeMenu === "kinerja-staf" ? (
                  <PosStaffPerformanceView
                    users={users}
                    storeId={activeStoreKey}
                    onBack={goBack}
                  />
                ) : activeMenu === "langganan" ? (
                  <PosSubscriptionView
                    storeId={activeStoreKey}
                    onBack={goBack}
                  />
                ) : activeMenu === "pengingat" ? (
                  <PosRemindersView storeId={activeStoreKey} onBack={goBack} />
                ) : activeMenu === "broadcast" ? (
                  <PosBroadcastView
                    storeId={activeStoreKey}
                    onBack={goBack}
                  />
                ) : activeMenu === "akun" ? (
                  <PosAccountView
                    onBack={goBack}
                    onAccountDeleted={handleLogout}
                  />
                ) : activeMenu === "notifikasi" ? (
                  <PosNotificationsView
                    products={products}
                    storeId={activeStoreKey}
                    pendingSyncCount={pendingSyncCount}
                    onBack={goBack}
                    onNavigate={navigateTo}
                  />
                ) : activeMenu === "struk" ? (
                  <PosReceiptView
                    settings={receiptSettings}
                    onSaveSettings={handleSaveReceiptSettings}
                    hardware={hardwareSettings}
                    onSaveHardware={handleSaveHardwareSettings}
                    storeId={activeStoreKey}
                    storeLogoUrl={activeStoreLogoUrl}
                    onOpenPrinter={() => navigateTo("perangkat")}
                    onOpenSubscription={() => navigateTo("langganan")}
                    onBack={goBack}
                  />
                ) : activeMenu === "profil" ? (
                  <PosProfileView
                    role={activeStoreRole}
                    onBack={goBack}
                  />
                ) : activeMenu === "pengaturan" ? (
                  <PosSettingsView
                    storeId={selectedStoreId}
                    settings={storeSettings}
                    onSaveSettings={handleSaveStoreSettings}
                    onStoreDeleted={() => {
                      setSelectedStoreId(null);
                      try {
                        localStorage.removeItem("tauri-pos-selected-store-id");
                        localStorage.removeItem("tauri-pos-outlets");
                      } catch {
                        // Abaikan
                      }
                    }}
                    onBack={goBack}
                  />
                ) : !ROOT_TAB_IDS.has(activeMenu) ? (
                  <PosModulePlaceholder menuId={activeMenu} />
                ) : null}
                </Suspense>
              </div>
            </div>
          </div>
          </PullToRefresh>
        </SidebarInset>
        {showFloatingBottomNav && (
          <MobileBottomNav
            activeId={activeMenu}
            onSelect={navigateTo}
            canAccess={canAccess}
          />
        )}
      </SidebarProvider>
      <Toaster />
    </TooltipProvider>
      )}
      <Drawer open={exitConfirmOpen} onOpenChange={setExitConfirmOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-[18px] font-extrabold tracking-tight">
              {t("Keluar dari ZelloPOS?", "Exit ZelloPOS?")}
            </DrawerTitle>
            <DrawerDescription className="text-[13.5px] leading-relaxed">
              {t(
                "Apakah Anda yakin ingin keluar dari aplikasi? Data transaksi yang belum tersinkron tetap tersimpan aman di perangkat.",
                "Are you sure you want to exit the app? Unsynced transaction data remains safely stored on this device."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="grid grid-cols-2 gap-2.5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExitConfirmOpen(false)}
              className="h-11 rounded-[14px] font-bold"
            >
              {t("Batal", "Cancel")}
            </Button>
            <Button
              type="button"
              onClick={handleConfirmExit}
              className="h-11 rounded-[14px] bg-red-600 font-bold text-white hover:bg-red-700"
            >
              {t("Keluar", "Exit")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <AppUpdateDialog controller={desktopUpdater} />
    </ThemeProvider>
  );
}

export default App;
