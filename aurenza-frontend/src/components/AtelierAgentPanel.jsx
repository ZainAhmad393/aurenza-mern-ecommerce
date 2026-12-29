import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, MessageCircle, Package, ScanFace, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { drawerSlideTransition, ATELIER_EASE } from '../utils/motionPresets';
import { getProductImageSrc } from '../utils/productImages';
import { sanitizeProductDisplayName } from '../utils/cataloguePlates';
import { formatWhatsappHref } from '../utils/storeConfigHelpers';

const QUICK_PROMPTS = [
  {
    label: 'Eid pieces under Rs. 10,000',
    text: 'Suggest AURENZA jewellery pieces for Eid under Rs. 10,000 with details.',
  },
  {
    label: 'Ring & bangle sizing',
    text: 'Explain AURENZA ring sizes, bangle sizes, and how to measure properly.',
  },
  {
    label: 'Track or confirm order',
    text: 'How do I track my order or confirm a pending order?',
  },
  {
    label: 'Order support',
    text: 'I am facing an issue with my AURENZA order or product and need help.',
  },
];

function renderSafeFormattedLine(line, lineIdx) {
  const parts = [];
  const boldRegex = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let match;
  let keyIdx = 0;

  while ((match = boldRegex.exec(line)) !== null) {
    if (match.index > last) {
      parts.push(<span key={`t-${lineIdx}-${keyIdx++}`}>{line.slice(last, match.index)}</span>);
    }
    parts.push(<strong key={`b-${lineIdx}-${keyIdx++}`}>{match[1]}</strong>);
    last = boldRegex.lastIndex;
  }
  if (last < line.length) {
    parts.push(<span key={`t-${lineIdx}-${keyIdx++}`}>{line.slice(last)}</span>);
  }
  return parts.length ? parts : line;
}

function FormattedAgentText({ text }) {
  const lines = String(text || '').split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-[14px] leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={`sp-${i}`} className="h-1" />;
        return <p key={`ln-${i}`}>{renderSafeFormattedLine(trimmed, i)}</p>;
      })}
    </div>
  );
}

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Assalam-o-Alaikum. Welcome to the AURENZA Lahore Atelier desk. Ask about gold plating weights, ring or bangle sizing, PKR occasion sets, or your order tracking number.',
  cards: null,
};

export default function AtelierAgentPanel({ open, onClose, pendingRequest, onClearPendingRequest }) {
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [addingId, setAddingId] = useState('');

  const { pathname, search } = useLocation();
  const { addToCart } = useCart();
  const { formatPrice } = useCurrency();
  const { config } = useStoreConfig();
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const whatsappHref = formatWhatsappHref(
    config?.studioWhatsapp,
    'Assalam-o-Alaikum AURENZA, I have a question about a piece in the collection.'
  );

  const pageContext = useMemo(() => {
    const ctx = { pagePath: `${pathname}${search}` };
    if (pathname.startsWith('/product/')) {
      ctx.activeProductSlug = pathname.replace('/product/', '').split('/')[0];
    }
    const qOrder = new URLSearchParams(search).get('order');
    if (qOrder) ctx.activeOrderNumber = qOrder.toUpperCase();
    return ctx;
  }, [pathname, search]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 140);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, messages, sending, errorBanner]);

  const sendMessage = useCallback(
    async (rawText, extraContext = {}) => {
      const text = String(rawText || '').trim();
      if (!text || sending) return;

      setErrorBanner('');
      const userEntry = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
      };
      const historyPayload = messagesRef.current
        .filter((m) => m.id !== 'welcome' && (m.role === 'user' || m.role === 'assistant'))
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userEntry]);
      setInput('');
      setSending(true);

      try {
        const { data } = await api.post('/ai/chat', {
          message: text,
          history: historyPayload,
          context: { ...pageContext, ...extraContext },
        });
        const replyText = String(data?.reply || '').trim();
        if (!replyText) {
          throw new Error('Our studio concierge returned an empty response.');
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: replyText,
            cards: data?.cards || null,
          },
        ]);
      } catch (err) {
        const errMsg =
          err?.response?.data?.message ||
          err?.userMessage ||
          err?.message ||
          'Unable to connect to the atelier chat right now.';
        setErrorBanner(errMsg);
      } finally {
        setSending(false);
      }
    },
    [sending, pageContext]
  );

  useEffect(() => {
    if (!open || !pendingRequest) return;
    if (pendingRequest.prompt && typeof pendingRequest.prompt === 'string') {
      if (pendingRequest.autoSend) {
        sendMessage(pendingRequest.prompt, pendingRequest.context || {});
      } else {
        setInput(pendingRequest.prompt);
      }
    }
    onClearPendingRequest?.();
  }, [open, pendingRequest, sendMessage, onClearPendingRequest]);

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleQuickAdd = async (prod) => {
    if (!prod?.id) return;
    const defaultVariant = (prod.variants || []).find((v) => Number(v.stock || 0) > 0);
    setAddingId(prod.id);
    try {
      await addToCart(
        {
          _id: prod.id,
          name: prod.name,
          slug: prod.slug,
          price: prod.price,
          images: prod.image ? [prod.image] : [],
          stock: prod.stock,
          variants: prod.variants,
        },
        1,
        defaultVariant?.sku,
        { openBag: false }
      );
      toast.success(`Added ${sanitizeProductDisplayName(prod.name)} to bag`);
    } catch (err) {
      toast.error(err?.userMessage || err?.message || 'Unable to add piece to bag.');
    } finally {
      setAddingId('');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="agent-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: ATELIER_EASE }}
            onClick={onClose}
            className="az-backdrop"
            aria-hidden="true"
          />

          <motion.aside
            key="agent-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={drawerSlideTransition}
            className="bag-drawer agent-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="AURENZA Studio Concierge"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b bag-drawer-head">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] grid place-items-center text-[var(--color-primary-text)] shrink-0">
                  <MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium ink-muted">Lahore Atelier</p>
                  <h2 className="font-display text-2xl leading-none mt-1 truncate">
                    Chat with us
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {messages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([WELCOME_MSG]);
                      setErrorBanner('');
                    }}
                    className="text-sm underline ink-muted bg-transparent border-0 cursor-pointer px-1.5"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close studio chat"
                  className="atelier-action-btn"
                >
                  <X size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            <div className="px-5 py-2.5 border-b hairline-rule bg-[var(--color-surface-subtle)] flex gap-2 overflow-x-auto no-scrollbar">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  disabled={sending}
                  onClick={() => sendMessage(q.text)}
                  className="chip text-xs px-3.5 py-1.5 min-h-[38px] whitespace-nowrap shrink-0"
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`agent-bubble ${
                      msg.role === 'user' ? 'agent-bubble--user' : 'agent-bubble--bot'
                    }`}
                  >
                    <FormattedAgentText text={msg.content} />
                  </div>

                  {msg.cards?.products?.length > 0 && (
                    <div className="w-full mt-2.5 grid gap-2.5">
                      {msg.cards.products.map((p) => {
                        const displayName = sanitizeProductDisplayName(p.name);
                        return (
                          <div key={p.id} className="paper-box p-3 flex gap-3 items-center">
                            <img
                              src={getProductImageSrc(p)}
                              alt={displayName}
                              width="56"
                              height="64"
                              className="w-14 h-16 object-cover bag-drawer-thumb shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <Link
                                to={p.url || `/product/${p.slug}`}
                                onClick={onClose}
                                className="font-display text-base leading-tight hover:underline block truncate"
                              >
                                {displayName}
                              </Link>
                              <p className="text-sm font-semibold text-[var(--color-primary-text)] mt-0.5">
                                {formatPrice(p.price)}
                                {p.material ? <span className="font-normal ink-muted"> · {p.material}</span> : ''}
                              </p>
                              <div className="flex flex-wrap gap-2 mt-2">
                                <button
                                  type="button"
                                  disabled={!p.inStock || addingId === p.id}
                                  onClick={() => handleQuickAdd(p)}
                                  className="plate-link-btn text-xs"
                                >
                                  {addingId === p.id ? 'Adding...' : p.inStock ? 'Add to bag' : 'Out of stock'}
                                </button>
                                <Link
                                  to={p.url || `/product/${p.slug}`}
                                  onClick={onClose}
                                  className="text-sm underline ink-soft self-center"
                                >
                                  Details
                                </Link>
                                {p.tryOnType && p.tryOnType !== 'none' && (
                                  <Link
                                    to={`/try-on?productId=${p.id}`}
                                    onClick={onClose}
                                    className="text-sm underline ink-brass self-center inline-flex items-center gap-1"
                                  >
                                    <ScanFace size={13} strokeWidth={1.5} aria-hidden="true" />
                                    <span>Try on</span>
                                  </Link>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {msg.cards?.combos?.length > 0 && (
                    <div className="w-full mt-2.5 grid gap-2">
                      {msg.cards.combos.map((c) => (
                        <Link
                          key={c.id}
                          to={c.url || '/combos'}
                          onClick={onClose}
                          className="paper-box p-3 flex items-center justify-between gap-3 hover:border-[var(--color-primary)]"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-base truncate">{c.name}</p>
                            <p className="text-sm text-[var(--color-primary-text)] font-medium">
                              {formatPrice(c.comboPrice)}
                              {c.savings > 0 && (
                                <span className="ink-brass ml-1.5">· Save {formatPrice(c.savings)}</span>
                              )}
                            </p>
                          </div>
                          <span className="text-sm font-medium inline-flex items-center gap-1 shrink-0">
                            <span>Suite</span>
                            <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {msg.cards?.order && (
                    <div className="w-full mt-2.5 paper-box p-3.5 space-y-2 border-[var(--color-border-strong)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg">{msg.cards.order.orderNumber}</span>
                        <span
                          className={
                            msg.cards.order.orderStatus === 'pending'
                              ? 'catalogue-badge-brass'
                              : 'catalogue-badge-green'
                          }
                        >
                          {msg.cards.order.orderStatus === 'pending'
                            ? 'Awaiting Confirmation'
                            : msg.cards.order.orderStatus}
                        </span>
                      </div>
                      <p className="text-sm ink-soft">
                        Total: <strong>{formatPrice(msg.cards.order.totalPrice)}</strong> ·{' '}
                        {msg.cards.order.confirmationLabel}
                        {msg.cards.order.trackingNumber
                          ? ` · ${msg.cards.order.courier || 'Courier'} #${msg.cards.order.trackingNumber}`
                          : ''}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Link
                          to={msg.cards.order.trackUrl || '/track-order'}
                          onClick={onClose}
                          className="plate-link-btn text-xs"
                        >
                          <Package size={13} strokeWidth={1.5} aria-hidden="true" />
                          <span>Open Full Tracker</span>
                        </Link>
                        {msg.cards.order.whatsappConfirmUrl && (
                          <a
                            href={msg.cards.order.whatsappConfirmUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="plate-link-btn text-xs"
                          >
                            <MessageCircle size={13} strokeWidth={1.5} aria-hidden="true" />
                            <span>Confirm on WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {msg.cards?.supportTicket && (
                    <div className="w-full mt-2.5 paper-box p-3.5 space-y-1.5 border-[var(--color-primary)]">
                      <p className="text-xs font-medium ink-muted">Support Reference Logged</p>
                      <p className="font-display text-lg">{msg.cards.supportTicket.reference}</p>
                      <p className="text-sm ink-soft">{msg.cards.supportTicket.subject}</p>
                      {msg.cards.supportTicket.whatsappEscalationUrl && (
                        <a
                          href={msg.cards.supportTicket.whatsappEscalationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm underline text-[var(--color-primary-text)] pt-1"
                        >
                          <MessageCircle size={14} strokeWidth={1.5} aria-hidden="true" />
                          <span>Continue directly on WhatsApp</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex items-start" role="status" aria-live="polite">
                  <div className="agent-bubble agent-bubble--bot text-sm ink-muted inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:0ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:300ms]" />
                    </span>
                    <span>Consulting our Lahore catalogue</span>
                  </div>
                </div>
              )}

              {errorBanner && (
                <div role="alert" className="catalogue-alert-error text-sm space-y-2">
                  <p>{errorBanner}</p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <Link to="/collections" onClick={onClose} className="underline font-medium">
                      Collections
                    </Link>
                    <Link to="/track-order" onClick={onClose} className="underline font-medium">
                      Track Order
                    </Link>
                    <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="underline font-medium">
                      WhatsApp Desk
                    </a>
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>

            <form onSubmit={handleSubmit} className="p-4 border-t bag-drawer-foot space-y-2">
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={1500}
                  placeholder="Ask about pieces, sizing, or order #..."
                  aria-label="Message AURENZA concierge"
                  className="flex-1 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="btn-primary px-5 shrink-0"
                >
                  {sending ? '...' : 'Send'}
                </button>
              </div>
              <p className="text-xs ink-muted text-center">
                All prices in PKR · Need direct help?{' '}
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="underline text-[var(--color-primary-text)]">
                  Message on WhatsApp
                </a>
              </p>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
