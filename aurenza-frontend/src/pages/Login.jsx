import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [resetBusy, setResetBusy] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(form.email, form.password);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--bg-primary)' }}>
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md card-surface rounded-2xl p-8"
      >
        <p className="font-display text-2xl text-center mb-1" style={{ color: 'var(--text-gold)' }}>AURENZA</p>
        <h1 className="text-center text-xl mb-8">Welcome Back</h1>
        <input
          type="email" placeholder="Email" required
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="w-full px-4 py-3 rounded-lg mb-4 outline-none"
          style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}
        />
        <input
          type="password" placeholder="Password" required
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="w-full px-4 py-3 rounded-lg mb-6 outline-none"
          style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}
        />
        <button type="submit" className="btn-primary w-full mb-2">Login</button>
        <button type="button" disabled={!form.email || resetBusy} onClick={async()=>{setResetBusy(true);try{const r=await api.post('/auth/password-reset/request',{email:form.email});toast.success(r.data.message)}catch(err){toast.error(err.userMessage||'Could not request password reset.')}finally{setResetBusy(false)}}} className="mb-4 w-full text-right text-xs underline disabled:opacity-50">{resetBusy?'Sending reset instructions…':'Forgot password? Enter your email above'}</button>
        <p className="text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          New to Aurenza? <Link to="/signup" style={{ color: 'var(--text-gold)' }}>Create an account</Link>
        </p>
      </motion.form>
    </div>
  );
};

export default Login;
