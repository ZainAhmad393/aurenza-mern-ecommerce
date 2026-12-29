import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, MessageCircle, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { PAYMENT_METHODS } from '../config/site';
import { useStoreConfig } from '../context/StoreConfigContext';
import { useCurrency } from '../context/CurrencyContext';
import { formatWhatsappHref } from '../utils/storeConfigHelpers';

const FooterColumn = ({ title, openKey, activeKey, onToggle, children }) => {
  const isOpen = activeKey === openKey;
  return (
    <div className="border-b border-[var(--footer-border,rgba(156,196,244,0.22))] md:border-0 pb-3 md:pb-0">
      <button
        type="button"
        onClick={() => onToggle(isOpen ? '' : openKey)}
        aria-expanded={isOpen}
        className="md:hidden w-full min-h-[44px] flex items-center justify-between text-left bg-transparent border-0 text-[var(--footer-accent,var(--color-accent-on-dark))] font-semibold text-base cursor-pointer"
      >
        <span>{title}</span>
        <ChevronDown
          size={18}
          strokeWidth={1.5}
          className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <h3 className="hidden md:block atelier-footer-heading font-sans">{title}</h3>
      <div className={`${isOpen ? 'block pt-2 pb-2' : 'hidden'} md:block`}>
        {children}
      </div>
    </div>
  );
};

const Footer = () => {
  const { config } = useStoreConfig();
  const { formatPrice } = useCurrency();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [openMobileCol, setOpenMobileCol] = useState('');

  const socials = [
    { key: 'instagram', label: 'Instagram', href: config.instagramUrl },
    { key: 'facebook', label: 'Facebook', href: config.facebookUrl },
    { key: 'tiktok', label: 'TikTok', href: config.tiktokUrl },
  ].filter((s) => typeof s.href === 'string' && /^https?:\/\//i.test(s.href));

  const whatsappHref = formatWhatsappHref(config.studioWhatsapp);
  const freeShipLabel = formatPrice(Number(config.freeShippingThreshold ?? 8000));

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/newsletter/subscribe', {
        email: cleaned,
        source: 'footer',
      });
      setSubscribed(true);
      setEmail('');
      toast.success(data?.message || 'Welcome to our Lahore dispatch list.');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.userMessage || 'Could not subscribe right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="atelier-footer">
      <div className="atelier-newsletter">
        <div>
          <h2 className="font-display leading-tight">
            Receive new batch notices from Lahore
          </h2>
          <p className="text-base mt-2 max-w-lg atelier-newsletter-copy">
            Early access when fresh 18k gold-dipped and polki kundan batches leave our workbench.
          </p>
        </div>

        <form onSubmit={handleSubscribe} className="atelier-newsletter-form" noValidate>
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (subscribed) setSubscribed(false);
            }}
            placeholder="Your email address"
            required
          />
          <button type="submit" disabled={submitting} className="btn-gold">
            {submitting ? (
              'Joining...'
            ) : subscribed ? (
              <>
                <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Subscribed</span>
              </>
            ) : (
              <>
                <span>Subscribe</span>
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>

      <div className="atelier-footer-grid">
        <div>
          <Link to="/" className="atelier-wordmark atelier-wordmark--on-green">
            AURENZA
          </Link>
          <p className="mt-4 text-sm max-w-xs leading-relaxed atelier-footer-blurb">
            {config.footerTagline}
          </p>
          <div className="mt-5 flex flex-wrap gap-5 text-sm font-medium text-[var(--footer-accent,var(--color-accent-on-dark))]">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:underline"
            >
              <MessageCircle size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>WhatsApp Desk</span>
            </a>
            {socials.map((social) => (
              <a
                key={social.key}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                {social.label}
              </a>
            ))}
          </div>
        </div>

        <FooterColumn
          title="Jewellery"
          openKey="jewellery"
          activeKey={openMobileCol}
          onToggle={setOpenMobileCol}
        >
          <ul className="atelier-footer-links">
            <li><Link to="/collections">All Collections</Link></li>
            <li><Link to="/combos">Bridal Suites</Link></li>
            <li><Link to="/build-your-bundle">Custom Gift Box</Link></li>
            <li><Link to="/try-on">Virtual Try-On</Link></li>
            <li><Link to="/lookbook">Lookbook</Link></li>
          </ul>
        </FooterColumn>

        <FooterColumn
          title="Client Care"
          openKey="care"
          activeKey={openMobileCol}
          onToggle={setOpenMobileCol}
        >
          <ul className="atelier-footer-links">
            <li><Link to="/track-order">Track Order</Link></li>
            <li><Link to="/login">Sign in</Link></li>
            <li><Link to="/orders">Order History</Link></li>
            <li><Link to="/wishlist">Saved Wishlist</Link></li>
            <li><Link to="/cart">Shopping Bag</Link></li>
          </ul>
        </FooterColumn>

        <FooterColumn
          title="Payment & Dispatch"
          openKey="dispatch"
          activeKey={openMobileCol}
          onToggle={setOpenMobileCol}
        >
          <ul className="atelier-footer-links">
            {PAYMENT_METHODS.map((method) => (
              <li key={method}>{method}</li>
            ))}
            <li>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Speak with our studio</span>
                <ArrowRight size={14} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </FooterColumn>
      </div>

      <div className="atelier-footer-bottom">
        <p>© {new Date().getFullYear()} AURENZA · Gulberg, Lahore</p>
        <p className="inline-flex items-center gap-1.5">
          <Truck size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Free insured courier above {freeShipLabel}</span>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
