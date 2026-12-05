import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FiHeart, FiShoppingBag, FiUser, FiMenu, FiX, FiSearch } from 'react-icons/fi';
import ThemeToggle from './ThemeToggle';
import BagDrawer from './BagDrawer';
import SearchOverlay from './SearchOverlay';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const links = [
  { to: '/collections', label: 'Shop All' },
  { to: '/combos', label: 'Occasion Sets' },
  { to: '/build-your-bundle', label: 'Build a Bundle' },
  { to: '/try-on', label: 'Virtual Try-On' },
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { user, logout, wishlistIds } = useAuth();
  const { cartCount, openDrawer } = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const nav = document.querySelector('[data-site-nav]');
    if (!nav) return undefined;
    const publish = () => {
      document.documentElement.style.setProperty(
        '--nav-h',
        `${Math.ceil(nav.getBoundingClientRect().height)}px`
      );
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(nav);
    window.addEventListener('resize', publish);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', publish);
    };
  }, [mobileOpen]);

  return (
    <>
      <header className="az-header" data-site-nav>
        <a href="#main" className="skip-link">Skip to content</a>
        <Link to="/build-your-bundle" className="az-promo">
          Build a custom jewellery bundle &amp; save up to 15% · Cash on Delivery across Pakistan
        </Link>

        <div className="az-main-nav">
          <div className="az-nav-inner">
            <Link to="/" className="az-wordmark" aria-label="Aurenza home">
              AURENZA<span>.</span>
            </Link>

            <nav className="az-nav-links" aria-label="Main navigation">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) => `az-nav-link${isActive ? ' active' : ''}`}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>

            <div className="az-nav-actions">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="az-icon-button"
                aria-label="Search jewellery"
              >
                <FiSearch size={18} strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/wishlist')}
                className="az-icon-button az-desktop-only"
                aria-label="Wishlist"
              >
                <FiHeart size={18} strokeWidth={1.6} />
                {wishlistIds.length > 0 && (
                  <span className="az-cart-count">{wishlistIds.length}</span>
                )}
              </button>
              <button
                type="button"
                onClick={openDrawer}
                className="az-icon-button"
                aria-label={`Bag, ${cartCount} items`}
              >
                <FiShoppingBag size={18} strokeWidth={1.6} />
                {cartCount > 0 && <span className="az-cart-count">{cartCount}</span>}
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => navigate('/account')}
                  className="az-icon-button az-desktop-only"
                  aria-label="My account"
                >
                  <FiUser size={18} strokeWidth={1.6} />
                </button>
              ) : (
                <Link
                  to="/login"
                  className="az-icon-button az-desktop-only"
                  aria-label="Log in"
                >
                  <FiUser size={18} strokeWidth={1.6} />
                </Link>
              )}
              <button
                type="button"
                className="az-icon-button az-menu-toggle"
                onClick={() => setMobileOpen((open) => !open)}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? <FiX size={20} /> : <FiMenu size={20} />}
              </button>
            </div>
          </div>

          {mobileOpen && (
            <nav className="az-mobile-menu lg:hidden" aria-label="Mobile navigation">
              {links.map((link) => (
                <Link key={link.to} to={link.to}>{link.label}</Link>
              ))}
              <Link to="/wishlist">Wishlist</Link>
              {user ? (
                <>
                  <Link to="/account">My account</Link>
                  <Link to="/orders">My orders</Link>
                  <button type="button" onClick={logout}>Log out</button>
                </>
              ) : (
                <Link to="/login">Log in / Create account</Link>
              )}
            </nav>
          )}
        </div>
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <BagDrawer />
    </>
  );
};

export default Navbar;