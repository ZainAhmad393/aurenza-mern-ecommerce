import { forwardRef } from 'react';
import { Link } from 'react-router-dom';

const pad = (n) => String(n).padStart(2, '0');
const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

const CrossIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
);

const LookbookFocusSlip = forwardRef(function LookbookFocusSlip(
  {
    item,
    active,
    pairs = [],
    comboInfo = null,
    addedIds = [],
    onClose,
    onAddProduct,
    onAddAll,
    closeBtnRef,
    focusModelRef,
    slipRef,
    onSlipPointerEnter,
    onSlipPointerLeave,
  },
  ref
) {
  const isMainAdded = addedIds.includes(item.id);
  const pairItems = pairs.filter((p) => p && p.id !== item.id).slice(0, 3);
  const allIds = [item.id, ...pairItems.map((p) => p.id)];
  const isAllAdded = allIds.every((id) => addedIds.includes(id));

  // Compute subtotal of items from this slip that have been added
  const slipItems = [item, ...pairItems];
  const addedItemsFromSlip = slipItems.filter((it) => addedIds.includes(it.id));
  const subtotalAdded = addedItemsFromSlip.reduce((sum, it) => sum + (it.price || 0), 0);
  const totalFullPrice = slipItems.reduce((sum, it) => sum + (it.price || 0), 0);

  const hasCombo = Boolean(comboInfo?.comboPrice);
  const comboPrice = hasCombo ? comboInfo.comboPrice : totalFullPrice;
  const comboSaving = hasCombo ? Math.max(0, totalFullPrice - comboPrice) : 0;

  return (
    <div ref={ref} className="lb-focus" role="dialog" aria-modal="true" aria-label={`View piece: ${item.name}`}>
      <div className="lb-focus-top">
        <p className="lb-focus-cap font-display">
          <span>{pad(active + 1)}.</span> <i>{item.name}</i>
        </p>
        <button
          ref={closeBtnRef}
          type="button"
          className="lb-close"
          aria-label="Close piece view"
          onClick={onClose}
        >
          <CrossIcon />
        </button>
      </div>

      <div
        className="lb-focus-stage"
        onClick={(e) => {
          if (!e.target.closest('.lb-fig')) onClose();
        }}
      >
        <div
          ref={focusModelRef}
          className="lb-focus-model"
          style={{ '--foot': item.isCutout ? item.foot : 0 }}
        >
          <div className="lb-fig">
            {item.isCutout && <span className="lb-shadow" aria-hidden="true" />}
            <img
              className={item.isCutout ? 'lb-pic' : 'lb-pic is-card'}
              src={item.image}
              alt={item.name}
              draggable={false}
            />
          </div>
        </div>
      </div>

      {/* Right-hand receipt slip */}
      <aside
        ref={slipRef}
        className="lb-slip"
        aria-label="Piece details and pairings"
        onPointerEnter={onSlipPointerEnter}
        onPointerLeave={onSlipPointerLeave}
      >
        <header className="lb-slip-head">
          <p className="lb-slip-logo font-display">Aurenza</p>
          <p className="lb-cap">Vol. 01 · Till 0004 · Lahore</p>
          <p className="lb-cap">
            Piece {pad(active + 1)}: {item.name}
          </p>
        </header>

        <div className="lb-slip-scroll">
          {/* Main Item */}
          <ul className="lb-lines" role="list">
            <li className={`lb-line ${isMainAdded ? 'is-added' : ''}`}>
              <span className="lb-line-n lb-cap">01</span>
              <span className="lb-line-name lb-cap font-display">{item.name}</span>
              <span className="lb-line-price">{money(item.price)}</span>
              <span className="lb-line-kind lb-cap">{item.category}</span>
              <button
                type="button"
                className="lb-line-add"
                disabled={isMainAdded}
                aria-label={`${isMainAdded ? 'In bag' : 'Add to bag'}: ${item.name}`}
                onClick={() => onAddProduct(item.product || item)}
              >
                {isMainAdded ? 'In bag' : 'Add'}
              </button>
            </li>
          </ul>

          {/* Pairs well with */}
          {pairItems.length > 0 && (
            <div className="lb-pairs-section">
              <p className="lb-pairs-title lb-cap">Pairs well with</p>
              <ul className="lb-pairs-list" role="list">
                {pairItems.map((pair, idx) => {
                  const isPairAdded = addedIds.includes(pair.id);
                  return (
                    <li key={pair.id} className="lb-pair-item">
                      <div className="lb-pair-thumb">
                        <img src={pair.img || pair.image} alt={pair.name} loading="lazy" />
                      </div>
                      <div className="lb-pair-info">
                        <p className="lb-pair-name lb-cap">{pair.name}</p>
                        <p className="lb-pair-price">{money(pair.price)}</p>
                      </div>
                      <button
                        type="button"
                        className={`lb-line-add ${isPairAdded ? 'is-added' : ''}`}
                        disabled={isPairAdded}
                        onClick={() => onAddProduct(pair.product || pair)}
                      >
                        {isPairAdded ? 'In bag' : 'Add'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Product detail text link */}
          <div className="lb-details-link-wrap">
            <Link
              to={`/product/${item.slug}`}
              className="lb-details-link lb-cap"
              onClick={onClose}
            >
              Full details &rarr;
            </Link>
          </div>
        </div>

        {/* Totals & Add All */}
        <div className="lb-bundle">
          <dl className="lb-sum">
            {subtotalAdded > 0 && (
              <div>
                <dt className="lb-cap">Added Subtotal</dt>
                <dd>{money(subtotalAdded)}</dd>
              </div>
            )}
            {hasCombo && comboSaving > 0 && (
              <div>
                <dt className="lb-cap">Set saving</dt>
                <dd>−{money(comboSaving)}</dd>
              </div>
            )}
            <div className="lb-sum-total">
              <dt className="font-display">{hasCombo ? 'Set price' : 'Total'}</dt>
              <dd className="font-display">{money(hasCombo ? comboPrice : totalFullPrice)}</dd>
            </div>
          </dl>

          <button
            type="button"
            className={`lb-cta ${isAllAdded ? 'is-complete' : ''}`}
            onClick={() => onAddAll(slipItems)}
          >
            <span className="lb-cta-add">
              {pairItems.length > 0 ? 'Add all to bag' : 'Add to bag'}
            </span>
            <span className="lb-cta-done">All in your bag</span>
          </button>
        </div>

        <footer className="lb-slip-foot" aria-hidden="true">
          <span className="lb-code" />
          <span className="lb-cap">Thank you for choosing Aurenza.</span>
        </footer>
      </aside>
    </div>
  );
});

export default LookbookFocusSlip;
