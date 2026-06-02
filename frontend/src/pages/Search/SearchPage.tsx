import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, FileText, TrendingDown, Clock, ThumbsUp, ThumbsDown,
  Paperclip, X, ArrowLeft
} from 'lucide-react';
import { motion } from 'framer-motion';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/Button';

import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { useToast } from '../../components/Toast';
import type { ConfigsResponse, LabelListResponse } from '../Knowledge/types';
import { hermesApi } from '../../services/api';

const FILE_TYPES: { value: string; label: string }[] = [
  { value: 'Text',  label: 'Text'  },
  { value: 'Image', label: 'Image' },
  { value: 'Audio', label: 'Audio' },
];

interface SearchChunk {
  chunk_id: string;
  document_id: string;
  filename: string;
  file_type: string;
  content: string;
  chunk_index: number;
  similarity: number;
  metadata: Record<string, any> | null;
  document_created_at?: string;
  document_download_url?: string;
}

type SortMode = 'relevance' | 'time';

const STRATEGY_LABEL: Record<string, string> = {
  similarity: '相似度召回',
  keyword: '关键词召回',
  hybrid: '智能混合召回',
};

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'tiff', 'tif', 'avif', 'heic']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a', 'opus', 'wma', 'aiff']);

const isImageType = (t: string) => IMAGE_EXTS.has(t.toLowerCase());
const isAudioType = (t: string) => AUDIO_EXTS.has(t.toLowerCase());

const scoreColor = (score: number) => {
  if (score >= 0.85) return 'text-success-600 bg-success-50 border-success-200';
  if (score >= 0.7)  return 'text-warning-600 bg-warning-50 border-warning-200';
  return 'text-slate-500 bg-slate-50 border-slate-200';
};

const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const { error: toastError } = useToast();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchChunk[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [rewrittenQuery, setRewrittenQuery] = useState('');
  const [blockMessage, setBlockMessage] = useState('');
  const [feedback, setFeedback] = useState<Record<string, 'strong' | 'weak' | null>>({});
  const [autoOptimize, setAutoOptimize] = useState(false);
  const [topK, setTopK] = useState(10);
  const [labels, setLabels] = useState<string[]>([]);
  const [selectedLabel, setSelectedLabel] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [appliedStrategy, setAppliedStrategy] = useState('');
  const [configuredStrategy, setConfiguredStrategy] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryRef = useRef('');

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxUrl) { setLightboxUrl(null); return; }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxUrl]);

  useEffect(() => {
    const load = async () => {
      try {
        const [configRes, labelRes] = await Promise.all([
          hermesApi.getConfigs() as Promise<ConfigsResponse>,
          hermesApi.getLabels() as Promise<LabelListResponse>,
        ]);
        if (configRes.success) {
          const configs = configRes.data.configs;
          const autoOpt = configs.find((x: any) => x.config_key === 'AUTO_OPTIMIZE');
          if (autoOpt) setAutoOptimize(Boolean(autoOpt.config_value));
          const topKCfg = configs.find((x: any) => x.config_key === 'TOP_K');
          if (topKCfg) setTopK(Number(topKCfg.config_value));
        }
        if (labelRes.success) setLabels(labelRes.data.map(l => l.name));
      } catch (err) {
        console.error('Failed to load configs:', err);
      }
    };
    load();
  }, []);

  const doSearch = useCallback(async (q: string, label: string, fileType: string) => {
    if (!q.trim() && !selectedFile) return;
    setLoading(true);
    setSearched(true);
    setResults([]);
    setFeedback({});
    setRewrittenQuery('');
    setBlockMessage('');
    setAppliedStrategy('');
    setConfiguredStrategy('');
    queryRef.current = q.trim();
    try {
      const res = await hermesApi.search({
        query: q.trim(),
        top_k: topK,
        file_type: fileType,
        label,
        ...(selectedFile ? { file: selectedFile } : {}),
      });
      if (res.success && Array.isArray(res.data)) {
        setResults(res.data as SearchChunk[]);
        if (res.meta?.rewritten_query) setRewrittenQuery(res.meta.rewritten_query);
        if (res.meta?.applied_strategy) setAppliedStrategy(res.meta.applied_strategy);
        if (res.meta?.configured_strategy) setConfiguredStrategy(res.meta.configured_strategy);
      } else if (!res.success && res.error?.message) {
        setBlockMessage(res.error.message);
      }
    } catch {
      toastError('检索失败，请重试');
    } finally {
      setLoading(false);
    }
  }, [topK, selectedFile, toastError]);

  const handleSearch = useCallback(
    () => doSearch(query, selectedLabel, selectedType),
    [doSearch, query, selectedLabel, selectedType],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Enter') handleSearch(); };

  useEffect(() => {
    if (searched && query.trim()) doSearch(query, selectedLabel, selectedType);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLabel, selectedType]);

  const handleFeedback = useCallback(async (chunkId: string, type: 'strong' | 'weak') => {
    const prev = feedback[chunkId];
    const next = prev === type ? null : type;
    setFeedback(f => ({ ...f, [chunkId]: next }));
    if (next !== null) {
      try {
        await hermesApi.searchFeedback({
          chunk_id: chunkId,
          query: queryRef.current,
          is_relevant: next === 'strong',
        });
      } catch {
        setFeedback(f => ({ ...f, [chunkId]: prev ?? null }));
        toastError('反馈提交失败');
      }
    }
  }, [feedback, toastError]);

  const sortedResults = [...results].sort((a, b) => {
    if (sortMode === 'relevance') return b.similarity - a.similarity;
    const ta = a.document_created_at ? new Date(a.document_created_at).getTime() : 0;
    const tb = b.document_created_at ? new Date(b.document_created_at).getTime() : 0;
    return tb - ta;
  });

  const filterPillClass = (active: boolean) =>
    `px-3 py-1 rounded-full text-xs font-medium border transition-all duration-150 cursor-pointer ${
      active
        ? 'bg-primary-50 text-primary-700 border-primary-200'
        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'
    }`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-4xl mx-auto"
    >
      {/* Header */}
      <div className="mb-6">
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={() => navigate('/knowledge')} className="mb-3 -ml-2">
          返回知识库
        </Button>
        <PageHeader title="知识检索" description="输入关键词检索知识库中的文档内容，支持按标签和类型筛选。" />
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 mb-5">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 outline-none transition-all duration-150 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 pl-10 pr-4 py-3"
              placeholder="输入关键词检索知识库内容…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,audio/*"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0] ?? null;
              setSelectedFile(f);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className={`w-10 h-10 flex items-center justify-center rounded-xl border transition-all duration-150 cursor-pointer ${
              selectedFile
                ? 'bg-primary-50 text-primary-600 border-primary-200'
                : 'bg-white text-slate-400 border-slate-200 hover:border-primary-300 hover:text-primary-500'
            }`}
            title="附加图片或音频文件"
          >
            <Paperclip size={16} />
          </button>
          <Button variant="primary" size="md" onClick={handleSearch} loading={loading}>
            检索
          </Button>
        </div>

        {selectedFile && (
          <div className="flex items-center gap-2 mt-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary-50 text-primary-700 text-xs font-medium border border-primary-100">
              <Paperclip size={12} />
              <span className="truncate max-w-[200px]">{selectedFile.name}</span>
              <button
                onClick={() => setSelectedFile(null)}
                className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-primary-100 transition-colors cursor-pointer"
              >
                <X size={11} />
              </button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-400 w-8 flex-shrink-0">标签</span>
            <div className="flex flex-wrap gap-1.5">
              <button className={filterPillClass(selectedLabel === '')} onClick={() => setSelectedLabel('')}>全部</button>
              {labels.map(l => (
                <button key={l} className={filterPillClass(selectedLabel === l)} onClick={() => setSelectedLabel(selectedLabel === l ? '' : l)}>{l}</button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-400 w-8 flex-shrink-0">类型</span>
            <div className="flex flex-wrap gap-1.5">
              <button className={filterPillClass(selectedType === '')} onClick={() => setSelectedType('')}>全部</button>
              {FILE_TYPES.map(({ value, label }) => (
                <button key={value} className={filterPillClass(selectedType === value)} onClick={() => setSelectedType(selectedType === value ? '' : value)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Results Header */}
      {searched && !loading && (
        <div className="flex items-center justify-between mb-4 px-1">
          <span className="text-xs text-slate-500">
            共 <strong className="text-slate-700">{results.length}</strong> 个匹配块
          </span>
          <div className="flex items-center gap-1.5 bg-white rounded-lg border border-slate-200 p-0.5">
            <button
              onClick={() => setSortMode('relevance')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                sortMode === 'relevance' ? 'bg-primary-50 text-primary-700' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <TrendingDown size={12} />相关性
            </button>
            <button
              onClick={() => setSortMode('time')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                sortMode === 'time' ? 'bg-primary-50 text-primary-700' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Clock size={12} />时间
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      <div className="space-y-4">
        {rewrittenQuery && searched && !loading && (
          <div className="flex items-baseline gap-2 px-4 py-3 rounded-xl bg-success-50 border border-success-200 text-xs">
            <span className="font-semibold text-success-700 flex-shrink-0">查询拓展：</span>
            <span className="text-success-800">{rewrittenQuery}</span>
          </div>
        )}

        {searched && !loading && appliedStrategy && configuredStrategy && appliedStrategy !== configuredStrategy && (
          <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-warning-50 border border-warning-200 text-xs">
            <span className="flex-shrink-0">💡</span>
            <span className="text-warning-800 leading-relaxed">
              检索策略已自动切换为<strong className="text-warning-900">{STRATEGY_LABEL[appliedStrategy] ?? appliedStrategy}</strong>（算法检测到效果更佳），配置策略为{STRATEGY_LABEL[configuredStrategy] ?? configuredStrategy}
            </span>
          </div>
        )}

        {!searched && !loading && (
          <EmptyState
            icon={<Search size={28} className="text-slate-400" />}
            title="开始检索"
            description="输入关键词，按回车或点击检索按钮开始搜索知识库内容。"
          />
        )}

        {loading && (
          <div className="py-16">
            <LoadingState text="检索中…" />
          </div>
        )}

        {searched && !loading && results.length === 0 && !blockMessage && (
          <EmptyState icon={<Search size={28} className="text-slate-400" />} title="未找到相关内容" />
        )}

        {searched && !loading && blockMessage && (
          <div className="px-4 py-4 rounded-xl bg-warning-50 border border-warning-200 text-sm text-warning-800">
            {blockMessage}
          </div>
        )}

        {sortedResults.map((chunk, idx) => (
          <motion.div
            key={chunk.chunk_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.03 }}
            className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden hover:shadow-md hover:border-slate-300 transition-all duration-200"
          >
            {/* Meta Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-3 bg-slate-50/60 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={14} className="text-slate-400 flex-shrink-0" />
                <span className="text-xs font-semibold text-slate-700 truncate">{chunk.filename}</span>
                <span className="text-[11px] text-slate-400 font-mono flex-shrink-0">#{chunk.chunk_id}</span>
                {chunk.document_created_at && (
                  <span className="text-[11px] text-slate-400 flex-shrink-0">
                    {new Date(chunk.document_created_at).toLocaleDateString('zh-CN')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${scoreColor(chunk.similarity)}`}>
                  {isFinite(chunk.similarity) ? (chunk.similarity * 100).toFixed(1) : '--'}%
                </span>
                {autoOptimize && (
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => handleFeedback(chunk.chunk_id, 'strong')}
                      className={`w-6 h-6 flex items-center justify-center rounded-md transition-all cursor-pointer ${
                        feedback[chunk.chunk_id] === 'strong'
                          ? 'bg-success-50 text-success-600 border border-success-200'
                          : 'text-slate-300 hover:text-slate-500 hover:bg-slate-100'
                      }`}
                      title="强相关"
                    >
                      <ThumbsUp size={12} />
                    </button>
                    <button
                      onClick={() => handleFeedback(chunk.chunk_id, 'weak')}
                      className={`w-6 h-6 flex items-center justify-center rounded-md transition-all cursor-pointer ${
                        feedback[chunk.chunk_id] === 'weak'
                          ? 'bg-danger-50 text-danger-600 border border-danger-200'
                          : 'text-slate-300 hover:text-slate-500 hover:bg-slate-100'
                      }`}
                      title="弱相关"
                    >
                      <ThumbsDown size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Content */}
            <div className="px-5 py-4 text-sm text-slate-600 leading-relaxed whitespace-pre-wrap break-words">
              {chunk.content}
            </div>

            {/* Media */}
            {chunk.document_download_url && isImageType(chunk.file_type) && (
              <div className="px-5 pb-4">
                <img
                  src={chunk.document_download_url}
                  className="max-w-full max-h-[200px] object-contain rounded-lg border border-slate-200 cursor-zoom-in hover:opacity-90 transition-opacity"
                  onClick={() => setLightboxUrl(chunk.document_download_url!)}
                  alt={chunk.filename}
                  title="点击查看大图"
                />
              </div>
            )}
            {chunk.document_download_url && isAudioType(chunk.file_type) && (
              <div className="px-5 pb-4">
                <audio controls src={chunk.document_download_url} className="w-full h-9" />
              </div>
            )}

            {/* Footer */}
            {chunk.document_created_at && (
              <div className="flex items-center gap-1.5 px-5 py-2 border-t border-slate-100 text-[11px] text-slate-400 font-mono">
                <Clock size={11} />
                {new Date(chunk.document_created_at).toLocaleString('zh-CN', {
                  year: 'numeric', month: '2-digit', day: '2-digit',
                  hour: '2-digit', minute: '2-digit',
                })}
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Lightbox */}
      {lightboxUrl && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-[1200] cursor-zoom-out"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="fixed top-5 right-6 w-9 h-9 flex items-center justify-center rounded-xl bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-colors cursor-pointer z-[1201]"
          >
            <X size={18} />
          </button>
          <img
            src={lightboxUrl}
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl shadow-2xl"
            alt="图片预览"
            onClick={e => e.stopPropagation()}
          />
        </motion.div>
      )}
    </motion.div>
  );
};

export default SearchPage;
