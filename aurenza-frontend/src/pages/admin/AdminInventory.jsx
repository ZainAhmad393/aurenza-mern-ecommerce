import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';

const STOCK_FILTERS = [
  { id: 'all', label: 'All plates' },
  { id: 'low', label: 'Low stock (≤ 5)' },
  { id: 'out', label: 'Out of stock' },
];

export default function AdminInventory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [values, setValues] = useState({});
  const [variantValues, setVariantValues] = useState({});
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [pendingAdjust, setPendingAdjust] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api.get('/admin/inventory');
      const list = r.data || [];
      setItems(list);
      setValues(Object.fromEntries(list.map((p) => [p._id, p.stock])));
      const vMap = {};
      list.forEach((p) => {
        (p.variants || []).forEach((v) => {
          vMap[`${p._id}::${v.sku}`] = v.stock;
        });
      });
      setVariantValues(vMap);
    } catch (e) {
      setError(e.userMessage || 'Could not load inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((p) => {
      if (filter === 'out' && p.stock > 0) return false;
      if (filter === 'low' && (p.stock <= 0 || p.stock > 5)) return false;
      if (!q) return true;
      const matchName = String(p.name || '').toLowerCase().includes(q);
      const matchSku = String(p.sku || '').toLowerCase().includes(q);
      const matchVar = (p.variants || []).some((v) =>
        `${v.sku} ${v.name || ''}`.toLowerCase().includes(q)
      );
      return matchName || matchSku || matchVar;
    });
  }, [items, search, filter]);

  const requestUpdate = (product, variant = null) => {
    const raw = variant
      ? variantValues[`${product._id}::${variant.sku}`]
      : values[product._id];
    const stock = Number(raw);
    if (!Number.isInteger(stock) || stock < 0) {
      toast.error('Stock must be a non-negative whole number.');
      return;
    }
    setPendingAdjust({ product, variant, stock });
  };

  const confirmUpdate = async () => {
    if (!pendingAdjust) return;
    const { product, variant, stock } = pendingAdjust;
    try {
      await api.put(`/admin/inventory/${product._id}`, {
        stock,
        variantSku: variant?.sku,
        reason: variant
          ? `Admin inline variant adjustment (${variant.sku})`
          : 'Admin inventory page adjustment',
      });
      toast.success('Stock updated and movement recorded.');
      setPendingAdjust(null);
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update stock.');
      setPendingAdjust(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display">Inventory</h1>
          <p className="mt-1 text-sm ink-muted">
            Adjust plate and variant stock levels with an auditable movement ledger.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={load}>
          Refresh
        </button>
      </div>

      <div className="paper-box mb-5 p-4 flex flex-wrap items-center justify-between gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search plate name, SKU, or variant…"
          aria-label="Search inventory"
          className="px-3 py-2 text-sm min-w-[220px] flex-1 max-w-md"
        />
        <div className="flex flex-wrap gap-2">
          {STOCK_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className="chip"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="catalogue-alert-error mb-4 text-sm">
          {error}{' '}
          <button type="button" onClick={load} className="ml-2 underline">
            Retry
          </button>
        </div>
      )}
      {loading && <p className="mb-4 text-sm ink-muted">Loading inventory…</p>}

      <div className="space-y-3">
        {filteredItems.map((p) => {
          const activeVariants = (p.variants || []).filter((v) => v.isActive !== false);
          return (
            <div key={p._id} className="paper-box p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-[200px] flex-1">
                  <p className="font-display text-lg">{p.name}</p>
                  <p className="text-sm ink-muted">
                    {p.category?.name} · SKU: {p.sku || '—'}
                    {activeVariants.length ? ` · ${activeVariants.length} active variants` : ''}
                  </p>
                  <p className={`text-xs ${p.stock <= 5 ? 'ink-oxblood font-medium' : 'ink-muted'}`}>
                    {p.stock <= 0 ? 'Out of stock' : p.stock <= 5 ? 'Low stock' : 'In stock'} · {p.stock} total units
                  </p>
                </div>

                {!activeVariants.length && (
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={`Stock for ${p.name}`}
                      type="number"
                      min="0"
                      step="1"
                      value={values[p._id] ?? p.stock}
                      onChange={(e) => setValues({ ...values, [p._id]: e.target.value })}
                      className="w-24 px-3 py-2 text-center text-sm"
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => requestUpdate(p)}
                    >
                      Save stock
                    </button>
                  </div>
                )}
              </div>

              {activeVariants.length > 0 && (
                <div className="pt-3 border-t hairline-rule grid gap-2">
                  {activeVariants.map((v) => {
                    const key = `${p._id}::${v.sku}`;
                    return (
                      <div key={v.sku} className="flex flex-wrap items-center justify-between gap-3 text-sm py-1.5">
                        <div>
                          <span className="font-medium">{v.name || v.sku}</span>
                          <span className="text-xs ink-muted ml-2">({v.sku})</span>
                          {Number(v.stock || 0) <= 5 && (
                            <span className="text-xs ink-oxblood ml-2">
                              {v.stock <= 0 ? '· Sold out' : `· Only ${v.stock} left`}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            aria-label={`Stock for ${p.name} ${v.sku}`}
                            type="number"
                            min="0"
                            step="1"
                            value={variantValues[key] ?? v.stock}
                            onChange={(e) =>
                              setVariantValues({ ...variantValues, [key]: e.target.value })
                            }
                            className="w-20 px-2.5 py-1.5 text-center text-sm"
                          />
                          <button
                            type="button"
                            className="btn-secondary px-3 py-1.5 min-h-[34px]"
                            onClick={() => requestUpdate(p, v)}
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {!loading && !error && !filteredItems.length && (
          <div className="paper-box p-8 text-center text-sm ink-muted">
            No products match these inventory filters.
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingAdjust)}
        title="Confirm stock adjustment"
        message={
          pendingAdjust
            ? `Set stock for ${pendingAdjust.product.name}${
                pendingAdjust.variant ? ` (${pendingAdjust.variant.sku})` : ''
              } to ${pendingAdjust.stock} units?`
            : ''
        }
        confirmLabel="Save stock"
        onCancel={() => setPendingAdjust(null)}
        onConfirm={confirmUpdate}
      />
    </div>
  );
}
