import { useState, useEffect } from 'react';
import { useAuth, AuthProvider } from './contexts/AuthContext.js';
import { CustomerAuthProvider } from './contexts/CustomerAuthContext.js';
import { CartProvider } from './contexts/CartContext.js';
import { CustomerMenuPage } from './pages/customer/CustomerMenuPage.js';
import { CheckoutPage } from './pages/customer/CheckoutPage.js';
import { OrderTrackingPage } from './pages/customer/OrderTrackingPage.js';
import { AdminLoginPage } from './pages/admin/AdminLoginPage.js';
import { ManagerLoginPage } from './pages/admin/ManagerLoginPage.js';
import { StaffLoginPage } from './pages/admin/StaffLoginPage.js';
import { AdminSidebar } from './components/admin/AdminSidebar.js';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage.js';
import { AdminHistoryPage } from './pages/admin/AdminHistoryPage.js';
import { AdminMenuPage } from './pages/admin/AdminMenuPage.js';
import { AdminTablesPage } from './pages/admin/AdminTablesPage.js';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage.js';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage.js';
import { StaffManagementPage } from './pages/admin/StaffManagementPage.js';
import { ErrorBoundary } from './components/common/ErrorBoundary.js';
import { DemoHubPage } from './pages/DemoHubPage.js';
import { HomePage } from './pages/site/HomePage.js';
import { CafeMenuPage } from './pages/site/CafeMenuPage.js';

// Staff-accessible default tabs; manager default matches existing UX
const STAFF_DEFAULT_TAB = 'live-orders';
const MANAGER_DEFAULT_TAB = 'live-orders';

function AppContent() {
  const { user, loading: authLoading, isManager, isStaff, isDemo } = useAuth();

  // Simple client-side path parsing
  const [currentPath, setCurrentPath] = useState<string>(window.location.pathname);
  const [adminTab, setAdminTab] = useState<string>(MANAGER_DEFAULT_TAB);

  // Listen to popstate for browser back/forward
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path: string) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo(0, 0);
  };

  // Route: /menu/:slug/t/:tableToken
  const menuMatch = currentPath.match(/^\/menu\/([^\/]+)\/t\/([^\/]+)/);
  if (menuMatch) {
    const restaurantSlug = menuMatch[1];
    const tableToken = menuMatch[2];
    return (
      <CustomerMenuPage
        restaurantSlug={restaurantSlug}
        tableToken={tableToken}
        onNavigateToCheckout={() => navigate(`/menu/${restaurantSlug}/checkout?t=${tableToken}`)}
        onNavigateToOrder={(orderToken) => navigate(`/order/${orderToken}`)}
      />
    );
  }

  // Route: /menu/:slug/checkout
  const checkoutMatch = currentPath.match(/^\/menu\/([^\/]+)\/checkout/);
  if (checkoutMatch) {
    const restaurantSlug = checkoutMatch[1];
    const params = new URLSearchParams(window.location.search);
    const tableToken = params.get('t') || '';
    return (
      <CheckoutPage
        restaurantSlug={restaurantSlug}
        tableToken={tableToken}
        onBackToMenu={() => navigate(`/menu/${restaurantSlug}/t/${tableToken}`)}
        onOrderSuccess={(orderToken) => navigate(`/order/${orderToken}`)}
      />
    );
  }

  // Route: /order/:orderToken
  const orderMatch = currentPath.match(/^\/order\/([^\/]+)/);
  if (orderMatch) {
    const orderToken = orderMatch[1];
    return (
      <OrderTrackingPage
        orderToken={orderToken}
        onNavigateToOrder={(tok) => navigate(`/order/${tok}`)}
        onOrderMore={(slug, tableToken) => {
          const token = tableToken || sessionStorage.getItem(`tbl_token_${slug}`) || 'tbl_q7r8s9t0';
          navigate(`/menu/${slug}/t/${token}`);
        }}
      />
    );
  }

  // ── ADMIN ROUTES ──────────────────────────────────────────────────────────────

  // Route: /admin/manager/login
  if (currentPath === '/admin/manager/login') {
    if (authLoading) return <AuthLoadingScreen />;
    // If already logged in as manager, redirect to dashboard
    if (user && isManager) {
      navigate('/admin');
      return null;
    }
    // If already logged in as staff, redirect to staff dashboard
    if (user && isStaff) {
      navigate('/admin');
      return null;
    }
    return <ManagerLoginPage onNavigate={navigate} />;
  }

  // Route: /admin/staff/login
  if (currentPath === '/admin/staff/login') {
    if (authLoading) return <AuthLoadingScreen />;
    if (user) {
      navigate('/admin');
      return null;
    }
    return <StaffLoginPage onNavigate={navigate} />;
  }

  // Route: /admin or /admin/* (catch-all admin section)
  if (currentPath.startsWith('/admin')) {
    if (authLoading) return <AuthLoadingScreen />;

    if (!user) {
      return <AdminLoginPage onNavigate={navigate} />;
    }

    // Guard: staff can access live orders, order history, and dish availability
    const staffAllowedTabs = ['live-orders', 'order-history', 'menu'];
    const effectiveTab = (isStaff && !staffAllowedTabs.includes(adminTab))
      ? STAFF_DEFAULT_TAB
      : adminTab;

    const handleSelectTab = (tab: string) => {
      // Enforce tab-level guard on frontend (backend enforces at API level)
      if (isStaff && !staffAllowedTabs.includes(tab)) {
        return; // silently ignore — sidebar won't show unauthorized tabs for staff
      }
      setAdminTab(tab);
    };

    return (
      <div className="min-h-screen relative bg-gray-50">
        <AdminSidebar
          currentTab={effectiveTab}
          onSelectTab={handleSelectTab}
        />
        <div className="w-full min-w-0 overflow-y-auto pl-14 sm:pl-16 pr-4 sm:pr-6 py-3">
          {isDemo && (
            <p role="status" className="rounded-xl border border-[#6492b3]/40 bg-[#e8eff4] px-4 py-2.5 text-sm text-[#3a3530]">
              <strong>View-only demo.</strong> Nothing can be changed here, and customer names and notes are hidden.
            </p>
          )}
          {effectiveTab === 'live-orders' && <AdminOrdersPage />}
          {effectiveTab === 'order-history' && <AdminHistoryPage />}
          {/* Menu / Dish Availability tab is accessible to both manager and staff */}
          {effectiveTab === 'menu' && <AdminMenuPage />}
          {(isManager || isDemo) && effectiveTab === 'analytics' && <AdminAnalyticsPage />}
          {/* Manager-only tabs */}
          {isManager && effectiveTab === 'tables' && <AdminTablesPage />}
          {isManager && effectiveTab === 'staff' && <StaffManagementPage />}
          {isManager && effectiveTab === 'settings' && <AdminSettingsPage />}
        </div>
      </div>
    );
  }

  // Route: /demo — test logins and table links, not linked from the café site
  if (currentPath === '/demo') {
    return <DemoHubPage onNavigate={navigate} />;
  }

  // ── CAFÉ WEBSITE ──────────────────────────────────────────────────────────────
  if (/^\/menu\/?$/.test(currentPath)) {
    return <CafeMenuPage />;
  }
  return <HomePage />;
}

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#1c1917] text-white">
      <p className="text-xs font-semibold text-stone-400">Authenticating session...</p>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CustomerAuthProvider>
          <CartProvider>
            <AppContent />
          </CartProvider>
        </CustomerAuthProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;


