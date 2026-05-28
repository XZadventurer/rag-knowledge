import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Search, FileText, TrendingDown, Clock, ThumbsUp, ThumbsDown, Loader2, Paperclip } from 'lucide-react';
import { message } from 'antd';
import styles from './modal.module.css';
import { hermesApi } from '../../services/api';
import type { ConfigsResponse, LabelListResponse } from './types';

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
  if (score >= 0.85) return '#17a39b';
  if (score >= 0.7)  return '#d97706';
  return '#999999';
};

interface Props {
  onClose: () => void;
}

const SearchModal: React.FC<Props> = ({ onClose }) => {
  const [query, setQuery]                 = useState('');
  const [results, setResults]             = useState<SearchChunk[]>([]);
  const [loading, setLoading]             = useState(false);
  const [searched, setSearched]           = useState(false);
  const [sortMode, setSortMode]           = useState<SortMode>('relevance');
  const [closing, setClosing]             = useState(false);
  const [rewrittenQuery, setRewrittenQuery] = useState('');
  const [blockMessage, setBlockMessage]     = useState('');
  const [feedback, setFeedback]           = useState<Record<string, 'strong' | 'weak' | null>>({});
  const [autoOptimize, setAutoOptimize]   = useState(false);
  const [topK, setTopK]                   = useState(10);
  const [labels, setLabels]               = useState<string[]>([]);
  const [selectedLabel, setSelectedLabel] = useState('');
  const [selectedType, setSelectedType]   = useState('');
  const [selectedFile, setSelectedFile]       = useState<File | null>(null);
  const [lightboxUrl, setLightboxUrl]         = useState<string | null>(null);
  const [appliedStrategy, setAppliedStrategy] = useState('');
  const [configuredStrategy, setConfiguredStrategy] = useState('');
  const inputRef    = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeTimer  = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queryRef    = useRef('');

  const handleClose = useCallback(() => {
    setClosing(true);
    closeTimer.current = setTimeout(onClose, 150);
  }, [onClose]);

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxUrl) { setLightboxUrl(null); return; }
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose, lightboxUrl]);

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
        if (res.meta?.applied_strategy)    setAppliedStrategy(res.meta.applied_strategy);
        if (res.meta?.configured_strategy) setConfiguredStrategy(res.meta.configured_strategy);
      } else if (!res.success && res.error?.message) {
        setBlockMessage(res.error.message);
      }
    } catch {
      message.error('检索失败，请重试');
    } finally {
      setLoading(false);
    }
  }, [topK, selectedFile]);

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
        // revert on failure
        setFeedback(f => ({ ...f, [chunkId]: prev ?? null }));
        message.error('反馈提交失败');
      }
    }
  }, [feedback]);

  const sortedResults = [...results].sort((a, b) => {
    if (sortMode === 'relevance') return b.similarity - a.similarity;
    const ta = a.document_created_at ? new Date(a.document_created_at).getTime() : 0;
    const tb = b.document_created_at ? new Date(b.document_created_at).getTime() : 0;
    return tb - ta;
  });

  return (
    <>
    <div
      className={`${styles.overlay} ${closing ? styles.overlayClosing : ''}`}
      onClick={e => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div className={`${styles.modal} ${closing ? styles.modalClosing : ''}`} style={{height:"calc(100vh - 200px)"}}>

        {/* Header */}
        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>知识检索</span>
          <button className={styles.closeBtn} onClick={handleClose}><X size={16} /></button>
        </div>

        {/* Search bar */}
        <div className={styles.searchBar}>
          <Search size={15} className={styles.searchIcon} />
          <input
            ref={inputRef}
            className={styles.searchInput}
            placeholder="输入关键词检索知识库内容…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,audio/*"
            style={{ display: 'none' }}
            onChange={e => {
              const f = e.target.files?.[0] ?? null;
              setSelectedFile(f);
              e.target.value = '';
            }}
          />
          <button
            className={`${styles.fileAttachBtn} ${selectedFile ? styles.fileAttachBtnActive : ''}`}
            onClick={() => fileInputRef.current?.click()}
            title="附加图片或音频文件"
          >
            <Paperclip size={14} />
          </button>
          <button className={styles.searchBtn} onClick={handleSearch} disabled={loading}>
            {loading ? <Loader2 size={14} className={styles.spinIcon} /> : '检索'}
          </button>
        </div>
        {selectedFile && (
          <div className={styles.fileChipRow}>
            <div className={styles.fileChip}>
              <Paperclip size={11} />
              <span className={styles.fileChipName}>{selectedFile.name}</span>
              <button
                className={styles.fileChipRemove}
                onClick={() => setSelectedFile(null)}
                title="移除文件"
              ><X size={11} /></button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className={styles.filterSection}>
          <div className={styles.filterRow}>
            <span className={styles.filterName}>标签</span>
            <div className={styles.filterPills}>
              <button
                className={`${styles.filterPill} ${selectedLabel === '' ? styles.filterPillActive : ''}`}
                onClick={() => setSelectedLabel('')}
              >全部</button>
              {labels.map(l => (
                <button
                  key={l}
                  className={`${styles.filterPill} ${selectedLabel === l ? styles.filterPillActive : ''}`}
                  onClick={() => setSelectedLabel(selectedLabel === l ? '' : l)}
                >{l}</button>
              ))}
            </div>
          </div>
          <div className={styles.filterRow}>
            <span className={styles.filterName}>类型</span>
            <div className={styles.filterPills}>
              <button
                className={`${styles.filterPill} ${selectedType === '' ? styles.filterPillActive : ''}`}
                onClick={() => setSelectedType('')}
              >全部</button>
              {FILE_TYPES.map(({ value, label }) => (
                <button
                  key={value}
                  className={`${styles.filterPill} ${selectedType === value ? styles.filterPillActive : ''}`}
                  onClick={() => setSelectedType(selectedType === value ? '' : value)}
                >{label}</button>
              ))}
            </div>
          </div>
        </div>

        {/* Sort + count bar */}
        {searched && !loading && (
          <div className={styles.controlBar}>
            <span className={styles.resultCount}>
              共 <strong>{results.length}</strong> 个匹配块
            </span>
            <div className={styles.sortGroup}>
              <button
                className={`${styles.sortBtn} ${sortMode === 'relevance' ? styles.sortBtnActive : ''}`}
                onClick={() => setSortMode('relevance')}
              ><TrendingDown size={13} />相关性</button>
              <button
                className={`${styles.sortBtn} ${sortMode === 'time' ? styles.sortBtnActive : ''}`}
                onClick={() => setSortMode('time')}
              ><Clock size={13} />时间</button>
            </div>
          </div>
        )}

        {/* Results */}
        <div className={styles.resultArea}>
          {rewrittenQuery && searched && !loading && (
            <div className={styles.rewrittenQueryBanner}>
              <span className={styles.rewrittenQueryLabel}>查询拓展：</span>
              <span className={styles.rewrittenQueryText}>{rewrittenQuery}</span>
            </div>
          )}
          {searched && !loading && appliedStrategy && configuredStrategy && appliedStrategy !== configuredStrategy && (
            <div className={styles.strategyBanner}>
              <span className={styles.strategyBannerIcon}>💡</span>
              <span className={styles.strategyBannerText}>
                检索策略已自动切换为<strong>{STRATEGY_LABEL[appliedStrategy] ?? appliedStrategy}</strong>（算法检测到效果更佳），配置策略为{STRATEGY_LABEL[configuredStrategy] ?? configuredStrategy}
              </span>
            </div>
          )}
          {!searched && !loading && (
            <div className={styles.emptyHint}>
              <Search size={36} strokeWidth={1} className={styles.emptyIcon} />
              <p>输入关键词，按回车或点击检索</p>
            </div>
          )}

          {loading && (
            <div className={styles.emptyHint}>
              <Loader2 size={36} strokeWidth={1} className={styles.loadingIcon} />
              <p>检索中…</p>
            </div>
          )}

          {searched && !loading && results.length === 0 && !blockMessage && (
            <div className={styles.emptyHint}>
              <Search size={36} strokeWidth={1} className={styles.emptyIcon} />
              <p>未找到相关内容</p>
            </div>
          )}

          {searched && !loading && blockMessage && (
            <div className={styles.blockMessageBanner}>
              <span className={styles.blockMessageText}>{blockMessage}</span>
            </div>
          )}

          {sortedResults.map(chunk => (
            <div key={chunk.chunk_id} className={styles.chunkCard}>
              <div className={styles.chunkMeta}>
                <div className={styles.chunkFileInfo}>
                  <FileText size={13} className={styles.fileGroupIcon} />
                  <span className={styles.chunkFilename}>{chunk.filename}</span>
                  <span className={styles.chunkIndexTag}>#{chunk.chunk_id}</span>
                  {chunk.document_created_at && (
                    <span className={styles.chunkTimeTag}>
                      {new Date(chunk.document_created_at).toLocaleDateString('zh-CN')}
                    </span>
                  )}
                </div>
                <div className={styles.chunkRight}>
                  <span
                    className={styles.scoreTag}
                    style={{
                      color: scoreColor(chunk.similarity),
                      borderColor: `${scoreColor(chunk.similarity)}44`,
                      background: `${scoreColor(chunk.similarity)}11`,
                    }}
                  >{isFinite(chunk.similarity) ? (chunk.similarity * 100).toFixed(1) : '--'}%</span>
                  {autoOptimize && (
                    <div className={styles.feedbackBtns}>
                      <button
                        className={`${styles.feedbackBtn} ${feedback[chunk.chunk_id] === 'strong' ? styles.feedbackStrongActive : ''}`}
                        onClick={() => handleFeedback(chunk.chunk_id, 'strong')}
                        title="强相关"
                      ><ThumbsUp size={12} /></button>
                      <button
                        className={`${styles.feedbackBtn} ${feedback[chunk.chunk_id] === 'weak' ? styles.feedbackWeakActive : ''}`}
                        onClick={() => handleFeedback(chunk.chunk_id, 'weak')}
                        title="弱相关"
                      ><ThumbsDown size={12} /></button>
                    </div>
                  )}
                </div>
              </div>
              <div className={styles.chunkContent}>{chunk.content}</div>
              {chunk.document_download_url && isImageType(chunk.file_type) && (
                <div className={styles.chunkMedia}>
                  <img
                    src={chunk.document_download_url}
                    className={styles.chunkImageThumb}
                    onClick={() => setLightboxUrl(chunk.document_download_url!)}
                    alt={chunk.filename}
                    title="点击查看大图"
                  />
                </div>
              )}
              {chunk.document_download_url && isAudioType(chunk.file_type) && (
                <div className={styles.chunkMedia}>
                  <audio controls src={chunk.document_download_url} className={styles.audioPlayer} />
                </div>
              )}
              {chunk.document_created_at && (
                <div className={styles.chunkFooter}>
                  <Clock size={11} />
                  {new Date(chunk.document_created_at).toLocaleString('zh-CN', {
                    year: 'numeric', month: '2-digit', day: '2-digit',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

      </div>
    </div>
    {lightboxUrl && (
      <div className={styles.lightboxOverlay} onClick={() => setLightboxUrl(null)}>
        <button className={styles.lightboxClose} onClick={() => setLightboxUrl(null)} title="关闭">
          <X size={20} />
        </button>
        <img
          src={lightboxUrl}
          className={styles.lightboxImage}
          alt="图片预览"
          onClick={e => e.stopPropagation()}
        />
      </div>
    )}
    </>
  );
};

export default SearchModal;
