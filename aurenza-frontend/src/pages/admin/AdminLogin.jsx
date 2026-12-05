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
      if (!['admin', 'staff'].includes(data.role)) {
        toast.error('This account does not have admin access');
        return;
      }
      navigate('/admin/dashboard');
    } catch {
      toast.error('Invalid admin credentials');
    }
  };

  return (
    <div className="auth-screen">
      <form onSubmit={handleSubmit} className="w-full max-w-sm paper-box p-8">
        <p className="label-caps text-center mb-1">AURENZA</p>
        <h1 className="text-center font-display text-3xl mb-8">Admin Ledger</h1>
        <input
          type="email"
          placeholder="Admin Email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="w-full px-4 py-3 mb-4 text-sm"
        />
        <input
          type="password"
          placeholder="Password"
          required
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="w-full px-4 py-3 mb-6 text-sm"
        />
        <button type="submit" className="btn-primary w-full">
          Login to Dashboard
        </button>
      </form>
    </div>
  );
};

export default AdminLogin;
