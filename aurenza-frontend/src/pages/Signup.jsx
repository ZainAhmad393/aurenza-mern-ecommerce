import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

const Signup = () => {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', subscribedToOffers: true });
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await register(form);
      toast.success('Account created! Welcome to Aurenza.');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Signup failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-24" style={{ background: 'var(--bg-primary)' }}>
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md card-surface rounded-2xl p-8"
      >
        <p className="font-display text-2xl text-center mb-1" style={{ color: 'var(--text-gold)' }}>AURENZA</p>
        <h1 className="text-center text-xl mb-8">Create Your Account</h1>
        {['name', 'email', 'phone'].map((field) => (
          <input
            key={field}
            type={field === 'email' ? 'email' : 'text'}
            placeholder={field[0].toUpperCase() + field.slice(1)}
            required={field !== 'phone'}
            value={form[field]}
            onChange={(e) => setForm({ ...form, [field]: e.target.value })}
            className="w-full px-4 py-3 rounded-lg mb-4 outline-none"
            style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}
          />
        ))}
        <input
          type="password" placeholder="Password" required minLength={6}
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="w-full px-4 py-3 rounded-lg mb-4 outline-none"
          style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}
        />
        <label className="flex items-center gap-2 mb-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={form.subscribedToOffers} onChange={(e) => setForm({ ...form, subscribedToOffers: e.target.checked })} />
          Send me exclusive Aurenza offers via email
        </label>
        <button type="submit" className="btn-primary w-full mb-4">Create Account</button>
        <p className="text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          Already have an account? <Link to="/login" style={{ color: 'var(--text-gold)' }}>Login</Link>
        </p>
      </motion.form>
    </div>
  );
};

export default Signup;
