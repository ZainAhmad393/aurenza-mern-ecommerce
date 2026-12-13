import { useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { Page } from '../components/ui/Primitives';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const token = params.get('token') || '';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post('/auth/password-reset/confirm', { email, token, password });
      toast.success(r.data.message);
      nav('/login');
    } catch (e) {
      toast.error(e.userMessage || 'Reset link is invalid or expired.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page narrow>
      <form
        onSubmit={submit}
        className="mx-auto max-w-md card-surface p-7 sm:p-8"
      >
        <p className="text-xs font-medium ink-brass mb-2">Account security</p>
        <h1 className="mb-5 font-display text-3xl">Reset your password</h1>
        {!token && (
          <p className="mb-4 text-sm ink-oxblood">
            The reset token is missing. Request a new reset link from the sign-in page.
          </p>
        )}
        <label className="mb-4 block text-sm">
          Email
          <input
            type="email"
            required
            className="mt-1.5 w-full px-3.5 py-3 text-sm"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="mb-5 block text-sm">
          New password
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="mt-1.5 w-full px-3.5 py-3 text-sm"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button disabled={busy || !token} className="btn-primary w-full disabled:opacity-50">
          {busy ? 'Updating…' : 'Set new password'}
        </button>
        <p className="mt-5 text-center text-sm ink-soft">
          <Link to="/login" className="underline">
            Back to sign in
          </Link>
        </p>
      </form>
    </Page>
  );
}
