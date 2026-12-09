import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ADMIN_THEME_KEY = 'aurenza_admin_theme';

const ThemeContext = createContext({
  theme: 'ivory',
  adminTheme: 'light',
  toggleAdminTheme: () => {},
});

export const ThemeProvider = ({ children }) => {
  const [adminTheme, setAdminTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(ADMIN_THEME_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'ivory');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#0F3D33');
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_THEME_KEY, adminTheme);
    } catch {
      // ignore storage failure
    }
  }, [adminTheme]);

  const toggleAdminTheme = useCallback(() => {
    setAdminTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return (
    <ThemeContext.Provider value={{ theme: 'ivory', adminTheme, toggleAdminTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
