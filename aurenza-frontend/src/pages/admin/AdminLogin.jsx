import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';

const AdminLogin = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await login(form.email, form.password);
      if (!['admin','staff'].includes(data.role)) {
        toast.error('This account does not have admin access');
        return;
      }
      navigate('/admin/dashboard');
    } catch (err) {
      toast.error('Invalid admin credentials');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--bg-primary)' }}>
      <form onSubmit={handleSubmit} className="w-full max-w-sm card-surface rounded-2xl p-8">
        <p className="font-display text-xl text-center mb-1" style={{ color: 'var(--text-gold)' }}>AURENZA</p>
        <h1 className="text-center text-lg mb-8">Admin Panel</h1>
        <input type="email" placeholder="Admin Email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="w-full px-4 py-3 rounded-lg mb-4" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }} />
        <input type="password" placeholder="Password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="w-full px-4 py-3 rounded-lg mb-6" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }} />
        <button type="submit" className="btn-primary w-full">Login to Dashboard</button>
      </form>
    </div>
  );
};

export default AdminLogin;
