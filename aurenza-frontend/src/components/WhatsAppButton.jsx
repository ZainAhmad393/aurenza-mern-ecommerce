import { MessageCircle } from 'lucide-react';
import { useStoreConfig } from '../context/StoreConfigContext';
import { formatWhatsappHref } from '../utils/storeConfigHelpers';

const WhatsAppButton = ({ offsetClass = '' }) => {
  const { config } = useStoreConfig();
  const href = formatWhatsappHref(
    config?.studioWhatsapp,
    'Hi AURENZA, I have a question about a piece in the collection.'
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`atelier-float-whatsapp ${offsetClass}`.trim()}
      aria-label="Message AURENZA concierge on WhatsApp"
    >
      <MessageCircle size={16} strokeWidth={1.5} aria-hidden="true" />
      <span>Concierge</span>
    </a>
  );
};

export default WhatsAppButton;
