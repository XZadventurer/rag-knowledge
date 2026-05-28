import { config } from '../config/index';

/**
 * Hermes API Client
 * Integrated with both Gateway and Dashboard APIs
 */

// ==================== Types ====================

export interface MessageContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string };
}

export interface Message {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string | MessageContentPart[];
}

export interface Model {
  id: string;
  object: string;
  created: number;
  owned_by: string;
}


export interface SkillInfo {
  name: string;
  description: string;
  category: string;
  enabled: boolean;
}

export interface LogEntry {
  file: string;
  lines: string[];
}

export interface AnalyticsResponse {
  daily: any[];
  by_model: any[];
  totals: any;
}

// ==================== Client ====================

class HermesApi {

  private get ragUrl() {
    return config.rag.url;
  }


  private get ragHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.rag.apiKey}`,
    };
  }
  // --- RAG API ---
  private async fetchRag<T>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.ragUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        ...this.ragHeaders,
        ...options.headers,
      },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${res.status}: ${text}`);
    }
    return res.json();
  }

  async uploadDocument(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const url = `${this.ragUrl}/rag/documents/upload`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${config.rag.apiKey}` },
      body: formData,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${res.status}: ${text}`);
    }
    return res.json();
  }

  getDocuments(params: { page?: number; page_size?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.page_size) qs.set('page_size', String(params.page_size));
    return this.fetchRag<any>(`/rag/documents?${qs.toString()}`);
  }

  deleteDocument(docId: string) {
    return this.fetchRag<any>(`/rag/documents/${docId}`, { method: 'DELETE' });
  }

  getDocumentChunks(docId: string, params?: { page?: number; page_size?: number }) {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.page_size) qs.set('page_size', String(params.page_size));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.fetchRag<any>(`/rag/documents/${docId}/chunks${query}`);
  }

  getLabels() {
    return this.fetchRag<any>('/rag/labels');
  }

  createLabel(payload: { name: string }) {
    return this.fetchRag<any>('/rag/labels', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  deleteLabel(labelId: string) {
    return this.fetchRag<any>(`/rag/labels/${labelId}`, { method: 'DELETE' });
  }

  async search(params: { query: string; top_k: number; file_type: string; label: string; file?: File }) {
    const url = `${this.ragUrl}/rag/search/file`;
    const { 'Content-Type': _, ...headersWithoutCT } = this.ragHeaders;
    const form = new FormData();
    form.append('query', params.query);
    form.append('top_k', String(params.top_k));
    form.append('file_type', params.file_type);
    form.append('label', params.label);
    if (params.file) form.append('file', params.file);
    const res = await fetch(url, { method: 'POST', headers: headersWithoutCT, body: form });
    return res.json();
  }

  searchFeedback(params: { chunk_id: string; query: string; is_relevant: boolean }) {
    return this.fetchRag<any>('/rag/search/feedback', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  getConfigs() {
    return this.fetchRag<any>('/rag/configs');
  }

  updateConfig(configKey: string, configValue: string | number | boolean) {
    return this.fetchRag<any>(`/rag/configs/${configKey}`, {
      method: 'PUT',
      body: JSON.stringify({ config_value: String(configValue) }),
    });
  }

  // --- Synonyms API ---
  getSynonyms(params: { page?: number; page_size?: number; search?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.page)      qs.set('page',      String(params.page));
    if (params.page_size) qs.set('page_size', String(params.page_size));
    if (params.search)    qs.set('search',    params.search);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.fetchRag<any>(`/rag/synonyms${query}`);
  }

  createSynonym(payload: { term: string; colloquial: string }) {
    return this.fetchRag<any>('/rag/synonyms', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateSynonym(pairId: string, payload: { term: string; colloquial: string }) {
    return this.fetchRag<any>(`/rag/synonyms/${pairId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  deleteSynonym(pairId: string) {
    return this.fetchRag<any>(`/rag/synonyms/${pairId}`, { method: 'DELETE' });
  }

  async uploadSynonyms(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const url = `${this.ragUrl}/rag/synonyms/upload`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.rag.apiKey}` },
      body: formData,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${res.status}: ${text}`);
    }
    return res.json();
  }

  // --- Sensitive Words API ---
  getSensitiveWords(params: { page?: number; page_size?: number; search?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.page)      qs.set('page',      String(params.page));
    if (params.page_size) qs.set('page_size', String(params.page_size));
    if (params.search)    qs.set('search',    params.search);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.fetchRag<any>(`/rag/sensitive-words${query}`);
  }

  createSensitiveWord(payload: { word: string }) {
    return this.fetchRag<any>('/rag/sensitive-words', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateSensitiveWord(wordId: string, payload: { word: string }) {
    return this.fetchRag<any>(`/rag/sensitive-words/${wordId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  deleteSensitiveWord(wordId: string) {
    return this.fetchRag<any>(`/rag/sensitive-words/${wordId}`, { method: 'DELETE' });
  }

  async uploadSensitiveWords(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const url = `${this.ragUrl}/rag/sensitive-words/upload`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.rag.apiKey}` },
      body: formData,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${res.status}: ${text}`);
    }
    return res.json();
  }

  getSearchStrategyCaches(params: { page?: number; page_size?: number; search?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.page)      qs.set('page',      String(params.page));
    if (params.page_size) qs.set('page_size', String(params.page_size));
    if (params.search)    qs.set('search',    params.search);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.fetchRag<any>(`/rag/search-strategy-caches${query}`);
  }
}

export const hermesApi = new HermesApi();
