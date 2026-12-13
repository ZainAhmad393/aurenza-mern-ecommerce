import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, MessageCircle, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { PAYMENT_METHODS } from '../config/site';
import { useStoreConfig } from '../context/StoreConfigContext';
import { useCurrency } from '../context/CurrencyContext';
import { formatWhatsappHref } from '../utils/storeConfigHelpers';

const Footer = () => {
  const { config } = useStoreConfig();
  const { formatPrice } = useCurrency();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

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
      toast.success(data?.message || 'Welcome to the Aura Circle');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.userMessage || 'Could not join right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="atelier-footer">
      <div className="atelier-newsletter">
        <div>
          <p className="text-xs font-medium text-[var(--color-accent-on-dark)] mb-2">
            Private Dispatches
          </p>
          <h2 className="font-display text-3xl md:text-4xl leading-tight">
            Join the Aura Circle
          </h2>
          <p className="text-sm mt-2 max-w-lg atelier-newsletter-copy">
            Receive first notice when small-batch gold and kundan suites leave the Lahore workbench, plus seasonal PKR previews.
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
          <button
            type="submit"
            disabled={submitting}
            className="btn-gold"
          >
            {submitting ? (
              'Joining...'
            ) : subscribed ? (
              <>
                <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Joined</span>
              </>
            ) : (
              <>
                <span>Join Circle</span>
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
          <div className="mt-5 flex flex-wrap gap-5 text-xs font-medium text-[var(--color-accent-on-dark)]">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:underline"
            >
              <MessageCircle size={14} strokeWidth={1.5} aria-hidden="true" />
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

        <div>
          <h3 className="atelier-footer-heading font-sans">Jewellery</h3>
          <ul className="atelier-footer-links">
            <li><Link to="/collections">All Collections</Link></li>
            <li><Link to="/combos">Bridal &amp; Suites</Link></li>
            <li><Link to="/build-your-bundle">Custom Gift Box</Link></li>
            <li><Link to="/try-on">Virtual Try-On</Link></li>
            <li><Link to="/lookbook">3D Lookbook</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="atelier-footer-heading font-sans">Client Care</h3>
          <ul className="atelier-footer-links">
            <li><Link to="/track-order">Track Order</Link></li>
            <li><Link to="/login">Sign in</Link></li>
            <li><Link to="/orders">Order History</Link></li>
            <li><Link to="/wishlist">Saved Wishlist</Link></li>
            <li><Link to="/cart">Shopping Bag</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="atelier-footer-heading font-sans">Settlement &amp; Dispatch</h3>
          <ul className="atelier-footer-links">
            {PAYMENT_METHODS.map((method) => (
              <li key={method}>{method}</li>
            ))}
            <li>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5"
              >
                <span>Speak with the studio</span>
                <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="atelier-footer-bottom">
        <p>© {new Date().getFullYear()} AURENZA · Lahore, Pakistan</p>
        <p className="text-[var(--color-accent-on-dark)]">
          PKR (Rs.) Exclusive Settlement
        </p>
        <p className="inline-flex items-center gap-1.5">
          <Truck size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Complimentary courier above {freeShipLabel}</span>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
