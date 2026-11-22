import { FiMoon, FiSun } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';

const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="az-icon-button az-desktop-only"
      style={{ border: '1px solid var(--border-subtle)' }}
    >
      {isDark ? <FiSun size={16} strokeWidth={1.7} /> : <FiMoon size={16} strokeWidth={1.7} />}
    </button>
  );
};

export default ThemeToggle;
