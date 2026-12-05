const WHATSAPP_NUMBER = '923000000000';

const WhatsAppButton = () => {
  return (
    <a
      href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hi Aurenza! I have a question about one of your plates.')}`}
      target="_blank"
      rel="noopener noreferrer"
      className="atelier-float-whatsapp"
      aria-label="WhatsApp bench"
    >
      WhatsApp
    </a>
  );
};

export default WhatsAppButton;
