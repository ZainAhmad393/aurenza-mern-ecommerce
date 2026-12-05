import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [broadcast, setBroadcast] = useState({ subject: '', message: '' });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toggleTarget, setToggleTarget] = useState(null);
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api.get('/admin/customers', { params: { page, limit: 20, q: q || undefined } });
      setCustomers(r.data.items || []);
      setPages(r.data.pages || 1);
    } catch (e) {
      setError(e.userMessage || 'Could not load customers.');
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [page, q]);

  useEffect(() => { load(); }, [load]);

  const confirmToggleStatus = async () => {
    if (!toggleTarget) return;
    try {
      await api.put(`/admin/customers/${toggleTarget._id}/toggle`);
      toast.success('Customer status updated.');
      setToggleTarget(null);
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update customer.');
      setToggleTarget(null);
    }
  };

  const handleBroadcastSubmit = (e) => {
    e.preventDefault();
    setConfirmBroadcastOpen(true);
  };

  const executeBroadcast = async () => {
    try {
      const { data } = await api.post('/admin/broadcast', broadcast);
      toast.success(data.message);
      setBroadcast({ subject: '', message: '' });
      setConfirmBroadcastOpen(false);
    } catch (err) {
      toast.error(err.userMessage || 'Broadcast failed. Check email configuration.');
      setConfirmBroadcastOpen(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-display">Customers</h1>
        <button type="button" onClick={load} className="btn-outline">Refresh</button>
      </div>

      <form onSubmit={handleBroadcastSubmit} className="paper-box mb-8 p-6">
        <p className="mb-4 font-display text-xl">Send offer email to subscribed customers</p>
        <input
          maxLength={160}
          placeholder="Subject"
          required
          value={broadcast.subject}
          onChange={(e) => setBroadcast({ ...broadcast, subject: e.target.value })}
          className="mb-3 w-full px-4 py-2 text-sm"
        />
        <textarea
          maxLength={10000}
          rows={4}
          placeholder="Message"
          required
          value={broadcast.message}
          onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
          className="mb-3 w-full px-4 py-2 text-sm"
        />
        <button type="submit" className="btn-primary">Broadcast to subscribers</button>
      </form>

      <div className="mb-4">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          placeholder="Search name or email"
          className="w-full max-w-md px-4 py-3 text-sm"
        />
      </div>

      {error && (
        <div role="alert" className="catalogue-alert-error mb-4 text-sm">
          {error} <button type="button" className="ml-2 underline" onClick={load}>Retry</button>
        </div>
      )}
      {loading && <p className="mb-3 text-sm ink-muted">Loading customers…</p>}

      <div className="space-y-3">
        {customers.map((c) => (
          <div key={c._id} className="paper-box flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-display text-lg">{c.name}</p>
              <p className="text-sm ink-muted">{c.email} · {c.phone || 'No phone provided'}</p>
              <p className={`text-xs ${c.isActive ? 'ink-green' : 'ink-oxblood'}`}>
                {c.isActive ? 'Active' : 'Deactivated'} · Joined {new Date(c.createdAt).toLocaleDateString()}
              </p>
            </div>
            <button type="button" onClick={() => setToggleTarget(c)} className="btn-outline">
              {c.isActive ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        ))}
        {!loading && !error && !customers.length && (
          <div className="paper-box p-8 text-center text-sm ink-muted">
            No customers match this search.
          </div>
        )}
      </div>

      <div className="mt-5 flex justify-end gap-3">
        <button type="button" className="btn-outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
          Previous
        </button>
        <span className="self-center text-sm">Page {page} of {pages}</span>
        <button type="button" className="btn-outline" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={`${toggleTarget?.isActive ? 'Deactivate' : 'Reactivate'} ${toggleTarget?.name || ''}?`}
        message={
          toggleTarget?.isActive
            ? 'This customer will not be able to sign in while their account is deactivated.'
            : 'This will restore sign-in access for the customer account.'
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        danger={Boolean(toggleTarget?.isActive)}
        onCancel={() => setToggleTarget(null)}
        onConfirm={confirmToggleStatus}
      />

      <ConfirmDialog
        open={confirmBroadcastOpen}
        title="Send email broadcast?"
        message={`Send “${broadcast.subject}” to all subscribed customers now?`}
        confirmLabel="Send broadcast"
        onCancel={() => setConfirmBroadcastOpen(false)}
        onConfirm={executeBroadcast}
      />
    </div>
  );
}
