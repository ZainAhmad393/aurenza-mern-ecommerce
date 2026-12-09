import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/axios';
import { cachedFetch, getCachedSync, invalidateApiCache, setCachedValue } from '../utils/apiCache';
import { DEFAULT_STORE_CONFIG, mergeStoreConfig } from '../utils/storeConfigHelpers';

const StoreConfigContext = createContext({
  config: DEFAULT_STORE_CONFIG,
  loaded: false,
  refreshStoreConfig: async () => DEFAULT_STORE_CONFIG,
});

export const StoreConfigProvider = ({ children }) => {
  const [config, setConfig] = useState(() => {
    const cached = getCachedSync('content:store-config');
    return cached ? mergeStoreConfig(cached) : DEFAULT_STORE_CONFIG;
  });
  const [loaded, setLoaded] = useState(() => Boolean(getCachedSync('content:store-config')));

  const loadConfig = useCallback(async ({ force = false, overrideData = null } = {}) => {
    try {
      if (overrideData && typeof overrideData === 'object') {
        const next = mergeStoreConfig(overrideData);
        setCachedValue('content:store-config', next);
        setConfig(next);
        setLoaded(true);
        return next;
      }
      if (force) {
        invalidateApiCache('content:');
      }
      const data = await cachedFetch(
        'content:store-config',
        () => api.get('/content/store-config').then((res) => res.data),
        { ttlMs: 0, staleWhileRevalidateMs: 0, force: true }
      );
      const next = mergeStoreConfig(data);
      setCachedValue('content:store-config', next);
      setConfig(next);
      setLoaded(true);
      return next;
    } catch {
      setLoaded(true);
      return config;
    }
  }, []);

  useEffect(() => {
    loadConfig({ force: true });
  }, [loadConfig]);

  const refreshStoreConfig = useCallback(
    (overrideData = null) => loadConfig({ force: true, overrideData }),
    [loadConfig]
  );

  return (
    <StoreConfigContext.Provider value={{ config, loaded, refreshStoreConfig }}>
      {children}
    </StoreConfigContext.Provider>
  );
};

export const useStoreConfig = () => useContext(StoreConfigContext);
