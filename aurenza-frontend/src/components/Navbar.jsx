import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FiHeart, FiShoppingBag, FiUser, FiMenu, FiX, FiSearch } from 'react-icons/fi';
import ThemeToggle from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const links = [
  { to: '/collections', label: 'Shop all' },
  { to: '/combos', label: 'Occasion sets' },
  { to: '/build-your-bundle', label: 'Build a bundle' },
  { to: '/try-on', label: 'Virtual try-on' },
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => setMobileOpen(false), [pathname]);

  useEffect(() => {
    const nav = document.querySelector('[data-site-nav]');
    if (!nav) return undefined;
    const publish = () => {
      document.documentElement.style.setProperty('--nav-h', `${Math.ceil(nav.getBoundingClientRect().height)}px`);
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
    <header className="az-header" data-site-nav>
      <a href="#main" className="skip-link">Skip to content</a>
      <Link to="/build-your-bundle" className="az-promo">
        A little extra to love · Build a bundle and save up to 15% · Cash on Delivery &amp; bank transfer
      </Link>
      <div className="az-main-nav">
        <div className="az-nav-inner">
          <Link to="/" className="az-wordmark" aria-label="Aurenza home">AURENZA<span>.</span></Link>

          <nav className="az-nav-links" aria-label="Main navigation">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={({ isActive }) => `az-nav-link${isActive ? ' active' : ''}`}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="az-nav-actions">
            <ThemeToggle />
            <button onClick={() => navigate('/collections?focus=search')} className="az-icon-button" aria-label="Search jewellery">
              <FiSearch size={18} strokeWidth={1.6} />
            </button>
            <button onClick={() => navigate('/wishlist')} className="az-icon-button az-desktop-only" aria-label="Wishlist">
              <FiHeart size={18} strokeWidth={1.6} />
            </button>
            <button onClick={() => navigate('/cart')} className="az-icon-button" aria-label={`Bag, ${cartCount} items`}>
              <FiShoppingBag size={18} strokeWidth={1.6} />
              {cartCount > 0 && <span className="az-cart-count">{cartCount}</span>}
            </button>
            {user ? (
              <button onClick={() => navigate('/account')} className="az-icon-button az-desktop-only" aria-label="My account"><FiUser size={18} strokeWidth={1.6} /></button>
            ) : (
              <Link to="/login" className="az-icon-button az-desktop-only" aria-label="Log in"><FiUser size={18} strokeWidth={1.6} /></Link>
            )}
            <button className="az-icon-button az-menu-toggle" onClick={() => setMobileOpen((open) => !open)} aria-label={mobileOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileOpen}>
              {mobileOpen ? <FiX size={20} /> : <FiMenu size={20} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="az-mobile-menu lg:hidden" aria-label="Mobile navigation">
            {links.map((link) => <Link key={link.to} to={link.to}>{link.label}</Link>)}
            <Link to="/wishlist">Wishlist</Link>
            {user ? <><Link to="/account">My account</Link><Link to="/orders">My orders</Link><button className="pt-3 text-left" onClick={logout}>Log out</button></> : <Link to="/login">Log in / Create account</Link>}
          </nav>
        )}
      </div>
    </header>
  );
};

export default Navbar;
