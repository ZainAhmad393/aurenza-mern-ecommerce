import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  ClipboardList,
  Folder,
  Gem,
  Image,
  LogOut,
  Mail,
  Menu,
  Moon,
  Package,
  Palette,
  Plus,
  Settings,
  Shield,
  Star,
  Store,
  Sun,
  Tag,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ATELIER_EASE } from '../../utils/motionPresets';

const PRIMARY_NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: BarChart3, exact: true },
  { to: '/admin/products', label: 'Products', icon: Gem },
  { to: '/admin/orders', label: 'Orders', icon: Package },
  { to: '/admin/customers', label: 'Customers & Offers', icon: Users },
  { to: '/admin/operations?tab=coupons', label: 'Coupons', icon: Tag, matchTab: 'coupons' },
  { to: '/admin/operations?tab=reviews', label: 'Reviews', icon: Star, matchTab: 'reviews' },
  { to: '/admin/hero', label: 'Banners', icon: Image },
  { to: '/admin/design', label: 'Design Studio', icon: Palette },
  { to: '/admin/operations?tab=settings', label: 'Studio Controls', icon: Settings, matchTab: 'settings' },
];

const SECONDARY_NAV = [
  { to: '/admin/categories', label: 'Categories', icon: Folder },
  { to: '/admin/inventory', label: 'Inventory', icon: ClipboardList },
  { to: '/admin/operations?tab=emails', label: 'Email Outbox', icon: Mail, matchTab: 'emails' },
  { to: '/admin/operations?tab=security', label: 'Security', icon: Shield, matchTab: 'security' },
  { to: '/admin/operations', label: 'All Ops', icon: Wrench },
];

const ROUTE_TITLES = {
  '/admin/dashboard': 'Atelier Overview',
  '/admin/products': 'Products & Stock',
  '/admin/orders': 'Order Fulfillment',
  '/admin/customers': 'Customers, Offers & Subscribers',
  '/admin/hero': 'Homepage Banners & Hero',
  '/admin/design': 'Design Studio',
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
        <Link to="/admin/dashboard" className="font-display text-lg tracking-wide">
          AURENZA <span className="text-xs text-[var(--color-accent-on-dark)] ml-1 font-sans">Admin</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/operations?tab=notifications"
            aria-label={`Admin alerts, ${unreadCount} unread`}
            className="admin-mobile-toggle relative inline-flex items-center gap-1"
          >
            <Bell size={15} strokeWidth={1.5} aria-hidden="true" />
            {unreadCount > 0 ? <span>({unreadCount})</span> : null}
          </Link>
          <button
            type="button"
            onClick={toggleAdminTheme}
            aria-label={adminTheme === 'dark' ? 'Switch admin to light mode' : 'Switch admin to dark mode'}
            className="admin-mobile-toggle inline-flex items-center"
          >
            {adminTheme === 'dark' ? <Sun size={15} strokeWidth={1.5} aria-hidden="true" /> : <Moon size={15} strokeWidth={1.5} aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-label={mobileNavOpen ? 'Close admin menu' : 'Open admin menu'}
            className="admin-mobile-toggle inline-flex items-center gap-1.5"
          >
            {mobileNavOpen ? <X size={15} strokeWidth={1.5} aria-hidden="true" /> : <Menu size={15} strokeWidth={1.5} aria-hidden="true" />}
            <span>{mobileNavOpen ? 'Close' : 'Menu'}</span>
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
            <span className="text-xs font-medium text-[var(--color-accent-on-dark)]">
              AURENZA Studio
            </span>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="admin-mobile-toggle inline-flex items-center gap-1.5"
            >
              <X size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>
          <nav className="flex flex-col gap-1.5 flex-1">
            {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `admin-nav-link ${isNavItemActive(item, isActive) ? 'is-active' : ''}`
                  }
                >
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
          <div className="pt-4 mt-4 border-t hairline-rule-light flex flex-col gap-2">
            <Link to="/" className="admin-nav-link">
              <Store size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>View Storefront</span>
              <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={logout}
              className="admin-nav-link text-left cursor-pointer"
            >
              <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Log out</span>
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
              <p className="font-display text-xl tracking-wide text-[var(--color-on-primary)] truncate">
                AURENZA
              </p>
              <span className="text-xs text-[var(--color-accent-on-dark)] block mt-0.5">
                Atelier Admin
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-8 h-8 rounded-[var(--radius)] border border-[color-mix(in_srgb,var(--color-accent-on-dark)_40%,transparent)] flex items-center justify-center text-xs text-[var(--color-accent-on-dark)] hover:bg-[color-mix(in_srgb,var(--color-bg)_12%,transparent)] cursor-pointer shrink-0 mx-auto md:mx-0"
          >
            {collapsed ? <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" /> : <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />}
          </button>
        </div>

        <nav className="flex flex-col gap-1 flex-1" aria-label="Primary admin navigation">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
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
                <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}

          <div className="my-3 border-t border-[color-mix(in_srgb,var(--color-accent-on-dark)_18%,transparent)]" />

          {SECONDARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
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
                <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-[color-mix(in_srgb,var(--color-accent-on-dark)_20%,transparent)] flex flex-col gap-1">
          <Link
            to="/"
            title="View Storefront"
            className={`admin-nav-link ${collapsed ? 'justify-center px-0' : ''}`}
          >
            <Store size={17} strokeWidth={1.5} aria-hidden="true" />
            {!collapsed && <span>Storefront</span>}
          </Link>
          <button
            type="button"
            onClick={logout}
            title="Log out"
            className={`admin-nav-link text-left cursor-pointer ${collapsed ? 'justify-center px-0' : ''}`}
          >
            <LogOut size={17} strokeWidth={1.5} aria-hidden="true" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area + Sticky Topbar */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="admin-topbar hidden md:flex no-print">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs text-[var(--color-accent-text)] font-semibold">
              AURENZA Admin
            </span>
            <span className="opacity-40">/</span>
            <span className="font-display text-lg truncate">{currentTitle}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="catalogue-badge-brass">Currency: PKR</span>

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
                className="btn-secondary px-3 py-1.5 min-h-[38px] relative"
              >
                <Bell size={16} strokeWidth={1.5} aria-hidden="true" />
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
                          className="text-xs underline text-[var(--color-primary-text)] bg-transparent border-0 cursor-pointer"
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
                            className={`w-full text-left px-4 py-3 text-xs transition-colors bg-transparent border-0 cursor-pointer hover:bg-[var(--color-surface-subtle)] ${
                              !n.isRead ? 'bg-[var(--color-surface-subtle)]' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-[var(--color-ink)] inline-flex items-center gap-1.5">
                                {n.type === 'order' ? (
                                  <Package size={13} strokeWidth={1.5} aria-hidden="true" />
                                ) : n.type === 'promotion' ? (
                                  <Mail size={13} strokeWidth={1.5} aria-hidden="true" />
                                ) : (
                                  <Bell size={13} strokeWidth={1.5} aria-hidden="true" />
                                )}
                                <span>{n.title}</span>
                              </span>
                              {!n.isRead && (
                                <span className="w-2 h-2 rounded-[var(--radius)] bg-[var(--color-accent)] shrink-0 mt-1" />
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
                        className="text-xs font-semibold text-[var(--color-primary-text)] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Open Notification Log</span>
                        <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link to="/admin/products?new=1" className="btn-primary py-2 px-4 min-h-[38px]">
              <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Add Product</span>
            </Link>
            <button
              type="button"
              onClick={toggleAdminTheme}
              aria-label={adminTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="btn-secondary px-3.5 py-1.5 min-h-[38px]"
            >
              {adminTheme === 'dark' ? (
                <>
                  <Sun size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
            {user?.name && (
              <span className="text-xs ink-muted pl-2 border-l hairline-rule inline-flex items-center gap-1.5">
                <User size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>{user.name}</span>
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
