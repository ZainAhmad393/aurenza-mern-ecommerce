import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { getProductImageSrc } from '../utils/productImages';
import ConfirmDialog from '../components/admin/products/ConfirmDialog';

const panel = 'paper-box p-6';

export default function CustomerDashboard() {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState('overview');
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [customs, setCustoms] = useState([]);
  const [notes, setNotes] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [profile, setProfile] = useState({ name: '', phone: '', subscribedToOffers: false });
  const [addresses, setAddresses] = useState([]);
  const [addressForm, setAddressForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    street: '',
    city: '',
    province: '',
    postalCode: '',
    isDefault: false,
  });
  const [editingAddress, setEditingAddress] = useState(-1);
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [ticket, setTicket] = useState({ subject: '', category: 'other', message: '' });
  const [ticketReplies, setTicketReplies] = useState({});
  const [custom, setCustom] = useState({ kind: 'jewelry', description: '', budget: '' });
  const [cancelOrderId, setCancelOrderId] = useState('');
  const [returnOrderId, setReturnOrderId] = useState('');
  const [returnReason, setReturnReason] = useState('');

  const load = async () => {
    setBusy(true);
    try {
      const [o, t, c, n, w] = await Promise.all([
        api.get('/customer/orders'),
        api.get('/customer/tickets'),
        api.get('/customer/customizations'),
        api.get('/customer/notifications'),
        api.get('/customer/wishlist'),
      ]);
      setOrders(o.data.items || []);
      setTickets(t.data || []);
      setCustoms(c.data || []);
      setNotes(n.data.items || []);
      setWishlist(w.data || []);
      setProfile({
        name: user?.name || '',
        phone: user?.phone || '',
        subscribedToOffers: !!user?.subscribedToOffers,
      });
      setAddresses(user?.addresses || []);
    } catch (e) {
      toast.error(e.userMessage || 'Could not load your account data.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  const saveProfile = async (e) => {
    e?.preventDefault();
    try {
      await api.put('/auth/me', { ...profile, addresses });
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.userMessage || 'Could not update profile.');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/customer/password', password);
      toast.success(data.message);
      setPassword({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.userMessage || 'Could not change password.');
    }
  };

  const createTicket = async (e) => {
    e.preventDefault();
    try {
      await api.post('/customer/tickets', ticket);
      setTicket({ subject: '', category: 'other', message: '' });
      toast.success('Support ticket created.');
      load();
    } catch (err) {
      toast.error(err.userMessage || 'Could not create ticket.');
    }
  };

  const createCustom = async (e) => {
    e.preventDefault();
    try {
      await api.post('/customer/customizations', custom);
      setCustom({ kind: 'jewelry', description: '', budget: '' });
      toast.success('Personalized request submitted.');
      load();
    } catch (err) {
      toast.error(err.userMessage || 'Could not submit request.');
    }
  };

  const confirmCancelOrder = async () => {
    if (!cancelOrderId) return;
    try {
      await api.post(`/customer/orders/${cancelOrderId}/cancel`);
      toast.success('Order cancelled.');
      setCancelOrderId('');
      load();
    } catch (err) {
      toast.error(err.userMessage || 'This order cannot be cancelled.');
      setCancelOrderId('');
    }
  };

  const submitReturnRequest = async (e) => {
    e.preventDefault();
    if (!returnOrderId) return;
    if (returnReason.trim().length < 5) {
      toast.error('Return reason must be at least 5 characters.');
      return;
    }
    try {
      await api.post(`/orders/${returnOrderId}/return`, { reason: returnReason.trim() });
      toast.success('Return request submitted.');
      setReturnOrderId('');
      setReturnReason('');
      load();
    } catch (err) {
      toast.error(err.userMessage || 'Could not submit return request.');
    }
  };

  const markRead = async (id) => {
    try {
      await api.put(`/customer/notifications/${id}/read`);
      load();
    } catch (err) {
      toast.error(err.userMessage || 'Could not update notification.');
    }
  };

  const tabs = [
    ['overview', 'Overview'],
    ['profile', 'Profile & Security'],
    ['orders', 'Orders'],
    ['wishlist', 'Saved Plates'],
    ['reviews', 'Reviews'],
    ['custom', 'Personalized Requests'],
    ['support', 'Bench Notes'],
    ['notifications', 'Notifications'],
  ];

  return (
    <main className="catalogue-page">
      <div className="catalogue-page-head">
        <h1 className="font-display text-4xl md:text-5xl">
          Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
        </h1>
        <p className="mt-2 text-sm ink-soft">
          Your orders, personal details, and bespoke workshop requests in one place.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-[228px_1fr]">
        <aside className={`${panel} h-fit p-3`}>
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className="dashboard-tab"
            >
              {label}
            </button>
          ))}
        </aside>

        <section className="min-w-0">
          {busy && (
            <p className="mb-3 text-sm ink-muted">
              Loading your account…
            </p>
          )}

          {tab === 'overview' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className={panel}>
                <p className="text-xs font-medium ink-muted">Orders</p>
                <p className="mt-2 text-3xl font-display">{orders.length}</p>
              </div>
              <div className={panel}>
                <p className="text-xs font-medium ink-muted">Saved pieces</p>
                <p className="mt-2 text-3xl font-display">{wishlist.length}</p>
              </div>
              <div className={panel}>
                <p className="text-xs font-medium ink-muted">Open notes</p>
                <p className="mt-2 text-3xl font-display">
                  {tickets.filter((t) => !['resolved', 'closed'].includes(t.status)).length}
                </p>
              </div>
              <div className={`${panel} sm:col-span-3`}>
                <h2 className="mb-4 font-display text-2xl">Recent orders</h2>
                {orders.slice(0, 4).length ? (
                  orders.slice(0, 4).map((o) => (
                    <div
                      key={o._id}
                      className="flex flex-wrap justify-between gap-2 py-3 text-sm border-t hairline-rule"
                    >
                      <span className="font-medium">{o.orderNumber}</span>
                      <span className="capitalize ink-soft">
                        {o.orderStatus}
                      </span>
                      <strong className="ink-brass">
                        Rs. {Number(o.totalPrice).toLocaleString('en-PK')}
                      </strong>
                    </div>
                  ))
                ) : (
                  <p className="text-sm ink-muted">
                    You have not placed an order yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <form onSubmit={saveProfile} className={panel}>
                <h2 className="mb-4 font-display text-2xl">Personal details</h2>
                <label className="mb-3 block text-sm">
                  Full name
                  <input
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    required
                    maxLength={120}
                  />
                </label>
                <label className="mb-3 block text-sm">
                  Phone
                  <input
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    maxLength={40}
                  />
                </label>
                <label className="mb-5 flex items-center gap-2 text-sm ink-soft">
                  <input
                    type="checkbox"
                    checked={profile.subscribedToOffers}
                    onChange={(e) => setProfile({ ...profile, subscribedToOffers: e.target.checked })}
                  />
                  Receive seasonal catalogue dispatches &amp; previews
                </label>
                <button type="submit" className="btn-primary">
                  Save profile
                </button>
                <p className="mt-3 text-xs ink-muted">
                  Signed in as {user?.email}
                </p>
              </form>

              <form onSubmit={changePassword} className={panel}>
                <h2 className="mb-4 font-display text-2xl">Change password</h2>
                <label className="mb-3 block text-sm">
                  Current password
                  <input
                    type="password"
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    value={password.currentPassword}
                    onChange={(e) => setPassword({ ...password, currentPassword: e.target.value })}
                    required
                    autoComplete="current-password"
                  />
                </label>
                <label className="mb-5 block text-sm">
                  New password
                  <input
                    type="password"
                    minLength={8}
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    value={password.newPassword}
                    onChange={(e) => setPassword({ ...password, newPassword: e.target.value })}
                    required
                    autoComplete="new-password"
                  />
                </label>
                <button type="submit" className="btn-primary">
                  Update password
                </button>
              </form>

              <div className={`${panel} lg:col-span-2`}>
                <h2 className="mb-3 font-display text-2xl">Saved addresses</h2>
                {addresses.map((a, i) => (
                  <div
                    key={a._id || i}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm border-t hairline-rule"
                  >
                    <div>
                      <strong>
                        {a.label || 'Address'}
                        {a.isDefault ? ' · Default' : ''}
                      </strong>
                      <p className="ink-soft">
                        {a.fullName} · {a.phone}
                      </p>
                      <p className="ink-muted">
                        {a.street}, {a.city}
                        {a.province ? `, ${a.province}` : ''} {a.postalCode}
                      </p>
                    </div>
                    <div className="flex gap-3 text-xs font-medium">
                      <button
                        type="button"
                        className="underline bg-transparent border-0 cursor-pointer"
                        onClick={() => {
                          setEditingAddress(i);
                          setAddressForm({ ...a });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="underline ink-oxblood bg-transparent border-0 cursor-pointer"
                        onClick={() => setAddresses(addresses.filter((_, idx) => idx !== i))}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        className="underline bg-transparent border-0 cursor-pointer"
                        onClick={() => setAddresses(addresses.map((x, idx) => ({ ...x, isDefault: idx === i })))}
                      >
                        Set default
                      </button>
                    </div>
                  </div>
                ))}
                {!addresses.length && (
                  <p className="mb-3 text-sm ink-muted">
                    No saved addresses yet.
                  </p>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const next = { ...addressForm };
                    if (!next.isDefault && !addresses.length) next.isDefault = true;
                    const list =
                      editingAddress >= 0
                        ? addresses.map((a, i) =>
                            i === editingAddress ? next : next.isDefault ? { ...a, isDefault: false } : a
                          )
                        : [
                            ...addresses.map((a) => (next.isDefault ? { ...a, isDefault: false } : a)),
                            { ...next, isDefault: next.isDefault || !addresses.length },
                          ];
                    setAddresses(list);
                    setAddressForm({
                      label: 'Home',
                      fullName: '',
                      phone: '',
                      street: '',
                      city: '',
                      province: '',
                      postalCode: '',
                      isDefault: false,
                    });
                    setEditingAddress(-1);
                  }}
                  className="mt-4 grid gap-3 pt-4 sm:grid-cols-2 border-t hairline-rule"
                >
                  <input
                    className="px-3.5 py-2.5 text-sm"
                    placeholder="Label (Home, Work…)"
                    required
                    value={addressForm.label || ''}
                    onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })}
                  />
                  <input
                    className="px-3.5 py-2.5 text-sm"
                    placeholder="Full name"
                    required
                    value={addressForm.fullName || ''}
                    onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                  />
                  <input
                    className="px-3.5 py-2.5 text-sm"
                    placeholder="Phone"
                    required
                    value={addressForm.phone || ''}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                  />
                  <input
                    className="px-3.5 py-2.5 text-sm"
                    placeholder="Street address"
                    required
                    value={addressForm.street || ''}
                    onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                  />
                  <input
                    className="px-3.5 py-2.5 text-sm"
                    placeholder="City"
                    required
                    value={addressForm.city || ''}
                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                  />
                  <input
                    className="px-3.5 py-2.5 text-sm"
                    placeholder="Province"
                    value={addressForm.province || ''}
                    onChange={(e) => setAddressForm({ ...addressForm, province: e.target.value })}
                  />
                  <input
                    className="px-3.5 py-2.5 text-sm"
                    placeholder="Postal code"
                    value={addressForm.postalCode || ''}
                    onChange={(e) => setAddressForm({ ...addressForm, postalCode: e.target.value })}
                  />
                  <label className="flex items-center gap-2 text-sm ink-soft">
                    <input
                      type="checkbox"
                      checked={!!addressForm.isDefault}
                      onChange={(e) => setAddressForm({ ...addressForm, isDefault: e.target.checked })}
                    />
                    Default address
                  </label>
                  <button type="submit" className="btn-primary sm:col-span-2">
                    {editingAddress >= 0 ? 'Save address changes' : 'Add address'}
                  </button>
                </form>

                <button type="button" onClick={saveProfile} className="btn-secondary mt-3">
                  Save address book
                </button>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className={panel}>
              <h2 className="mb-4 font-display text-2xl">Your orders</h2>
              {orders.length ? (
                orders.map((o) => (
                  <article key={o._id} className="py-5 border-t hairline-rule">
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <strong className="font-display text-xl">{o.orderNumber}</strong>
                        <p className="mt-1 text-xs ink-muted">
                          {new Date(o.createdAt).toLocaleDateString()} · Payment: {o.paymentStatus}
                        </p>
                      </div>
                      <div className="text-right">
                        <strong className="ink-brass">
                          Rs. {Number(o.totalPrice).toLocaleString('en-PK')}
                        </strong>
                        <p className="text-xs font-medium capitalize">{o.orderStatus}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {o.items?.map((it, i) => (
                        <span key={i} className="paper-box px-2.5 py-1 text-xs">
                          {it.name}
                          {it.variantSku ? ` · ${it.variantSku}` : ''} × {it.quantity}
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {['pending', 'confirmed', 'processing', 'shipped', 'delivered'].map((step, i) => {
                        const cancelledOrReturned = ['cancelled', 'returned'].includes(o.orderStatus);
                        const reached =
                          !cancelledOrReturned &&
                          ['pending', 'confirmed', 'processing', 'shipped', 'delivered'].indexOf(o.orderStatus) >= i;
                        return (
                          <span key={step} className="dashboard-step" data-reached={reached}>
                            {step}
                          </span>
                        );
                      })}
                      {o.orderStatus === 'cancelled' && (
                        <span className="catalogue-badge-oxblood">Cancelled</span>
                      )}
                      {o.orderStatus === 'returned' && (
                        <span className="catalogue-badge-green">Returned</span>
                      )}
                    </div>

                    {['pending', 'confirmed'].includes(o.orderStatus) && (
                      <button type="button" onClick={() => setCancelOrderId(o._id)} className="btn-secondary mt-3">
                        Cancel order
                      </button>
                    )}
                    {o.orderStatus === 'delivered' && !o.returnRequested && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturnOrderId(o._id);
                          setReturnReason('');
                        }}
                        className="btn-secondary mt-3 ml-2"
                      >
                        Request return
                      </button>
                    )}
                    {o.returnRequested && (
                      <span className="catalogue-alert-brass mt-3 ml-2 inline-block py-1 px-3 text-xs">
                        Return requested: {o.returnReason}
                      </span>
                    )}
                  </article>
                ))
              ) : (
                <p className="text-sm ink-muted">
                  No orders to show.
                </p>
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div className={panel}>
              <h2 className="mb-4 font-display text-2xl">Saved plates</h2>
              {wishlist.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {wishlist.map((p) => (
                    <div key={p._id} className="flex gap-3 p-3 border hairline-rule">
                      <img
                        src={getProductImageSrc(p)}
                        alt={p.name}
                        className="h-20 w-16 object-cover shrink-0 bag-drawer-thumb"
                      />
                      <div className="min-w-0">
                        <Link to={`/product/${p.slug}`} className="font-display text-lg hover:underline block truncate">
                          {p.name}
                        </Link>
                        <p className="text-sm font-medium ink-brass">
                          Rs. {Number(p.price).toLocaleString('en-PK')}
                        </p>
                        <button
                          type="button"
                          className="mt-2 text-xs underline ink-muted bg-transparent border-0 cursor-pointer"
                          onClick={async () => {
                            try {
                              await api.delete('/customer/wishlist', { data: { productId: p._id } });
                              load();
                            } catch (err) {
                              toast.error(err.userMessage || 'Could not update saved plates.');
                            }
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm ink-muted">
                  No saved plates yet.
                </p>
              )}
            </div>
          )}

          {tab === 'reviews' && <ReviewsPanel />}

          {tab === 'custom' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <form onSubmit={createCustom} className={panel}>
                <h2 className="mb-4 font-display text-2xl">Personalized piece or gift</h2>
                <label className="mb-3 block text-sm">
                  Request type
                  <select
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    value={custom.kind}
                    onChange={(e) => setCustom({ ...custom, kind: e.target.value })}
                  >
                    <option value="jewelry">Jewellery</option>
                    <option value="gift">Gift</option>
                    <option value="engraving">Engraving</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="mb-3 block text-sm">
                  Describe what you have in mind
                  <textarea
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    rows={5}
                    minLength={10}
                    required
                    value={custom.description}
                    onChange={(e) => setCustom({ ...custom, description: e.target.value })}
                  />
                </label>
                <label className="mb-5 block text-sm">
                  Budget (PKR, optional)
                  <input
                    type="number"
                    min="0"
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    value={custom.budget}
                    onChange={(e) => setCustom({ ...custom, budget: e.target.value })}
                  />
                </label>
                <button type="submit" className="btn-primary">
                  Submit request
                </button>
              </form>

              <div className={panel}>
                <h2 className="mb-4 font-display text-2xl">Your requests</h2>
                {customs.length ? (
                  customs.map((c) => (
                    <div key={c._id} className="py-3 border-t hairline-rule">
                      <div className="flex justify-between gap-2">
                        <strong className="capitalize">{c.kind}</strong>
                        <span className="text-xs font-medium capitalize ink-brass">
                          {c.status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm ink-soft">
                        {c.description}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm ink-muted">
                    No personalized requests yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <form onSubmit={createTicket} className={panel}>
                <h2 className="mb-4 font-display text-2xl">Write to the bench</h2>
                <label className="mb-3 block text-sm">
                  Subject
                  <input
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    required
                    maxLength={160}
                    value={ticket.subject}
                    onChange={(e) => setTicket({ ...ticket, subject: e.target.value })}
                  />
                </label>
                <label className="mb-3 block text-sm">
                  Topic
                  <select
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    value={ticket.category}
                    onChange={(e) => setTicket({ ...ticket, category: e.target.value })}
                  >
                    <option value="order">Order</option>
                    <option value="product">Product</option>
                    <option value="payment">Payment</option>
                    <option value="return">Return</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="mb-5 block text-sm">
                  Message
                  <textarea
                    className="mt-1 w-full px-3.5 py-2.5 text-sm"
                    rows={4}
                    required
                    minLength={3}
                    value={ticket.message}
                    onChange={(e) => setTicket({ ...ticket, message: e.target.value })}
                  />
                </label>
                <button type="submit" className="btn-primary">
                  Create note
                </button>
              </form>

              <div className={panel}>
                <h2 className="mb-4 font-display text-2xl">Your tickets</h2>
                {tickets.length ? (
                  tickets.map((t) => (
                    <div key={t._id} className="py-3 border-t hairline-rule">
                      <div className="flex justify-between gap-2">
                        <strong>{t.subject}</strong>
                        <span className="text-xs font-medium capitalize ink-brass">
                          {t.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs ink-muted">
                        {t.messages?.length || 0} messages · {new Date(t.updatedAt).toLocaleDateString()}
                      </p>
                      {t.messages?.map((m, i) => (
                        <p key={i} className="mt-2 p-2.5 text-sm paper-box">
                          <b>{m.authorRole === 'customer' ? 'You' : 'Aurenza workshop'}:</b> {m.body}
                        </p>
                      ))}
                      {!['resolved', 'closed'].includes(t.status) && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            try {
                              await api.post(`/customer/tickets/${t._id}/replies`, {
                                message: ticketReplies[t._id] || '',
                              });
                              setTicketReplies({ ...ticketReplies, [t._id]: '' });
                              toast.success('Reply sent.');
                              load();
                            } catch (err) {
                              toast.error(err.userMessage || 'Could not send reply.');
                            }
                          }}
                          className="mt-3 flex gap-2"
                        >
                          <input
                            className="min-w-0 flex-1 px-3 py-2 text-sm"
                            placeholder="Write a reply"
                            value={ticketReplies[t._id] || ''}
                            onChange={(e) => setTicketReplies({ ...ticketReplies, [t._id]: e.target.value })}
                            required
                            minLength={2}
                          />
                          <button type="submit" className="btn-secondary">
                            Reply
                          </button>
                        </form>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm ink-muted">
                    No support tickets.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className={panel}>
              <h2 className="mb-4 font-display text-2xl">Notifications</h2>
              {notes.length ? (
                notes.map((n) => (
                  <div
                    key={n._id}
                    className="flex justify-between gap-4 py-3 border-t hairline-rule"
                  >
                    <div>
                      <strong>{n.title}</strong>
                      <p className="mt-1 text-sm ink-soft">
                        {n.message}
                      </p>
                      <p className="mt-1 text-xs ink-muted">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {!n.readAt && (
                      <button
                        type="button"
                        onClick={() => markRead(n._id)}
                        className="shrink-0 text-xs underline bg-transparent border-0 cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm ink-muted">
                  You are all caught up.
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(cancelOrderId)}
        title="Cancel this order?"
        message="This will request immediate cancellation before dispatch."
        confirmLabel="Cancel order"
        danger
        onCancel={() => setCancelOrderId('')}
        onConfirm={confirmCancelOrder}
      />

      {returnOrderId && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Request return">
          <form onSubmit={submitReturnRequest} className="admin-modal max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b hairline-rule pb-3">
              <h2 className="font-display text-2xl">Request return</h2>
              <button
                type="button"
                onClick={() => setReturnOrderId('')}
                className="atelier-action-btn"
              >
                Close
              </button>
            </div>
            <div>
              <label htmlFor="customer-return-reason" className="block text-xs font-medium ink-soft mb-1.5">
                Reason for return *
              </label>
              <textarea
                id="customer-return-reason"
                rows={3}
                minLength={5}
                required
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Describe sizing issue, finish concern, or transit damage…"
                className="w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setReturnOrderId('')} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Submit return request
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

function ReviewsPanel() {
  const [reviews, setReviews] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ productId: '', rating: 5, title: '', body: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/customer/reviews'), api.get('/customer/orders')])
      .then(async ([r, o]) => {
        setReviews(r.data);
        const ids = [
          ...new Set(
            (o.data.items || [])
              .filter((x) => x.orderStatus === 'delivered')
              .flatMap((x) => x.items || [])
              .map((x) => x.product)
          ),
        ];
        const ps = await Promise.all(ids.map((id) => api.get(`/products/${id}`).catch(() => null)));
        setProducts(ps.filter(Boolean).map((x) => x.data));
      })
      .catch(() => {});
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/customer/reviews', form);
      toast.success('Review submitted for moderation.');
      setForm({ productId: '', rating: 5, title: '', body: '' });
      const r = await api.get('/customer/reviews');
      setReviews(r.data);
    } catch (err) {
      toast.error(err.userMessage || 'Could not submit review.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={submit} className={panel}>
        <h2 className="mb-4 font-display text-2xl">Review a delivered purchase</h2>
        <label className="mb-3 block text-sm">
          Product
          <select
            required
            className="mt-1 w-full px-3.5 py-2.5 text-sm"
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}
          >
            <option value="">Choose a product</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="mb-3 block text-sm">
          Rating
          <select
            className="mt-1 w-full px-3.5 py-2.5 text-sm"
            value={form.rating}
            onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} / 5
              </option>
            ))}
          </select>
        </label>
        <label className="mb-3 block text-sm">
          Title
          <input
            className="mt-1 w-full px-3.5 py-2.5 text-sm"
            maxLength={120}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </label>
        <label className="mb-5 block text-sm">
          Your review
          <textarea
            required
            minLength={3}
            maxLength={3000}
            rows={4}
            className="mt-1 w-full px-3.5 py-2.5 text-sm"
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
        </label>
        <button type="submit" disabled={busy || !products.length} className="btn-primary">
          Submit review
        </button>
        <p className="mt-3 text-xs ink-muted">
          Only delivered purchases are eligible. Reviews appear publicly after moderation.
        </p>
      </form>

      <div className={panel}>
        <h2 className="mb-4 font-display text-2xl">Your reviews</h2>
        {reviews.length ? (
          reviews.map((r) => (
            <div key={r._id} className="py-3 border-t hairline-rule">
              <div className="flex justify-between gap-2">
                <strong>{r.product?.name || 'Product'}</strong>
                <span className="text-xs font-medium capitalize ink-brass">
                  {r.status}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm mt-1">
                <span className="inline-flex items-center gap-0.5 ink-brass" aria-label={`${r.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={13}
                      strokeWidth={1.5}
                      fill={n <= r.rating ? 'currentColor' : 'none'}
                    />
                  ))}
                </span>
                {r.title && <span>{r.title}</span>}
              </div>
              <p className="mt-1 text-sm ink-soft">
                {r.body}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm ink-muted">
            No reviews submitted yet.
          </p>
        )}
      </div>
    </div>
  );
}
