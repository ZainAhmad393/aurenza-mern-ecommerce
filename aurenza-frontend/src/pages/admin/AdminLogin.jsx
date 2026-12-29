import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

const AdminLogin = () => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { login, bootstrapAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api
      .get('/auth/admin-status')
      .then((res) => {
        if (!active) return;
        setNeedsBootstrap(Boolean(res.data?.needsBootstrap));
      })
      .catch(() => {
        if (active) setNeedsBootstrap(false);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (needsBootstrap) {
        if (form.password.length < 12) {
          setErrorMsg('Administrator password must be at least 12 characters.');
          return;
        }
        await bootstrapAdmin({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        toast.success('Studio administrator account activated.');
        navigate('/admin/dashboard');
        return;
      }

      const data = await login(form.email, form.password);
      if (!['admin', 'staff'].includes(data.role)) {
        setErrorMsg('This account does not have studio admin access.');
        toast.error('This account does not have admin access.');
        return;
      }
      navigate('/admin/dashboard');
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.userMessage ||
        (needsBootstrap ? 'Could not claim admin account.' : 'Invalid admin credentials.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="w-full max-w-md paper-box p-8 md:p-10">
        <div className="text-center mb-7">
          <div
            className="w-11 h-11 rounded-[var(--radius)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-primary-text)] mx-auto mb-3"
            aria-hidden="true"
          >
            {needsBootstrap ? <Shield size={20} strokeWidth={1.5} /> : <Lock size={20} strokeWidth={1.5} />}
          </div>
          <p className="text-xs font-medium ink-muted">AURENZA Atelier</p>
          <h1 className="font-display text-3xl mt-1">
            {needsBootstrap ? 'Claim Studio Admin' : 'Admin Workspace'}
          </h1>
          <p className="text-xs ink-muted mt-1.5">
            {needsBootstrap
              ? 'First-run setup: create the single master administrator account (12+ character password).'
              : 'Sign in with authorized staff or administrator credentials.'}
          </p>
        </div>

        {statusLoading ? (
          <div className="py-10 text-center text-sm ink-muted">Verifying workspace status…</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div role="alert" className="catalogue-alert-error text-xs">
                {errorMsg}
              </div>
            )}

            {needsBootstrap && (
              <div>
                <label htmlFor="admin-name" className="block text-xs font-medium ink-soft mb-1.5">
                  Administrator Full Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  placeholder="Zain Ahmad"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-3 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium ink-soft mb-1.5">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                placeholder="admin@aurenza.pk"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-4 py-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium ink-soft mb-1.5">
                {needsBootstrap ? 'Password (12+ Characters)' : 'Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                minLength={needsBootstrap ? 12 : undefined}
                placeholder="••••••••••••"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-4 py-3 text-sm"
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full mt-2">
              {submitting ? (
                <span>{needsBootstrap ? 'Activating Admin…' : 'Signing in…'}</span>
              ) : needsBootstrap ? (
                <>
                  <Shield size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Claim Admin &amp; Enter</span>
                </>
              ) : (
                <>
                  <Lock size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Sign In to Dashboard</span>
                </>
              )}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t hairline-rule text-center">
          <Link to="/" className="text-xs ink-soft hover:text-[var(--color-primary-text)] inline-flex items-center gap-1.5">
            <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Return to Storefront</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
