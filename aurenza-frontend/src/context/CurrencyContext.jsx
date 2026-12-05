import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { CURRENCIES, CURRENCY_CODES, formatCurrency } from '../utils/currency';

const STORAGE_KEY = 'aurenza_display_currency';

const CurrencyContext = createContext({
  currency: 'PKR',
  setCurrency: () => {},
  formatPrice: (n) => formatCurrency(n),
  currencies: CURRENCIES,
  codes: CURRENCY_CODES,
  isForeignCurrency: false,
});

export const CurrencyProvider = ({ children }) => {
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, 'PKR');
    } catch {
      // ignore storage errors
    }
  }, []);

  const setCurrency = useCallback(() => {
    // Payments and pricing are strictly in PKR
  }, []);

  const formatPrice = useCallback((amountPkr) => formatCurrency(amountPkr), []);

  const value = useMemo(
    () => ({
      currency: 'PKR',
      setCurrency,
      formatPrice,
      currencies: CURRENCIES,
      codes: CURRENCY_CODES,
      isForeignCurrency: false,
    }),
    [setCurrency, formatPrice]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
};

export const useCurrency = () => useContext(CurrencyContext);
