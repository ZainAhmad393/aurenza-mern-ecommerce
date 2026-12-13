import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { ATELIER_EASE, modalRevealTransition } from '../utils/motionPresets';

const GUIDE_TABS = {
  necklaces: {
    label: 'Necklaces',
    caption: 'Measured end-to-end including clasp and 2" extension chain.',
    headers: ['Length', 'Fit', 'Drop position'],
    rows: [
      ['14 inches', 'Collar / Choker', 'Rests cleanly above the collarbone'],
      ['16 inches', 'Base Collar', 'Sits along the hollow of the throat'],
      ['18 inches', 'Princess (Standard)', 'Falls just below the collarbone — our default'],
      ['20 inches', 'Matinee', 'Drapes mid-chest, suited for layering'],
    ],
    note: 'Every Aurenza pendant chain ships with a 2-inch soldered extension loop for flexible drape over eastern or western necklines.',
  },
  bangles: {
    label: 'Bangles & Cuffs',
    caption: 'Matched to standard Lahore karigar gauges (2.2 to 2.8).',
    headers: ['Pakistani Size', 'Inner Diameter', 'Wrist Passing'],
    rows: [
      ['2.2', '54.0 mm (2.12 in)', 'Slim wrist / narrow knuckle pass'],
      ['2.4', '57.2 mm (2.25 in)', 'Standard small-to-medium fit'],
      ['2.6', '60.3 mm (2.37 in)', 'Medium-to-full wrist (most popular)'],
      ['2.8', '63.5 mm (2.50 in)', 'Generous fit / relaxed stack'],
    ],
    note: 'Open-hinged kadas adjust ±2 mm gently by warming against the palm before clasping.',
  },
  rings: {
    label: 'Rings',
    caption: 'US numeric bench scale measured at room temperature.',
    headers: ['Size (US)', 'Inside Diameter', 'Circumference'],
    rows: [
      ['6', '16.5 mm', '51.9 mm'],
      ['7', '17.3 mm', '54.4 mm'],
      ['8', '18.1 mm', '57.0 mm'],
      ['9', '18.9 mm', '59.5 mm'],
    ],
    note: 'Wrap a 5 mm strip of paper snugly at the base of your finger; for wide polki bands, step up one size.',
  },
};

const inferInitialTab = (categoryLabel = '') => {
  const lower = String(categoryLabel).toLowerCase();
  if (lower.includes('ring')) return 'rings';
  if (lower.includes('bracelet') || lower.includes('bangle') || lower.includes('cuff')) return 'bangles';
  return 'necklaces';
};

const SizeGuideModal = ({ open, onClose, initialCategory = '' }) => {
  const [activeTab, setActiveTab] = useState(() => inferInitialTab(initialCategory));

  useEffect(() => {
    if (open) {
      setActiveTab(inferInitialTab(initialCategory));
    }
  }, [open, initialCategory]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const active = GUIDE_TABS[activeTab] || GUIDE_TABS.necklaces;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="size-guide-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: ATELIER_EASE }}
          className="catalogue-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Workshop size and fit guide"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="size-guide-modal"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={modalRevealTransition}
            className="catalogue-modal catalogue-modal--single"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close size guide"
              className="catalogue-modal-close"
            >
              <X size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Close</span>
            </button>

            <div className="p-6 md:p-8 pt-12 overflow-y-auto w-full">
              <h2 className="font-display text-3xl leading-tight mb-2">Size &amp; fit guide</h2>
              <p className="text-sm ink-soft mb-5">{active.caption}</p>

              <div className="flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Piece category">
                {Object.entries(GUIDE_TABS).map(([key, tab]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    onClick={() => setActiveTab(key)}
                    className="chip"
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto border hairline-rule rounded-[var(--radius)] mb-5">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b hairline-rule bg-[var(--color-surface-subtle)]">
                      {active.headers.map((header) => (
                        <th key={header} className="py-2.5 px-3 text-xs font-semibold ink-muted">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {active.rows.map((row) => (
                      <tr key={row[0]} className="border-b hairline-rule last:border-b-0">
                        <td className="py-2.5 px-3 font-medium">{row[0]}</td>
                        <td className="py-2.5 px-3 ink-soft">{row[1]}</td>
                        <td className="py-2.5 px-3 ink-muted">{row[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="paper-box p-4">
                <p className="text-xs font-semibold ink-soft mb-1">Bench fitting note</p>
                <p className="text-xs leading-relaxed ink-soft">{active.note}</p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SizeGuideModal;
