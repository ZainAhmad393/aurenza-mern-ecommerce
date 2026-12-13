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
    <div className="auth-screen">
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md card-surface p-8 md:p-10"
      >
        <p className="text-xs font-medium ink-brass text-center mb-1.5">AURENZA</p>
        <h1 className="font-display text-center text-3xl mb-8">Create your account</h1>
        {['name', 'email', 'phone'].map((field) => (
          <input
            key={field}
            type={field === 'email' ? 'email' : 'text'}
            placeholder={field[0].toUpperCase() + field.slice(1)}
            required={field !== 'phone'}
            value={form[field]}
            onChange={(e) => setForm({ ...form, [field]: e.target.value })}
            className="w-full px-4 py-3 mb-4"
          />
        ))}
        <input
          type="password"
          placeholder="Password"
          required
          minLength={6}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="w-full px-4 py-3 mb-4"
        />
        <label className="flex items-center gap-2 mb-6 text-sm ink-soft">
          <input type="checkbox" checked={form.subscribedToOffers} onChange={(e) => setForm({ ...form, subscribedToOffers: e.target.checked })} />
          Send me private bench ledger invitations &amp; seasonal notes
        </label>
        <button type="submit" className="btn-primary w-full mb-4">Create Account</button>
        <p className="text-center text-sm ink-soft">
          Already have an account? <Link to="/login" className="underline ink-green">Sign in</Link>
        </p>
      </motion.form>
    </div>
  );
};

export default Signup;
