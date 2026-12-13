import { forwardRef, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Star, X } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { getProductGalleryImages } from '../../utils/productImages';

const pad = (n) => String(n).padStart(2, '0');

const LookbookFocusSlip = forwardRef(function LookbookFocusSlip(
  {
    item,
    active,
    totalCount = 1,
    pairs = [],
    addedIds = [],
    isWished = false,
    onClose,
    onPrev,
    onNext,
    onAddProduct,
    onAddAll,
    onToggleWishlist,
    closeBtnRef,
    focusModelRef,
    slipRef,
    onSlipPointerEnter,
    onSlipPointerLeave,
  },
  ref
) {
  const { formatPrice } = useCurrency();
  const productData = item.product || item;
  const gallery = getProductGalleryImages({
    ...productData,
    images: item.images?.length ? item.images : productData.images?.length ? productData.images : [item.image],
    image: item.image,
  });

  const activeVariants = (item.variants || productData.variants || []).filter((v) => v.isActive !== false);
  const [selectedVariantSku, setSelectedVariantSku] = useState(
    () => activeVariants.find((v) => v.stock > 0)?.sku || ''
  );
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const frameRef = useRef(null);

  useEffect(() => {
    const vars = (item.variants || item.product?.variants || []).filter((v) => v.isActive !== false);
    setSelectedVariantSku(vars.find((v) => v.stock > 0)?.sku || '');
    setActivePhotoIdx(0);
    if (frameRef.current) {
      frameRef.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
    }
  }, [item.id]);

  const selectedVariant = activeVariants.find((v) => v.sku === selectedVariantSku);
  const displayPrice = Number(selectedVariant?.price ?? item.price ?? 0);
  const compareAt = Number(item.compareAt || productData.compareAtPrice || 0);
  const discountPct =
    compareAt > displayPrice && displayPrice > 0
      ? Math.round(((compareAt - displayPrice) / compareAt) * 100)
      : 0;

  const displayStock = selectedVariant
    ? selectedVariant.stock
    : activeVariants.length > 0
    ? activeVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
    : typeof item.stock === 'number'
    ? item.stock
    : item.inStock === false
    ? 0
    : 12;

  const isMainAdded = addedIds.includes(item.id);
  const pairItems = pairs.filter((p) => p && p.id !== item.id).slice(0, 3);
  const allIds = [item.id, ...pairItems.map((p) => p.id)];
  const isAllAdded = allIds.every((id) => addedIds.includes(id));

  const tryOnType = item.tryOnType || productData.tryOnType;
  const rating = Number(item.rating ?? productData.rating ?? 0);
  const numReviews = Number(item.numReviews ?? productData.numReviews ?? 0);
  const descriptionText =
    item.description ||
    productData.description ||
    'Hand-finished in our Lahore workshop with balanced proportions and warm gold plating.';

  const handleStageMove = (e) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    el.style.transform = `perspective(1000px) rotateX(${(-ny * 7).toFixed(2)}deg) rotateY(${(nx * 7).toFixed(2)}deg)`;
  };

  const resetStageTilt = () => {
    if (frameRef.current) {
      frameRef.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
    }
  };

  return (
    <div
      ref={ref}
      className="lb-focus"
      role="dialog"
      aria-modal="true"
      aria-label={`Piece showcase: ${item.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={slipRef}
        className="lb-showcase"
        onPointerEnter={onSlipPointerEnter}
        onPointerLeave={onSlipPointerLeave}
      >
        <header className="lb-showcase-bar">
          <div className="lb-showcase-counter">
            <span className="lb-cap font-medium ink-oxblood">
              Plate {pad(active + 1)} / {pad(totalCount)}
            </span>
            <span className="lb-showcase-dot" aria-hidden="true" />
            <span className="lb-cap ink-soft">
              {item.category || 'Aurenza'}
            </span>
          </div>

          <div className="lb-showcase-nav">
            {totalCount > 1 && (
              <>
                <button
                  type="button"
                  onClick={onPrev}
                  className="lb-showcase-iconbtn"
                  aria-label="Previous piece"
                >
                  <ChevronLeft size={15} strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="lb-showcase-iconbtn"
                  aria-label="Next piece"
                >
                  <ChevronRight size={15} strokeWidth={1.5} />
                </button>
              </>
            )}
            <button
              ref={closeBtnRef}
              type="button"
              className="lb-showcase-iconbtn lb-showcase-close"
              aria-label="Close showcase"
              onClick={onClose}
            >
              <X size={15} strokeWidth={1.5} />
            </button>
          </div>
        </header>

        <div className="lb-showcase-body">
          <div className="lb-showcase-visual">
            <div
              ref={focusModelRef}
              className="lb-showcase-stage"
              onMouseMove={handleStageMove}
              onMouseLeave={resetStageTilt}
            >
              <div ref={frameRef} className="lb-showcase-frame">
                <img
                  src={gallery[activePhotoIdx] || item.image}
                  alt={item.name}
                  draggable={false}
                />
              </div>

              {discountPct > 0 && (
                <span className="lb-showcase-discount">−{discountPct}%</span>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="lb-showcase-thumbs" role="group" aria-label="Piece views">
                {gallery.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`lb-showcase-thumb ${idx === activePhotoIdx ? 'is-active' : ''}`}
                    aria-label={`View angle ${idx + 1}`}
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lb-showcase-dossier">
            <div className="lb-showcase-meta-row">
              {numReviews > 0 && rating > 0 && (
                <span className="lb-showcase-rating">
                  <Star size={13} strokeWidth={1.5} fill="currentColor" />
                  <span>{rating.toFixed(1)}</span>
                  <span className="ink-muted">({numReviews} reviews)</span>
                </span>
              )}
              <span className="lb-showcase-stock">
                {displayStock > 0 ? `In stock · ${displayStock} available` : 'Out of stock'}
              </span>
            </div>

            <h2 className="lb-showcase-title font-display">{item.name}</h2>

            <div className="lb-showcase-price-row">
              <span className="lb-showcase-price">{formatPrice(displayPrice)}</span>
              {compareAt > displayPrice && (
                <span className="lb-showcase-compare">{formatPrice(compareAt)}</span>
              )}
            </div>

            <div className="lb-showcase-about">
              <p className="lb-showcase-section-label">About this plate</p>
              <p className="lb-showcase-desc">{descriptionText}</p>
            </div>

            <dl className="lb-showcase-specs">
              {Boolean(item.material || productData.material) && (
                <div>
                  <dt>Material</dt>
                  <dd>{item.material || productData.material}</dd>
                </div>
              )}
              <div>
                <dt>Dispatch</dt>
                <dd>24–48h Nationwide · Cash on Delivery</dd>
              </div>
            </dl>

            {activeVariants.length > 0 && (
              <div className="lb-showcase-variants">
                <p className="lb-showcase-section-label">Select option</p>
                <div className="lb-showcase-variant-list">
                  {activeVariants.map((v) => {
                    const selected = v.sku === selectedVariantSku;
                    return (
                      <button
                        key={v.sku}
                        type="button"
                        disabled={v.stock < 1}
                        onClick={() => setSelectedVariantSku(v.sku)}
                        className={`lb-showcase-variant ${selected ? 'is-selected' : ''}`}
                      >
                        {v.name || v.sku}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="lb-showcase-actions">
              <button
                type="button"
                disabled={displayStock < 1}
                onClick={() => onAddProduct(productData, selectedVariantSku || undefined)}
                className={`lb-showcase-bag ${isMainAdded ? 'is-added' : ''}`}
              >
                {isMainAdded ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check size={14} strokeWidth={1.5} /> Added to Bag
                  </span>
                ) : displayStock < 1 ? (
                  'Sold Out'
                ) : (
                  `Add to Bag — ${formatPrice(displayPrice)}`
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist?.(productData)}
                aria-pressed={isWished}
                aria-label={isWished ? 'Remove from saved' : 'Save piece'}
                className={`lb-showcase-wish ${isWished ? 'is-wished' : ''}`}
              >
                {isWished ? 'Saved' : 'Save'}
              </button>
            </div>

            <div className="lb-showcase-secondary-links">
              {tryOnType && tryOnType !== 'none' && (
                <Link
                  to={`/try-on?productId=${item.id}`}
                  onClick={onClose}
                  className="lb-showcase-sublink"
                >
                  Virtual Try-On <ArrowRight size={13} strokeWidth={1.5} />
                </Link>
              )}
              <Link
                to={`/product/${item.slug}`}
                onClick={onClose}
                className="lb-showcase-sublink is-primary"
              >
                Full Product Page <ArrowRight size={13} strokeWidth={1.5} />
              </Link>
            </div>

            {pairItems.length > 0 && (
              <div className="lb-showcase-pairs">
                <div className="lb-showcase-pairs-head">
                  <span className="lb-showcase-section-label">Pairs beautifully with</span>
                  {pairItems.length > 1 && (
                    <button
                      type="button"
                      className="lb-showcase-addall"
                      disabled={isAllAdded}
                      onClick={() => onAddAll(pairItems.concat(item))}
                    >
                      {isAllAdded ? 'All in Bag' : 'Add Full Look'}
                    </button>
                  )}
                </div>

                <div className="lb-showcase-pair-grid">
                  {pairItems.map((pair) => {
                    const isPairAdded = addedIds.includes(pair.id);
                    return (
                      <div key={pair.id} className="lb-showcase-pair-card">
                        <img src={pair.img || pair.image} alt={pair.name} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">{pair.name}</p>
                          <p className="text-xs ink-muted">{formatPrice(pair.price)}</p>
                        </div>
                        <button
                          type="button"
                          disabled={isPairAdded}
                          onClick={() => onAddProduct(pair.product || pair)}
                          className="lb-showcase-pair-btn"
                        >
                          {isPairAdded ? 'Added' : '+ Bag'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default LookbookFocusSlip;
