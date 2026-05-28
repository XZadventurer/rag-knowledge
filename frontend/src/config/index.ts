/**
 * Application Configuration
 * Priority: localStorage > window.__ENV__ (runtime) > import.meta.env (build-time) > hardcoded default
 */

// Runtime environment variables injected by entrypoint.sh into /config.js
declare global {
  interface Window {
    __ENV__?: {
      VITE_RAG_URL?: string;
      VITE_RAG_API_KEY?: string;
    };
  }
}

const getSafeLocalStorage = (key: string, defaultValue: string): string => {
  try {
    return localStorage.getItem(key) || defaultValue;
  } catch (e) {
    return defaultValue;
  }
};

// window.__ENV__ is injected at runtime by entrypoint.sh — it always wins over localStorage
const runtimeEnv = () => window.__ENV__ ?? {};

export const config = {
  // RAG API Configuration
  rag: {
    get url() {
      const runtime = runtimeEnv().VITE_RAG_URL;
      if (runtime !== undefined) return runtime;
      return getSafeLocalStorage(
        'rag_url',
        import.meta.env.VITE_RAG_URL || ''
      );
    },
    set url(value: string) {
      try {
        localStorage.setItem('rag_url', value);
      } catch (e) {
        console.error('Failed to save RAG URL', e);
      }
    },
    get apiKey() {
      const runtime = runtimeEnv().VITE_RAG_API_KEY;
      if (runtime !== undefined) return runtime;
      return getSafeLocalStorage(
        'rag_api_key',
        import.meta.env.VITE_RAG_API_KEY || ''
      );
    },
    set apiKey(value: string) {
      try {
        localStorage.setItem('rag_api_key', value);
      } catch (e) {
        console.error('Failed to save RAG API Key', e);
      }
    },
  },

  // Debug mode
  debug: import.meta.env.VITE_DEBUG === 'true',
};
