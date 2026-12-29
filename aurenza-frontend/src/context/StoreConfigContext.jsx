import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { cachedFetch, getCachedSync, invalidateApiCache, setCachedValue } from '../utils/apiCache';
import { DEFAULT_STORE_CONFIG, mergeStoreConfig } from '../utils/storeConfigHelpers';
import { applyDesignToDocument } from '../utils/themeDesign';

const StoreConfigContext = createContext({
  config: DEFAULT_STORE_CONFIG,
  loaded: false,
  refreshStoreConfig: async () => DEFAULT_STORE_CONFIG,
});

export const StoreConfigProvider = ({ children }) => {
  const [config, setConfig] = useState(() => {
    const cached = getCachedSync('content:store-config', 300_000);
    return cached ? mergeStoreConfig(cached) : DEFAULT_STORE_CONFIG;
  });
  const [loaded, setLoaded] = useState(() => Boolean(getCachedSync('content:store-config', 300_000)));

  useEffect(() => {
    if (config?.designConfig) {
      applyDesignToDocument(config.designConfig);
    }
  }, [config?.designConfig]);

  const loadConfig = useCallback(async ({ force = false, overrideData = null } = {}) => {
    try {
      if (overrideData && typeof overrideData === 'object') {
        const next = mergeStoreConfig(overrideData);
        setCachedValue('content:store-config', next);
        setConfig(next);
        applyDesignToDocument(next.designConfig);
        setLoaded(true);
        return next;
      }
      if (force) {
        invalidateApiCache('content:');
      }
      const data = await cachedFetch(
        'content:store-config',
        () => api.get('/content/store-config').then((res) => res.data),
        force ? { ttlMs: 0, staleWhileRevalidateMs: 0, force: true } : { ttlMs: 60_000, staleWhileRevalidateMs: 300_000 }
      );
      const next = mergeStoreConfig(data);
      setCachedValue('content:store-config', next);
      setConfig(next);
      applyDesignToDocument(next.designConfig);
      setLoaded(true);
      return next;
    } catch {
      setLoaded(true);
      return DEFAULT_STORE_CONFIG;
    }
  }, []);

  useEffect(() => {
    loadConfig({ force: false });
  }, [loadConfig]);

  const refreshStoreConfig = useCallback(
    (overrideData = null) => loadConfig({ force: true, overrideData }),
    [loadConfig]
  );

  const value = useMemo(
    () => ({ config, loaded, refreshStoreConfig }),
    [config, loaded, refreshStoreConfig]
  );

  return (
    <StoreConfigContext.Provider value={value}>
      {children}
    </StoreConfigContext.Provider>
  );
};

export const useStoreConfig = () => useContext(StoreConfigContext);
