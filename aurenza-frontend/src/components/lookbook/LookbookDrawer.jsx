import { memo } from 'react';
import { X } from 'lucide-react';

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
    <>
      {drawer && (
        <div
          className="lb-drawer-backdrop"
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <div
        id="lb-drawer"
        className="lb-drawer"
        aria-hidden={!drawer}
        inert={!drawer ? '' : undefined}
      >
        <div className="lb-drawer-top">
          <span className="lb-cap font-medium ink-brass">
            Piece Index · {items.length} Pieces
          </span>
          <button
            type="button"
            className="lb-drawer-close"
            onClick={onClose}
            aria-label="Close piece archive"
          >
            Close <X size={13} strokeWidth={1.5} />
          </button>
        </div>
        <ol className="lb-drawer-list">
          {items.map((it, i) => (
            <li key={it.id}>
              <button
                type="button"
                className="lb-drawer-item"
                aria-current={i === active}
                onClick={() => onSelect(i)}
              >
                <span className="lb-cap">{pad(i + 1)}</span>
                <span className="lb-drawer-thumb">
                  <img src={it.image} alt="" loading="lazy" />
                </span>
                <span className="lb-drawer-info">
                  <span className="lb-drawer-name font-display">{it.name}</span>
                  <span className="lb-drawer-meta">
                    {it.category ? `${it.category} · ` : ''}{money(it.price)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
};

export default memo(LookbookDrawer);
