import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../api/axios';

const AIAssistant = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        "Welcome to the Aurenza bench. Share your occasion, outfit palette, or weight preference and we'll suggest matching plates.",
    },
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
      const { data } = await api.post('/ai/chat', {
        message: userMsg.content,
        history: history.slice(0, -1),
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I ran into an issue. Please try again shortly.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="atelier-float-bench"
        aria-label="Open Aurenza Bench Advisor"
      >
        {open ? 'Close' : 'Ask bench'}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="atelier-chat-panel"
          >
            <div className="px-4 py-3 border-b hairline-rule paper-box">
              <p className="specimen-stamp">Aurenza Bench</p>
              <p className="text-xs mt-0.5 ink-muted">
                Sizing, metal &amp; gift notes
              </p>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`atelier-chat-msg ${
                    m.role === 'user' ? 'atelier-chat-msg--user' : ''
                  }`}
                >
                  {m.content}
                </div>
              ))}
              {sending && (
                <div className="text-xs ink-muted">
                  Writing a reply…
                </div>
              )}
              <div ref={scrollRef} />
            </div>
            <div className="p-3 flex gap-2 border-t hairline-rule">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Ask about rings, sets, or sizing…"
                className="flex-1 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={sendMessage}
                aria-label="Send message"
                className="btn-primary px-3 py-2 min-h-[36px]"
              >
                Send
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AIAssistant;
