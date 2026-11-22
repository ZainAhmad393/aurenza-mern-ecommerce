import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMessageCircle, FiX, FiSend } from 'react-icons/fi';
import api from '../api/axios';

const AIAssistant = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi, I'm Aurenza AI ✨ Tell me the occasion, outfit, or budget and I'll help you find the perfect piece." },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const sendMessage = async () => {
    if (!input.trim() || sending) return;
    const userMsg = { role: 'user', content: input };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setSending(true);
    try {
      const history = newMessages
        .filter((m) => m.role !== 'assistant' || newMessages.indexOf(m) !== 0)
        .map((m) => ({ role: m.role, content: m.content }));
      const { data } = await api.post('/ai/chat', { message: userMsg.content, history: history.slice(0, -1) });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I ran into an issue. Please try again shortly.' }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <motion.button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full flex items-center justify-center"
        style={{ background: 'var(--champagne-gold)', boxShadow: 'var(--gold-glow)' }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Open Aurenza AI Assistant"
      >
        {open ? <FiX size={24} color="#1A1A1A" /> : <FiMessageCircle size={24} color="#1A1A1A" />}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 right-6 z-40 w-80 sm:w-96 h-[28rem] rounded-2xl flex flex-col overflow-hidden"
            style={{ background: 'var(--card-bg)', border: '1px solid var(--border-gold)', boxShadow: 'var(--gold-glow)' }}
          >
            <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <p className="font-display text-sm tracking-widest" style={{ color: 'var(--text-gold)' }}>AURENZA AI</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Your personal jewellery concierge</p>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {messages.map((m, idx) => (
                <div key={idx} className={`text-sm max-w-[85%] px-3 py-2 rounded-xl whitespace-pre-wrap ${m.role === 'user' ? 'ml-auto' : ''}`}
                  style={{
                    background: m.role === 'user' ? 'var(--champagne-gold)' : 'var(--bg-secondary)',
                    color: m.role === 'user' ? '#1A1A1A' : 'var(--text-primary)',
                  }}
                >
                  {m.content}
                </div>
              ))}
              {sending && <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Aurenza AI is typing…</div>}
              <div ref={scrollRef} />
            </div>
            <div className="p-3 flex gap-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Ask Aurenza AI…"
                className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
                style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
              <button onClick={sendMessage} className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: 'var(--champagne-gold)' }}>
                <FiSend size={16} color="#1A1A1A" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AIAssistant;
