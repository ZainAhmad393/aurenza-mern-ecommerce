import { createContext, useContext, useEffect } from 'react';

const ThemeContext = createContext({
  theme: 'paper',
  toggleTheme: () => {},
});

export const ThemeProvider = ({ children }) => {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'paper');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#E4ECE6');
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme: 'paper', toggleTheme: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
