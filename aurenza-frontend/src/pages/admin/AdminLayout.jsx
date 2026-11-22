import { NavLink, Outlet } from 'react-router-dom';
import { FiGrid, FiBox, FiShoppingCart, FiUsers, FiArchive, FiLogOut, FiSettings, FiTag, FiStar } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: FiGrid },
  { to: '/admin/products', label: 'Products', icon: FiBox },
  { to: '/admin/categories', label: 'Categories', icon: FiTag },
  { to: '/admin/hero', label: 'Hero', icon: FiStar },
  { to: '/admin/orders', label: 'Orders', icon: FiShoppingCart },
  { to: '/admin/customers', label: 'Customers', icon: FiUsers },
  { to: '/admin/inventory', label: 'Inventory', icon: FiArchive },
  { to: '/admin/operations', label: 'Operations', icon: FiSettings },
];

const AdminLayout = () => {
  const { logout } = useAuth();

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg-primary)' }}>
      <aside className="w-64 p-6 hidden md:flex flex-col" style={{ background: 'var(--bg-secondary)', borderRight: '1px solid var(--border-subtle)' }}>
        <p className="font-display text-xl mb-10" style={{ color: 'var(--text-gold)' }}>AURENZA ADMIN</p>
        <nav className="flex flex-col gap-2 flex-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to} to={to}
              className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm ${isActive ? 'font-medium' : ''}`}
              style={({ isActive }) => ({
                background: isActive ? 'var(--champagne-gold)' : 'transparent',
                color: isActive ? '#1A1A1A' : 'var(--text-primary)',
              })}
            >
              <Icon size={16} /> {label}
            </NavLink>
          ))}
        </nav>
        <button onClick={logout} className="flex items-center gap-3 px-4 py-3 text-sm" style={{ color: 'var(--text-muted)' }}>
          <FiLogOut size={16} /> Logout
        </button>
      </aside>
      <main className="flex-1 p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
