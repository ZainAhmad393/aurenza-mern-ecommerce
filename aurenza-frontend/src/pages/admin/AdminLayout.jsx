import { NavLink, Outlet } from 'react-router-dom';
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

  return (
    <div className="admin-shell min-h-screen flex">
      <aside className="admin-sidebar w-64 p-6 hidden md:flex flex-col">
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
        <button
          type="button"
          onClick={logout}
          className="admin-nav-link text-left cursor-pointer"
        >
          Log out
        </button>
      </aside>
      <main className="flex-1 p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
