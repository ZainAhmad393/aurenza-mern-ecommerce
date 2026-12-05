import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/hero', label: 'Hero' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/inventory', label: 'Inventory' },
  { to: '/admin/operations', label: 'Operations' },
];

const AdminLayout = () => {
  const { logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  return (
    <div className="admin-shell min-h-screen flex flex-col md:flex-row">
      {/* Mobile Admin Topbar */}
      <header className="admin-mobile-bar md:hidden no-print">
        <Link to="/admin/dashboard" className="font-display text-lg tracking-[0.18em]">
          AURENZA <span className="text-[11px] uppercase tracking-[0.16em] ink-brass ml-1">Admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          aria-expanded={mobileNavOpen}
          aria-label={mobileNavOpen ? 'Close admin menu' : 'Open admin menu'}
          className="admin-mobile-toggle"
        >
          {mobileNavOpen ? 'Close' : 'Menu'}
        </button>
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
            <span className="text-xs uppercase tracking-[0.18em] ink-brass">Admin Ledger</span>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="admin-mobile-toggle"
            >
              Close
            </button>
          </div>
          <nav className="flex flex-col gap-1.5 flex-1">
            {navItems.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `admin-nav-link ${isActive ? 'is-active' : ''}`}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="pt-4 mt-4 border-t hairline-rule-light flex flex-col gap-2">
            <Link to="/" className="admin-nav-link">
              View storefront →
            </Link>
            <button
              type="button"
              onClick={logout}
              className="admin-nav-link text-left cursor-pointer"
            >
              Log out
            </button>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="admin-sidebar w-64 p-6 hidden md:flex flex-col shrink-0 no-print">
        <p className="font-display text-xl tracking-[0.2em] mb-10">
          AURENZA <span className="text-xs uppercase tracking-[0.18em] ink-brass block mt-1">Admin Ledger</span>
        </p>
        <nav className="flex flex-col gap-1.5 flex-1">
          {navItems.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `admin-nav-link ${isActive ? 'is-active' : ''}`}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="pt-4 mt-4 border-t hairline-rule-light flex flex-col gap-1.5">
          <Link to="/" className="admin-nav-link">
            View storefront →
          </Link>
          <button
            type="button"
            onClick={logout}
            className="admin-nav-link text-left cursor-pointer"
          >
            Log out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-5 md:p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
