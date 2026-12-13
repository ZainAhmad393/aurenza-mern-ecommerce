import { useEffect, useMemo, useState } from 'react';
import { Reorder } from 'framer-motion';
import toast from 'react-hot-toast';
import { getAdminHero, setHeroOrder, updateHeroSettings } from '../../api/hero';
import LookbookHero from '../../components/lookbook/LookbookHero';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';

const modeMap = { products: 'products', collections: 'collections', combos: 'combos' };

export default function AdminHero() {
  const [data, setData] = useState(null);
  const [mode, setMode] = useState('products');
  const [autoplayMs, setAutoplayMs] = useState(5000);
  const [maxItems, setMaxItems] = useState(9);
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingMode, setPendingMode] = useState('');

  useEffect(() => {
    getAdminHero()
      .then(({ data: payload }) => {
        setData(payload);
        setMode(payload.settings.mode);
        setAutoplayMs(payload.settings.autoplayMs);
        setMaxItems(payload.settings.maxItems);
        const candidates = payload[payload.settings.mode === 'collections' ? 'collections' : payload.settings.mode];
        setSelected(candidates.filter((item) => item.showInHero).sort((a, b) => a.heroOrder - b.heroOrder));
      })
      .catch((error) => toast.error(error.userMessage || 'Could not load hero settings.'));
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const candidates = useMemo(() => {
    if (!data) return [];
    const key = mode === 'collections' ? 'collections' : mode;
    return (data[key] || []).filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  }, [data, mode, search]);

  const previewItems = useMemo(
    () =>
      selected.map((item) => ({
        id: item.id,
        type: mode === 'collections' ? 'collection' : mode === 'combos' ? 'combo' : 'product',
        name: item.name,
        subtitle: item.price ? `Rs. ${item.price}` : '',
        price: item.price || 0,
        image: item.image,
        cutout: item.image,
        href: '#',
        inStock: true,
      })),
    [selected, mode]
  );

  const changeMode = (next) => {
    if (next === mode) return;
    setPendingMode(next);
  };

  const confirmModeChange = () => {
    if (!pendingMode) return;
    setMode(pendingMode);
    const candidatesForMode = data?.[pendingMode === 'collections' ? 'collections' : pendingMode] || [];
    setSelected(candidatesForMode.filter((item) => item.showInHero).sort((a, b) => a.heroOrder - b.heroOrder));
    setDirty(true);
    setPendingMode('');
  };

  const toggleItem = (item) => {
    const exists = selected.some((selectedItem) => selectedItem.id === item.id);
    if (!exists && selected.length >= maxItems) return;
    setSelected((current) =>
      exists
        ? current.filter((selectedItem) => selectedItem.id !== item.id)
        : [...current, item]
    );
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await updateHeroSettings({ mode: modeMap[mode], autoplayMs, maxItems });
      await setHeroOrder(mode === 'collections' ? 'collections' : mode, selected.map((item) => item.id));
      toast.success('Hero updated.');
      setDirty(false);
    } catch (error) {
      toast.error(error.userMessage || 'Could not save hero.');
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <div className="paper-box p-6 text-sm ink-muted">Loading hero settings…</div>;

  return (
    <div className="pb-24">
      <h1 className="mb-6 text-3xl font-display">Homepage Hero</h1>
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <section className="space-y-6">
          <div className="paper-box p-5">
            <p className="text-xs font-medium ink-muted mb-3">Hero mode</p>
            <div className="flex gap-2" role="group" aria-label="Hero mode">
              {['products', 'collections', 'combos'].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={mode === value ? 'btn-primary' : 'btn-secondary'}
                  aria-pressed={mode === value}
                  onClick={() => changeMode(value)}
                >
                  {value[0].toUpperCase() + value.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="paper-box p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-xs font-medium ink-muted">
                Selected items <span aria-live="polite">{selected.length} / {maxItems}</span>
              </p>
              <button type="button" className="btn-secondary" onClick={() => setDrawer(true)}>
                Add items
              </button>
            </div>
            <Reorder.Group
              axis="y"
              values={selected}
              onReorder={(items) => {
                setSelected(items);
                setDirty(true);
              }}
              className="space-y-2"
            >
              {selected.map((item) => (
                <Reorder.Item
                  key={item.id}
                  value={item}
                  className="paper-box flex items-center gap-3 p-3"
                >
                  <span aria-label="Drag handle" className="cursor-grab select-none ink-muted">
                    ::
                  </span>
                  {item.image && <img src={item.image} alt="" className="h-14 w-14 object-cover bag-drawer-thumb" />}
                  <strong className="flex-1 font-display text-lg">{item.name}</strong>
                  <button type="button" className="btn-secondary" onClick={() => toggleItem(item)}>
                    Remove
                  </button>
                </Reorder.Item>
              ))}
            </Reorder.Group>
            {selected.length === 0 && (
              <p className="text-sm ink-muted">No hero items selected.</p>
            )}
          </div>

          <div className="paper-box p-5">
            <label className="text-xs font-medium ink-muted block" htmlFor="hero-timer">
              Timer: {Math.round(autoplayMs / 1000)} seconds
            </label>
            <input
              id="hero-timer"
              type="range"
              min="3000"
              max="15000"
              step="100"
              value={autoplayMs}
              onChange={(event) => {
                setAutoplayMs(Number(event.target.value));
                setDirty(true);
              }}
              className="mt-4 w-full"
            />
            <p className="mt-2 text-sm ink-muted">
              Moves to the next plate every {Math.round(autoplayMs / 1000)} seconds.
            </p>
          </div>
        </section>

        <aside className="paper-box h-[520px] overflow-hidden">
          <p className="text-xs font-medium ink-muted p-4 border-b hairline-rule">Live preview</p>
          <div className="admin-hero-preview">
            <LookbookHero source="static" previewItems={previewItems} fallback={null} />
          </div>
        </aside>
      </div>

      {drawer && (
        <div
          className="fixed inset-y-0 right-0 z-[80] w-full max-w-md border-l hairline-rule p-5 bg-[var(--paper)] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Add hero items"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl">Add items</h2>
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              Close
            </button>
          </div>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search items"
            className="mb-4 w-full px-3 py-2 text-sm"
          />
          <div className="space-y-2">
            {candidates.map((item) => {
              const checked = selected.some((selectedItem) => selectedItem.id === item.id);
              const disabled = !item.eligible || (!checked && selected.length >= maxItems);
              return (
                <label
                  key={item.id}
                  className={`paper-box flex items-center gap-3 p-3 ${disabled ? 'opacity-50' : ''}`}
                >
                  <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggleItem(item)} />
                  {item.image && <img src={item.image} alt="" className="h-12 w-12 object-cover bag-drawer-thumb" />}
                  <span className="flex-1 text-sm">{item.name}</span>
                  {!item.eligible && <span className="text-xs ink-oxblood">Missing image</span>}
                </label>
              );
            })}
          </div>
        </div>
      )}

      <div className="admin-save-bar">
        <span className="mr-auto text-sm ink-muted">
          {dirty ? 'Unsaved changes' : 'No unsaved changes'}
        </span>
        <button type="button" className="btn-primary" disabled={!dirty || saving} onClick={save}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(pendingMode)}
        title={`Switch hero mode to ${pendingMode}?`}
        message="The curated item list will update to match the selected mode until you save."
        confirmLabel="Switch mode"
        onCancel={() => setPendingMode('')}
        onConfirm={confirmModeChange}
      />
    </div>
  );
}
