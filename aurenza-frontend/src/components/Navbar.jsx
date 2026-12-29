import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Grid,
  Heart,
  Home,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
const BagDrawer = lazy(() => import('./BagDrawer'));
const SearchOverlay = lazy(() => import('./SearchOverlay'));
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { STORE_IMAGES } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import { ATELIER_EASE } from '../utils/motionPresets';

const OCCASION_LINKS = [
  { to: '/combos?event=eid', label: 'Eid Gathering Edit' },
  { to: '/combos?event=mehndi', label: 'Mehndi & Sangeet' },
  { to: '/combos?event=nikkah', label: 'Nikkah Ivory Pearls' },
  { to: '/combos?event=wedding', label: 'Valima & Reception' },
];

const FALLBACK_CATEGORIES = [
  { _id: '65a000000000000000000001', name: 'Necklaces' },
  { _id: '65a000000000000000000002', name: 'Earrings' },
  { _id: '65a000000000000000000003', name: 'Bracelets' },
  { _id: '65a000000000000000000004', name: 'Rings' },
  { _id: '65a000000000000000000005', name: 'Jewellery Sets' },
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCollectionsOpen, setMobileCollectionsOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  const [megaOpen, setMegaOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const [bagMounted, setBagMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [categories, setCategories] = useState(() => {
    const cached = getCachedSync('categories:active');
    const list = cached ? normalizeApiList(cached) : [];
    return list.length ? list : FALLBACK_CATEGORIES;
  });

  const { user, logout, wishlistIds } = useAuth();
  const { cartCount, drawerOpen, openDrawer } = useCart();
  const { config } = useStoreConfig();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const accountRef = useRef(null);
  const notifRef = useRef(null);
  const closeTimerRef = useRef(null);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 24;
    setScrolled((prev) => (prev === next ? prev : next));
  });

  useEffect(() => {
    if (searchOpen) setSearchMounted(true);
  }, [searchOpen]);

  useEffect(() => {
    if (drawerOpen) setBagMounted(true);
  }, [drawerOpen]);

  const loadNotifications = useCallback(async () => {
    if (!user || ['admin', 'staff'].includes(user.role)) {
      setNotifications([]);
      return;
    }
    try {
      const { data } = await api.get('/customer/notifications');
      const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setNotifications(list);
    } catch {
      // silent
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    setMobileOpen(false);
    setMegaOpen(false);
    setAccountOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    cachedFetch('categories:active', () => api.get('/categories').then((res) => res.data))
      .then((data) => {
        const list = normalizeApiList(data);
        if (list.length) setCategories(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setAccountOpen(false);
        setNotifOpen(false);
        setMobileOpen(false);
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
    const nav = document.querySelector('[data-site-nav]');
    if (!nav) return undefined;
    let lastPx = '';
    const publish = () => {
      const nextPx = `${Math.ceil(nav.getBoundingClientRect().height)}px`;
      if (nextPx !== lastPx) {
        lastPx = nextPx;
        document.documentElement.style.setProperty('--nav-h', nextPx);
      }
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(nav);
    window.addEventListener('resize', publish);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', publish);
    };
  }, []);

  const openMega = () => {
    clearTimeout(closeTimerRef.current);
    setMegaOpen(true);
    setAccountOpen(false);
  };

  const scheduleCloseMega = () => {
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setMegaOpen(false), 160);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleNotificationClick = async (n) => {
    setNotifOpen(false);
    if (!n.isRead && n._id) {
      setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      api.put(`/customer/notifications/${n._id}/read`).catch(() => {});
    }
    navigate(n.link && n.link.startsWith('/') ? n.link : '/orders');
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
    try {
      await api.put('/customer/notifications/read-all');
      toast.success('All notifications marked read');
    } catch {
      // silent
    }
  };

  const handleMobileSearchSubmit = (e) => {
    e.preventDefault();
    setMobileOpen(false);
    const trimmed = mobileSearchQuery.trim();
    navigate(trimmed ? `/collections?search=${encodeURIComponent(trimmed)}` : '/collections');
  };

  const freeThreshold = Number(config?.freeShippingThreshold ?? 8000);
  const announcementMessage =
    config?.announcementActive && config?.announcementText
      ? config.announcementText
      : `Free insured delivery above ${formatPrice(freeThreshold)}`;

  const hideMobileBottomNav =
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/try-on');

  return (
    <>
      <header
        className={`atelier-header${scrolled ? ' is-scrolled' : ''}`}
        data-site-nav
        onMouseLeave={scheduleCloseMega}
      >
        <a href="#main" className="skip-link">
          Skip to content
        </a>

        <div className="catalogue-announcement">
          <span>{announcementMessage}</span>
        </div>

        <div className="atelier-nav-inner">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="atelier-icon-btn atelier-menu-toggle"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={20} strokeWidth={1.5} aria-hidden="true" /> : <Menu size={20} strokeWidth={1.5} aria-hidden="true" />}
            </button>
            <Link to="/" className="atelier-wordmark whitespace-nowrap shrink-0" aria-label="Aurenza home">
              AURENZA
            </Link>
          </div>

          <nav className="atelier-nav-links" aria-label="Main navigation">
            <div onMouseEnter={openMega}>
              <button
                type="button"
                className={`atelier-nav-link whitespace-nowrap shrink-0${pathname === '/collections' ? ' active' : ''}`}
                aria-expanded={megaOpen}
                aria-haspopup="true"
                onClick={() => setMegaOpen((prev) => !prev)}
              >
                <span>Collections</span>
                <ChevronDown size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <NavLink
              to="/combos"
              onMouseEnter={() => setMegaOpen(false)}
              className={({ isActive }) => `atelier-nav-link whitespace-nowrap shrink-0${isActive ? ' active' : ''}`}
            >
              <span>Bridal</span>
            </NavLink>

            <NavLink
              to="/build-your-bundle"
              onMouseEnter={() => setMegaOpen(false)}
              className={({ isActive }) => `atelier-nav-link whitespace-nowrap shrink-0${isActive ? ' active' : ''}`}
            >
              <span>Gift Box</span>
            </NavLink>

            <NavLink
              to="/track-order"
              onMouseEnter={() => setMegaOpen(false)}
              className={({ isActive }) => `atelier-nav-link whitespace-nowrap shrink-0${isActive ? ' active' : ''}`}
            >
              <span>Track Order</span>
            </NavLink>
          </nav>

          <div className="atelier-nav-actions">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="atelier-icon-btn"
              aria-label="Search jewellery"
            >
              <Search size={19} strokeWidth={1.5} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/wishlist')}
              className="atelier-icon-btn atelier-desktop-only"
              aria-label={`Saved wishlist, ${wishlistIds.length} items`}
            >
              <Heart
                size={19}
                strokeWidth={1.5}
                fill={wishlistIds.length > 0 ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              {wishlistIds.length > 0 && (
                <span className="atelier-icon-count">{wishlistIds.length > 9 ? '9+' : wishlistIds.length}</span>
              )}
            </button>

            {user && (
              <div ref={notifRef} className="atelier-account-wrap atelier-desktop-only">
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    setAccountOpen(false);
                    if (next) loadNotifications();
                  }}
                  className="atelier-icon-btn"
                  aria-label={`Notifications, ${unreadCount} unread`}
                  aria-expanded={notifOpen}
                >
                  <Bell size={19} strokeWidth={1.5} aria-hidden="true" />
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
                      aria-label="Customer notifications"
                    >
                      <div className="atelier-account-header flex items-center justify-between gap-2">
                        <span className="font-medium">Notifications ({unreadCount} unread)</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-sm underline text-[var(--color-primary-text)] bg-transparent border-0 cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y hairline-rule">
                        {notifications.length === 0 ? (
                          <p className="p-4 text-sm ink-muted text-center">
                            Order updates and atelier announcements appear here.
                          </p>
                        ) : (
                          notifications.slice(0, 12).map((n) => (
                            <button
                              key={n._id}
                              type="button"
                              onClick={() => handleNotificationClick(n)}
                              className={`w-full text-left px-4 py-3 text-sm transition-colors bg-transparent border-0 cursor-pointer hover:bg-[var(--color-surface-subtle)] ${
                                !n.isRead ? 'bg-[var(--color-bg)]' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-semibold text-[var(--color-ink)] inline-flex items-center gap-1.5">
                                  <Package size={14} strokeWidth={1.5} aria-hidden="true" />
                                  {n.title}
                                </span>
                                {!n.isRead && (
                                  <span className="text-xs font-medium text-[var(--color-accent-text)] shrink-0">
                                    New
                                  </span>
                                )}
                              </div>
                              <p className="ink-soft mt-1 leading-relaxed line-clamp-2">{n.message}</p>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div ref={accountRef} className="atelier-account-wrap atelier-desktop-only">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="atelier-icon-btn"
                aria-label={user ? `Account menu for ${user.name}` : 'Account and sign in menu'}
                aria-expanded={accountOpen}
              >
                <User size={19} strokeWidth={1.5} aria-hidden="true" />
              </button>

              <AnimatePresence>
                {accountOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: ATELIER_EASE }}
                    className="atelier-account-popover"
                    role="menu"
                  >
                    {user ? (
                      <>
                        <div className="atelier-account-header">
                          Signed in as <strong>{user.name}</strong>
                        </div>
                        <Link to="/account" className="atelier-account-item" role="menuitem">
                          <span>My account</span>
                          <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                        <Link to="/orders" className="atelier-account-item" role="menuitem">
                          <span>Order history</span>
                          <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                        <Link to="/track-order" className="atelier-account-item" role="menuitem">
                          <span>Track parcel</span>
                          <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={logout}
                          className="atelier-account-item atelier-account-item--divided"
                          role="menuitem"
                        >
                          <span>Sign out</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <Link to="/login" className="atelier-account-item" role="menuitem">
                          <span>Sign in</span>
                          <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                        <Link to="/signup" className="atelier-account-item" role="menuitem">
                          <span>Create account</span>
                          <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                        <Link
                          to="/track-order"
                          className="atelier-account-item atelier-account-item--divided"
                          role="menuitem"
                        >
                          <span>Track parcel</span>
                          <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={openDrawer}
              className="atelier-icon-btn"
              aria-label={`Shopping bag, ${cartCount} items`}
            >
              <ShoppingBag size={19} strokeWidth={1.5} aria-hidden="true" />
              {cartCount > 0 && (
                <span className="atelier-icon-count">{cartCount > 9 ? '9+' : cartCount}</span>
              )}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {megaOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: ATELIER_EASE }}
              className="atelier-mega hidden lg:block"
              onMouseEnter={openMega}
              onMouseLeave={scheduleCloseMega}
            >
              <div className="atelier-mega-inner">
                <div>
                  <p className="az-eyebrow-dark mb-3">Categories</p>
                  <ul className="list-none m-0 p-0 grid gap-2.5 text-base">
                    <li>
                      <Link to="/collections" className="hover:underline font-medium">
                        All Jewellery
                      </Link>
                    </li>
                    {categories.slice(0, 6).map((cat) => (
                      <li key={cat._id || cat.name}>
                        <Link
                          to={`/collections?category=${encodeURIComponent(cat._id)}`}
                          className="hover:underline ink-soft"
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="az-eyebrow-dark mb-3">Occasions &amp; Studio</p>
                  <ul className="list-none m-0 p-0 grid gap-2.5 text-base">
                    {OCCASION_LINKS.map((item) => (
                      <li key={item.to}>
                        <Link to={item.to} className="hover:underline ink-soft">
                          {item.label}
                        </Link>
                      </li>
                    ))}
                    <li>
                      <Link to="/try-on" className="hover:underline font-medium text-[var(--color-primary-text)]">
                        Virtual Try-On
                      </Link>
                    </li>
                    <li>
                      <Link to="/lookbook" className="hover:underline ink-soft">
                        Lookbook
                      </Link>
                    </li>
                  </ul>
                </div>

                <Link to="/combos" className="atelier-mega-feature">
                  <img
                    src={STORE_IMAGES.celebrationSet}
                    alt="Nizam kundan and emerald bridal suite"
                    width="120"
                    height="148"
                    className="w-[120px] h-[148px] object-cover"
                  />
                  <div>
                    <span className="az-eyebrow-dark block mb-1">Bridal Suites</span>
                    <p className="font-display text-2xl leading-tight mb-1">
                      Nizam Heritage Suites
                    </p>
                    <p className="text-sm ink-soft">
                      Matched kundan collars, pearl drops, and bangles in cedar presentation boxes.
                    </p>
                  </div>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, x: '-100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '-100%' }}
            transition={{ duration: 0.28, ease: ATELIER_EASE }}
            className="atelier-mobile-overlay lg:hidden"
            aria-label="Mobile menu"
          >
            <div className="atelier-mobile-head">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="atelier-wordmark atelier-wordmark--on-green"
              >
                AURENZA
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="atelier-mobile-close"
                aria-label="Close navigation menu"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <form onSubmit={handleMobileSearchSubmit} className="atelier-mobile-search">
              <Search size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)] shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={mobileSearchQuery}
                onChange={(e) => setMobileSearchQuery(e.target.value)}
                placeholder="Search rings, pearls, kundan..."
                aria-label="Search jewellery"
              />
            </form>

            <button
              type="button"
              className="atelier-mobile-link w-full text-left bg-transparent border-x-0 border-t-0"
              onClick={() => setMobileCollectionsOpen((v) => !v)}
              aria-expanded={mobileCollectionsOpen}
            >
              <span>Collections</span>
              <ChevronDown
                size={18}
                strokeWidth={1.5}
                className={`text-[var(--color-accent-on-dark)] transition-transform ${mobileCollectionsOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {mobileCollectionsOpen && (
              <div className="atelier-mobile-sub space-y-2">
                <Link to="/collections" className="block py-2 text-base text-[var(--color-accent-on-dark)]">
                  All Jewellery
                </Link>
                {categories.slice(0, 6).map((cat) => (
                  <Link
                    key={cat._id || cat.name}
                    to={`/collections?category=${encodeURIComponent(cat._id)}`}
                    className="block py-1.5 text-base"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            )}

            <Link to="/combos" className="atelier-mobile-link">
              <span>Bridal</span>
              <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
            </Link>
            <Link to="/build-your-bundle" className="atelier-mobile-link">
              <span>Gift Box</span>
              <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
            </Link>
            <Link to="/try-on" className="atelier-mobile-link">
              <span>Virtual Try-On</span>
              <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
            </Link>
            <Link to="/lookbook" className="atelier-mobile-link">
              <span>Lookbook</span>
              <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
            </Link>
            <Link to="/wishlist" className="atelier-mobile-link">
              <span>Wishlist {wishlistIds.length > 0 ? `(${wishlistIds.length})` : ''}</span>
              <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
            </Link>

            <div className="mt-auto pt-6 border-t border-[rgba(232,211,176,0.2)] space-y-1">
              <Link to="/track-order" className="atelier-mobile-link border-b-0">
                <span>Track Order</span>
                <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
              </Link>
              {user ? (
                <>
                  <Link to="/account" className="atelier-mobile-link border-b-0">
                    <span>My Account</span>
                    <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    className="atelier-mobile-link w-full text-left bg-transparent border-0"
                    onClick={logout}
                  >
                    <span>Sign out</span>
                  </button>
                </>
              ) : (
                <Link to="/login" className="atelier-mobile-link border-b-0">
                  <span>Sign in / Register</span>
                  <ArrowRight size={18} strokeWidth={1.5} className="text-[var(--color-accent-on-dark)]" aria-hidden="true" />
                </Link>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {!hideMobileBottomNav && (
        <nav className="atelier-mobile-bottom-nav md:hidden" aria-label="Mobile quick navigation">
          <Link
            to="/"
            className={`atelier-mobile-nav-item${pathname === '/' ? ' is-active' : ''}`}
          >
            <Home size={19} strokeWidth={1.5} aria-hidden="true" />
            <span>Home</span>
          </Link>
          <Link
            to="/collections"
            className={`atelier-mobile-nav-item${pathname.startsWith('/collections') ? ' is-active' : ''}`}
          >
            <Grid size={19} strokeWidth={1.5} aria-hidden="true" />
            <span>Shop</span>
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="atelier-mobile-nav-item"
          >
            <Search size={19} strokeWidth={1.5} aria-hidden="true" />
            <span>Search</span>
          </button>
          <Link
            to="/wishlist"
            className={`atelier-mobile-nav-item${pathname === '/wishlist' ? ' is-active' : ''}`}
          >
            <Heart
              size={19}
              strokeWidth={1.5}
              fill={wishlistIds.length > 0 ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {wishlistIds.length > 0 && (
              <span className="atelier-mobile-nav-badge">{wishlistIds.length > 9 ? '9+' : wishlistIds.length}</span>
            )}
            <span>Wishlist</span>
          </Link>
          <button
            type="button"
            onClick={openDrawer}
            className="atelier-mobile-nav-item"
          >
            <ShoppingBag size={19} strokeWidth={1.5} aria-hidden="true" />
            {cartCount > 0 && (
              <span className="atelier-mobile-nav-badge">{cartCount > 9 ? '9+' : cartCount}</span>
            )}
            <span>Bag</span>
          </button>
        </nav>
      )}

      {searchMounted && (
        <Suspense fallback={null}>
          <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
      {bagMounted && (
        <Suspense fallback={null}>
          <BagDrawer />
        </Suspense>
      )}
    </>
  );
};

export default Navbar;