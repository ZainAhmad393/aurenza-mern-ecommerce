import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { PAYMENT_METHODS, SOCIALS, WHATSAPP_NUMBER } from '../config/site';
import { ATELIER_EASE, VIEWPORT_ONCE } from '../utils/motionPresets';

const Footer = () => {
  const socials = SOCIALS.filter((social) => social.href);
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setSubscribed(true);
    setEmail('');
    toast.success('Added to the bench ledger.');
  };

  return (
    <footer className="atelier-footer">
      <div className="atelier-newsletter">
        <div>
          <p className="label-caps mb-2">
            Bench Ledger
          </p>
          <h2 className="font-display text-3xl md:text-4xl leading-tight">
            Notes when a fresh kiln batch opens.
          </h2>
          <p className="text-sm mt-2 max-w-lg atelier-newsletter-copy">
            Short letters from Lahore when numbered plates restock or seasonal suites are weighed and photographed.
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
            className="btn-outline btn-outline-on-green"
          >
            {subscribed ? 'Recorded' : 'Subscribe →'}
          </button>
        </form>
      </div>

      <div className="atelier-footer-grid">
        <div>
          <Link to="/" className="atelier-wordmark atelier-wordmark--on-green">
            AURENZA
          </Link>
          <p className="mt-4 text-sm max-w-xs leading-relaxed atelier-footer-blurb">
            Small-batch gold, freshwater pearl, and polki kundan plates made and weighed at our Lahore workshop.
          </p>
          <div className="mt-5 flex flex-wrap gap-4 text-xs uppercase tracking-[0.16em] ink-brass">
            <a
              href={`https://wa.me/${String(WHATSAPP_NUMBER).replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              WhatsApp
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
          <h3 className="atelier-footer-heading">Catalogue</h3>
          <ul className="atelier-footer-links">
            <li><Link to="/collections">All plates</Link></li>
            <li><Link to="/combos">Occasion suites</Link></li>
            <li><Link to="/build-your-bundle">Assemble a box</Link></li>
            <li><Link to="/try-on">Portrait try-on</Link></li>
            <li><Link to="/lookbook">3D tray study</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="atelier-footer-heading">Client Ledger</h3>
          <ul className="atelier-footer-links">
            <li><Link to="/track-order">Track parcel</Link></li>
            <li><Link to="/login">Sign in</Link></li>
            <li><Link to="/orders">Past orders</Link></li>
            <li><Link to="/wishlist">Saved plates</Link></li>
            <li><Link to="/cart">Shopping bag</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="atelier-footer-heading">Payments &amp; Bench</h3>
          <ul className="atelier-footer-links">
            {PAYMENT_METHODS.map((method) => (
              <li key={method}>{method}</li>
            ))}
            <li>
              <a
                href={`https://wa.me/${String(WHATSAPP_NUMBER).replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ask the Lahore bench
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="atelier-footer-monument" aria-hidden="true">
        <motion.span
          className="atelier-footer-wordmark"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.72, ease: ATELIER_EASE }}
        >
          AURENZA
        </motion.span>
      </div>

      <div className="atelier-footer-bottom">
        <p>© {new Date().getFullYear()} Aurenza Atelier · Lahore Workshop</p>
        <p className="label-caps">Settlement currency: PKR (Rs.)</p>
        <p>Hand-weighed plates · Nationwide Pakistan parcel post</p>
      </div>
    </footer>
  );
};

export default Footer;
