import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, PhoneCall } from 'lucide-react';
import { useStoreConfig } from '../context/StoreConfigContext';
import { ATELIER_EASE } from '../utils/motionPresets';
import { ATELIER_AGENT_EVENT } from '../utils/agentEvents';
import { formatWhatsappHref } from '../utils/storeConfigHelpers';

const AtelierAgentPanel = lazy(() => import('./AtelierAgentPanel'));

export default function AtelierAgentDrawer({ offsetClass = '', hideFloatingButton = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [panelMounted, setPanelMounted] = useState(false);
  const [pendingRequest, setPendingRequest] = useState(null);

  const { pathname, search } = useLocation();
  const { config } = useStoreConfig();
  const floatRef = useRef(null);

  const whatsappHref = formatWhatsappHref(
    config?.studioWhatsapp,
    'Assalam-o-Alaikum AURENZA, I have a question about a piece in the collection.'
  );

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onOutside = (e) => {
      if (floatRef.current && !floatRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  useEffect(() => {
    if (open) setPanelMounted(true);
  }, [open]);

  useEffect(() => {
    const handler = (e) => {
      const detail = e?.detail || {};
      setMenuOpen(false);
      setPanelMounted(true);
      setOpen(true);
      if (detail.prompt) {
        setPendingRequest({ ...detail, ts: Date.now() });
      }
    };
    window.addEventListener(ATELIER_AGENT_EVENT, handler);
    return () => window.removeEventListener(ATELIER_AGENT_EVENT, handler);
  }, []);

  const handleClose = useCallback(() => setOpen(false), []);
  const clearPending = useCallback(() => setPendingRequest(null), []);

  return (
    <>
      {!hideFloatingButton && (
        <div ref={floatRef} className={`atelier-concierge-float ${offsetClass}`.trim()}>
          <AnimatePresence>
            {menuOpen && !open && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.16, ease: ATELIER_EASE }}
                className="atelier-concierge-menu"
                role="menu"
                aria-label="Client care options"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setPanelMounted(true);
                    setOpen(true);
                  }}
                  className="atelier-concierge-option"
                >
                  <MessageCircle size={17} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
                  <div>
                    <span className="block font-medium">Chat with us</span>
                    <span className="block text-xs ink-muted">Sizing, PKR pieces &amp; order help</span>
                  </div>
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="atelier-concierge-option"
                >
                  <PhoneCall size={17} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
                  <div>
                    <span className="block font-medium">WhatsApp Concierge</span>
                    <span className="block text-xs ink-muted">Lahore studio direct line</span>
                  </div>
                </a>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="atelier-concierge-fab"
            aria-label="Chat with us — Client concierge"
            title="Client concierge"
            aria-expanded={menuOpen || open}
          >
            <MessageCircle size={20} strokeWidth={1.5} aria-hidden="true" />
            <span className="sr-only">Chat with us</span>
          </button>
        </div>
      )}

      {panelMounted && (
        <Suspense fallback={null}>
          <AtelierAgentPanel
            open={open}
            onClose={handleClose}
            pendingRequest={pendingRequest}
            onClearPendingRequest={clearPending}
          />
        </Suspense>
      )}
    </>
  );
}
