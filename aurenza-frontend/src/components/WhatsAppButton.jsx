import { FaWhatsapp } from 'react-icons/fa';
import { motion } from 'framer-motion';

// Replace with your actual business WhatsApp number (with country code, no +/spaces)
const WHATSAPP_NUMBER = '923000000000';

const WhatsAppButton = () => {
  return (
    <motion.a
      href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hi Aurenza! I have a question about your jewellery.')}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 left-6 z-40 w-14 h-14 rounded-full flex items-center justify-center"
      style={{ background: '#25D366', boxShadow: '0 8px 24px rgba(37,211,102,0.4)' }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      aria-label="Chat on WhatsApp"
    >
      <FaWhatsapp size={28} color="#fff" />
    </motion.a>
  );
};

export default WhatsAppButton;
