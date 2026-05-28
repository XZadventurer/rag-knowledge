// API Response Types
export interface Document {
  id: string;
  user_id: string;
  filename: string;
  file_type: string;
  file_size: number;
  chunk_count: number;
  created_at: string;
  updated_at: string;
  status: 'waiting' | 'running' | 'success' | 'failed';
  download_url?: string;
  labels?: { id: string; name: string }[];
}

export interface Task {
  id: number;
  name: string;
  status: 'waiting' | 'processing' | 'completed' | 'failed';
  args: Record<string, any>;
  result: Record<string, any>;
  retry_times: number;
  schedule_at: string | null;
  start_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UploadResponse {
  success: boolean;
  data: {
    document: Document;
    task: Task;
  };
  message: string;
  meta: null;
}

export interface DocumentListResponse {
  success: boolean;
  data: Document[];
  message: string;
  meta: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
}

// Legacy types (for compatibility)
export interface KnowledgeFile {
  id: string;
  name: string;
  size: number;
  fileType: string;
  chunkCount: number;
  uploadedAt: number;
  sourceUrl: string;
  status: 'processing' | 'completed' | 'failed';
}

export interface AsyncTask {
  id: string;
  name: string;
  createdAt: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

export interface ChunkItem {
  chunkId: string;
  content: string;
}

export interface Chunk {
  id: string;
  document_id: string;
  content: string;
  chunk_index: number;
  metadata: Record<string, any>;
  created_at: string;
}

export interface ChunkListResponse {
  success: boolean;
  data: Chunk[];
  message: string;
  meta: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  } | null;
}

// Label Types
export interface Label {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface LabelListResponse {
  success: boolean;
  data: Label[];
  message: string;
  meta: null;
}

export interface LabelCreateRequest {
  name: string;
}

export interface LabelCreateResponse {
  success: boolean;
  data: Label;
  message: string;
  meta: null;
}

export interface LabelDeleteResponse {
  success: boolean;
  data: null;
  message: string;
  meta: null;
}

// Synonym Types
export interface SynonymPair {
  id: string;
  user_id: string;
  term: string;
  colloquial: string;
  created_at: string;
  updated_at: string;
}

export interface SynonymListResponse {
  success: boolean;
  data: SynonymPair[];
  message: string;
  meta: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
}

export interface SynonymCreateRequest {
  term: string;
  colloquial: string;
}

export interface SynonymResponse {
  success: boolean;
  data: SynonymPair;
  message: string;
  meta: null;
}

export interface SynonymDeleteResponse {
  success: boolean;
  data: null;
  message: string;
  meta: null;
}

// Sensitive Word Types
export interface SensitiveWord {
  id: string;
  user_id: string;
  word: string;
  created_at: string;
  updated_at: string;
}

export interface SensitiveWordListResponse {
  success: boolean;
  data: SensitiveWord[];
  message: string;
  meta: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
}

export interface SensitiveWordResponse {
  success: boolean;
  data: SensitiveWord;
  message: string;
  meta: null;
}

export interface SensitiveWordDeleteResponse {
  success: boolean;
  data: null;
  message: string;
  meta: null;
}

// Search Strategy Cache Types
export interface SearchStrategyCache {
  id: string;
  user_id: string;
  query_text: string;
  similarity_score: number;
  keyword_score: number;
  created_at: string;
  updated_at: string;
}

export interface SearchStrategyCacheListResponse {
  success: boolean;
  data: SearchStrategyCache[];
  message: string;
  meta: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
}

// Config Types
export interface ConfigItem {
  config_key: string;
  config_value: string | number | boolean;
  config_type: 'int' | 'str' | 'enum' | 'bool';
  display_name: string;
  description: string;
  options: string[] | null;
  is_overridden: boolean;
}

export interface ConfigsResponse {
  success: boolean;
  data: {
    configs: ConfigItem[];
    overridden_count: number;
    default_count: number;
  };
  message: string;
  meta: null;
}

export interface ConfigUpdateResponse {
  success: boolean;
  data: null;
  message: string;
  meta: null;
}
