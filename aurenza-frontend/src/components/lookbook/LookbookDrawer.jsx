import { memo } from 'react';

const pad = (n) => String(n).padStart(2, '0');
const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

const LookbookDrawer = ({
  drawer,
  onClose,
  items,
  active,
  onSelect,
}) => {
  return (
    <div
      id="lb-drawer"
      className="lb-drawer"
      aria-hidden={!drawer}
      inert={!drawer ? '' : undefined}
    >
      <div className="lb-drawer-top">
        <span className="lb-cap">Pieces · Vol. 01</span>
        <button
          type="button"
          className="lb-pill"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      <ol className="lb-drawer-list">
        {items.map((it, i) => (
          <li key={it.id} style={{ '--i': i }}>
            <button
              type="button"
              className="lb-drawer-item"
              aria-current={i === active}
              onClick={() => onSelect(i)}
            >
              <span className="lb-cap">{pad(i + 1)}</span>
              <span className="lb-drawer-name font-display">{it.name}</span>
              <span className="lb-drawer-meta">
                {it.category ? `${it.category} · ` : ''}{money(it.price)}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default memo(LookbookDrawer);
