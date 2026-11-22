import { Link } from 'react-router-dom';
import { FaInstagram, FaFacebookF, FaTiktok, FaWhatsapp } from 'react-icons/fa';
import { PAYMENT_METHODS, SOCIALS, WHATSAPP_NUMBER } from '../config/site';

const ICONS = { instagram: FaInstagram, facebook: FaFacebookF, tiktok: FaTiktok };

const Footer = () => {
  const socials = SOCIALS.filter((social) => social.href);
  return (
    <footer className="az-footer">
      <div className="az-footer-main">
        <div>
          <Link to="/" className="az-footer-brand">AURENZA<span style={{ color: 'var(--text-gold)' }}>.</span></Link>
          <p className="az-footer-desc">Thoughtfully chosen jewellery for everyday elegance, meaningful gifts and the moments worth remembering. Made to feel like you.</p>
          <div className="az-socials">
            <a href={`https://wa.me/${String(WHATSAPP_NUMBER).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp"><FaWhatsapp size={15} /></a>
            {socials.map((social) => {
              const Icon = ICONS[social.key];
              return <a key={social.key} href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label}>{Icon && <Icon size={14} />}</a>;
            })}
          </div>
        </div>

        <div>
          <h2 className="az-footer-heading">Explore</h2>
          <ul className="az-footer-links">
            <li><Link to="/collections">Shop all jewellery</Link></li>
            <li><Link to="/combos">Occasion sets</Link></li>
            <li><Link to="/build-your-bundle">Build your bundle</Link></li>
            <li><Link to="/try-on">Virtual try-on</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="az-footer-heading">Your account</h2>
          <ul className="az-footer-links">
            <li><Link to="/track-order">Track your order</Link></li>
            <li><Link to="/login">Sign in</Link></li>
            <li><Link to="/orders">Order history</Link></li>
            <li><Link to="/wishlist">Wishlist</Link></li>
            <li><Link to="/cart">Shopping bag</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="az-footer-heading">Payment options</h2>
          <ul className="az-footer-links">
            {PAYMENT_METHODS.map((method) => <li key={method}>{method}</li>)}
            <li><a href={`https://wa.me/${String(WHATSAPP_NUMBER).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">Need help? WhatsApp us</a></li>
          </ul>
        </div>
      </div>
      <div className="az-footer-bottom">
        <p>© {new Date().getFullYear()} Aurenza. All rights reserved.</p>
        <p>Jewellery for your moments · Pakistan</p>
      </div>
    </footer>
  );
};

export default Footer;
