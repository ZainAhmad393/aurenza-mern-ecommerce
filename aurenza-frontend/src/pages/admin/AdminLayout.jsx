import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ATELIER_EASE } from '../../utils/motionPresets';

const PRIMARY_NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: '📊', exact: true },
  { to: '/admin/products', label: 'Products', icon: '💍' },
  { to: '/admin/orders', label: 'Orders', icon: '📦' },
  { to: '/admin/customers', label: 'Customers & Offers', icon: '👥' },
  { to: '/admin/operations?tab=coupons', label: 'Coupons', icon: '🏷️', matchTab: 'coupons' },
  { to: '/admin/operations?tab=reviews', label: 'Reviews', icon: '⭐', matchTab: 'reviews' },
  { to: '/admin/hero', label: 'Banners', icon: '🖼️' },
  { to: '/admin/operations?tab=settings', label: 'Studio Controls', icon: '⚙️', matchTab: 'settings' },
];

const SECONDARY_NAV = [
  { to: '/admin/categories', label: 'Categories', icon: '📂' },
  { to: '/admin/inventory', label: 'Inventory', icon: '📋' },
  { to: '/admin/operations?tab=emails', label: 'Email Outbox', icon: '✉️', matchTab: 'emails' },
  { to: '/admin/operations?tab=security', label: 'Security', icon: '🛡️', matchTab: 'security' },
  { to: '/admin/operations', label: 'All Ops', icon: '🛠️' },
];

const ROUTE_TITLES = {
  '/admin/dashboard': 'Atelier Overview',
  '/admin/products': 'Products & Stock',
  '/admin/orders': 'Order Fulfillment',
  '/admin/customers': 'Customers, Offers & Subscribers',
  '/admin/hero': 'Homepage Banners & Hero',
  '/admin/categories': 'Collection Categories',
  '/admin/inventory': 'Inventory & Adjustments',
  '/admin/operations': 'Store Operations',
};

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const { adminTheme, toggleAdminTheme } = useTheme();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  const searchTab = useMemo(() => new URLSearchParams(search).get('tab') || '', [search]);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/ops/notifications', { params: { limit: 15 } });
      const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setNotifications(list);
    } catch {
      // silent if staff lacks orders.read
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, pathname]);

  useEffect(() => {
    setMobileNavOpen(false);
    setNotifOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    const onOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleNotificationClick = async (n) => {
    setNotifOpen(false);
    if (!n.isRead && n._id) {
      setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      api.put(`/admin/ops/notifications/${n._id}/read`).catch(() => {});
    }
    navigate(n.link && n.link.startsWith('/') ? n.link : '/admin/orders');
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
    try {
      await api.put('/admin/ops/notifications/read-all');
      toast.success('All admin alerts marked read');
    } catch {
      // silent
    }
  };

  const currentTitle = useMemo(() => {
    if (pathname === '/admin/operations' && searchTab) {
      const map = {
        coupons: 'Promotions & Coupons',
        reviews: 'Review Moderation',
        settings: 'Storefront Studio Controls',
        payments: 'Payment Verification',
        content: 'Storefront Content',
        analytics: 'Sales Analytics',
        staff: 'Staff & RBAC',
        emails: 'Email Dispatch Outbox',
        security: 'Security & Sessions',
        notifications: 'Admin Alerts',
      };
      if (map[searchTab]) return map[searchTab];
    }
    return ROUTE_TITLES[pathname] || 'AURENZA Admin';
  }, [pathname, searchTab]);

  const isNavItemActive = (item, routerActive) => {
    if (item.matchTab) {
      return pathname === '/admin/operations' && searchTab === item.matchTab;
    }
    if (item.to === '/admin/operations') {
      return (
        pathname === '/admin/operations' &&
        !['coupons', 'reviews', 'settings', 'emails', 'security'].includes(searchTab)
      );
    }
    return routerActive;
  };

  return (
    <div className="admin-shell min-h-screen flex flex-col md:flex-row" data-admin-theme={adminTheme}>
      {/* Mobile Admin Topbar */}
      <header className="admin-mobile-bar md:hidden no-print">
        <Link to="/admin/dashboard" className="font-display text-lg tracking-[0.18em]">
          AURENZA <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--champagne)] ml-1">Admin</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/operations?tab=notifications"
            aria-label={`Admin alerts, ${unreadCount} unread`}
            className="admin-mobile-toggle relative"
          >
            🔔{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </Link>
          <button
            type="button"
            onClick={toggleAdminTheme}
            aria-label={adminTheme === 'dark' ? 'Switch admin to light mode' : 'Switch admin to dark mode'}
            className="admin-mobile-toggle"
          >
            {adminTheme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-label={mobileNavOpen ? 'Close admin menu' : 'Open admin menu'}
            className="admin-mobile-toggle"
          >
            {mobileNavOpen ? '✕ Close' : '☰ Menu'}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          className="admin-mobile-drawer md:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
        >
          <div className="flex items-center justify-between pb-4 mb-4 border-b hairline-rule-light">
            <span className="text-xs uppercase tracking-[0.18em] text-[var(--champagne)]">
              ✨ AURENZA Studio
            </span>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="admin-mobile-toggle"
            >
              ✕ Close
            </button>
          </div>
          <nav className="flex flex-col gap-1.5 flex-1">
            {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `admin-nav-link ${isNavItemActive(item, isActive) ? 'is-active' : ''}`
                }
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="pt-4 mt-4 border-t hairline-rule-light flex flex-col gap-2">
            <Link to="/" className="admin-nav-link">
              <span>🛍️ View Storefront →</span>
            </Link>
            <button
              type="button"
              onClick={logout}
              className="admin-nav-link text-left cursor-pointer"
            >
              <span>🚪 Log out</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`admin-sidebar ${collapsed ? 'w-[82px] px-3 py-6' : 'w-64 p-5'} hidden md:flex flex-col shrink-0 no-print`}
      >
        <div className="flex items-center justify-between gap-2 mb-7">
          {!collapsed && (
            <Link to="/admin/dashboard" className="min-w-0">
              <p className="font-display text-xl tracking-[0.2em] text-[var(--ivory)] truncate">
                AURENZA ✨
              </p>
              <span className="text-[10.5px] uppercase tracking-[0.2em] text-[var(--champagne)] block mt-0.5">
                Studio SaaS
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-8 h-8 rounded-full border border-[color-mix(in_srgb,var(--champagne)_40%,transparent)] flex items-center justify-center text-xs text-[var(--champagne)] hover:bg-[color-mix(in_srgb,var(--ivory)_12%,transparent)] cursor-pointer shrink-0 mx-auto md:mx-0"
          >
            {collapsed ? '→' : '←'}
          </button>
        </div>

        <nav className="flex flex-col gap-1 flex-1" aria-label="Primary admin navigation">
          {PRIMARY_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) =>
                `admin-nav-link ${collapsed ? 'justify-center px-0' : ''} ${
                  isNavItemActive(item, isActive) ? 'is-active' : ''
                }`
              }
            >
              <span aria-hidden="true" className="text-base">{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}

          <div className="my-3 border-t border-[color-mix(in_srgb,var(--champagne)_18%,transparent)]" />

          {SECONDARY_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) =>
                `admin-nav-link ${collapsed ? 'justify-center px-0' : ''} ${
                  isNavItemActive(item, isActive) ? 'is-active' : ''
                }`
              }
            >
              <span aria-hidden="true" className="text-base">{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="pt-4 mt-4 border-t border-[color-mix(in_srgb,var(--champagne)_20%,transparent)] flex flex-col gap-1">
          <Link
            to="/"
            title="View Storefront"
            className={`admin-nav-link ${collapsed ? 'justify-center px-0' : ''}`}
          >
            <span aria-hidden="true">🛍️</span>
            {!collapsed && <span>Storefront →</span>}
          </Link>
          <button
            type="button"
            onClick={logout}
            title="Log out"
            className={`admin-nav-link text-left cursor-pointer ${collapsed ? 'justify-center px-0' : ''}`}
          >
            <span aria-hidden="true">🚪</span>
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area + Sticky Topbar */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="admin-topbar hidden md:flex no-print">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs uppercase tracking-[0.18em] text-[var(--rose-gold)] font-semibold">
              ✨ AURENZA Admin
            </span>
            <span className="opacity-40">/</span>
            <span className="font-display text-lg truncate">{currentTitle}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="catalogue-badge-brass">💵 Currency: PKR Only</span>

            <div ref={notifRef} className="atelier-account-wrap">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) loadNotifications();
                }}
                aria-label={`Admin notifications, ${unreadCount} unread`}
                aria-expanded={notifOpen}
                className="btn-outline px-3 py-1.5 min-h-[38px] relative"
              >
                <span aria-hidden="true">🔔</span>
                {unreadCount > 0 && (
                  <span className="atelier-notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: ATELIER_EASE }}
                    className="atelier-notif-popover"
                    role="region"
                    aria-label="Admin alert feed"
                  >
                    <div className="atelier-account-header flex items-center justify-between gap-2">
                      <span className="font-medium">Studio Alerts ({unreadCount} new)</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[11px] uppercase tracking-[0.12em] underline text-[var(--emerald)] bg-transparent border-0 cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y hairline-rule">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-xs ink-muted text-center">No studio alerts yet.</p>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => handleNotificationClick(n)}
                            className={`w-full text-left px-4 py-3 text-xs transition-colors bg-transparent border-0 cursor-pointer hover:bg-[var(--blush)] ${
                              !n.isRead ? 'bg-[color-mix(in_srgb,var(--blush)_45%,var(--ivory))]' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-[var(--espresso)]">
                                {n.type === 'order'
                                  ? '📦 '
                                  : n.type === 'promotion'
                                  ? '💌 '
                                  : '🔔 '}
                                {n.title}
                              </span>
                              {!n.isRead && (
                                <span className="w-2 h-2 rounded-full bg-[var(--rose-gold)] shrink-0 mt-1" />
                              )}
                            </div>
                            <p className="ink-soft mt-1 leading-relaxed line-clamp-2">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                    <div className="p-2.5 border-t hairline-rule text-center">
                      <Link
                        to="/admin/operations?tab=notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[var(--emerald)] hover:underline"
                      >
                        Open Notification Log →
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link to="/admin/products?new=1" className="btn-primary py-2 px-4 min-h-[38px]">
              ✨ + Add Product
            </Link>
            <button
              type="button"
              onClick={toggleAdminTheme}
              aria-label={adminTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="btn-outline px-3.5 py-1.5 min-h-[38px]"
            >
              {adminTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
            </button>
            {user?.name && (
              <span className="text-xs ink-muted pl-2 border-l hairline-rule">
                👤 {user.name}
              </span>
            )}
          </div>
        </div>

        <main className="flex-1 min-w-0 p-5 md:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
