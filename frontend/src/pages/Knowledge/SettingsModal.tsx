import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Plus, Trash2, Loader2, Upload, Pencil, Check, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { message, Select } from 'antd';
import styles from './modal.module.css';
import { hermesApi } from '../../services/api';
import type {
  Label, LabelListResponse, LabelCreateResponse, LabelDeleteResponse,
  ConfigItem, ConfigsResponse, ConfigUpdateResponse,
  SynonymPair, SynonymListResponse, SynonymResponse, SynonymDeleteResponse,
  SensitiveWord, SensitiveWordListResponse, SensitiveWordResponse, SensitiveWordDeleteResponse,
  SearchStrategyCache, SearchStrategyCacheListResponse,
} from './types';

interface Props { onClose: () => void; }

type TabKey = 'policy' | 'expansion' | 'sensitive' | 'history';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'policy',    label: '策略管理' },
  { key: 'expansion', label: '查询拓展' },
  { key: 'sensitive', label: '敏感词管理' },
  { key: 'history',   label: '检索历史' },
];

const PAGE_SIZE = 10;

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// ── Module-level sub-components (must NOT be defined inside SettingsModal to avoid remount on every render) ──

interface TableToolbarProps {
  search: string;
  onSearch: (v: string) => void;
  onSearchSubmit: () => void;
  onAdd: () => void;
  addDisabled?: boolean;
  fileRef: React.RefObject<HTMLInputElement | null>;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  addLabel?: string;
  importLabel?: string;
  templateHref?: string;
}

const TableToolbar: React.FC<TableToolbarProps> = ({
  search, onSearch, onSearchSubmit, onAdd, addDisabled,
  fileRef, onImport, addLabel = '新增', importLabel = '导入', templateHref,
}) => (
  <div className={styles.expansionToolbar}>
    <input
      className={styles.toolbarSearch}
      placeholder="输入关键词，按 Enter 搜索"
      value={search}
      onChange={e => onSearch(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') onSearchSubmit(); }}
      onBlur={onSearchSubmit}
    />
    <div className={styles.toolbarRight}>
      <button className={styles.addBtn} onClick={onAdd} disabled={addDisabled}>
        <Plus size={13} /> {addLabel}
      </button>
      <button className={styles.importBtn} onClick={() => fileRef.current?.click()}>
        <Upload size={13} /> {importLabel}
      </button>
      <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={onImport} />
      {templateHref && (
        <a className={styles.templateLink} href={templateHref} download>
          <Download size={12} /> 下载模板
        </a>
      )}
    </div>
  </div>
);

interface PaginationProps {
  meta: { total: number; total_pages: number } | null;
  page: number;
  onPageChange: (p: number) => void;
}

const Pagination: React.FC<PaginationProps> = ({ meta, page, onPageChange }) =>
  !meta ? null : (
    <div className={styles.pagination}>
      <button className={styles.pageBtn} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft size={14} />
      </button>
      <span className={styles.pageInfo}>第 {page} / {meta.total_pages} 页 · 共 {meta.total} 条</span>
      <button className={styles.pageBtn} disabled={page >= meta.total_pages} onClick={() => onPageChange(page + 1)}>
        <ChevronRight size={14} />
      </button>
    </div>
  );

const SettingsModal: React.FC<Props> = ({ onClose }) => {
  // ── Tab ──
  const [activeTab, setActiveTab] = useState<TabKey>('policy');

  // ── Labels ──
  const [labels, setLabels]               = useState<Label[]>([]);
  const [loadingLabels, setLoadingLabels] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [addingTag, setAddingTag]         = useState(false);
  const [newTag, setNewTag]               = useState('');

  // ── Configs ──
  const [configs, setConfigs]               = useState<ConfigItem[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [savingKey, setSavingKey]           = useState<string | null>(null);
  const [chunkSize, setChunkSize]           = useState<number>(512);

  // ── Synonyms ──
  const [synonyms, setSynonyms]                             = useState<SynonymPair[]>([]);
  const [synonymMeta, setSynonymMeta]                       = useState<SynonymListResponse['meta'] | null>(null);
  const [synonymPage, setSynonymPage]                       = useState(1);
  const [synonymSearch, setSynonymSearch]                   = useState('');
  const [loadingSynonyms, setLoadingSynonyms]               = useState(false);
  const [addingRow, setAddingRow]                           = useState(false);
  const [newTerm, setNewTerm]                               = useState('');
  const [newColloquial, setNewColloquial]                   = useState('');
  const [savingNew, setSavingNew]                           = useState(false);
  const [editingId, setEditingId]                           = useState<string | null>(null);
  const [editTerm, setEditTerm]                             = useState('');
  const [editColloquial, setEditColloquial]                 = useState('');
  const [savingEdit, setSavingEdit]                         = useState(false);
  const [pendingDeleteSynonymId, setPendingDeleteSynonymId] = useState<string | null>(null);
  const [deletingSynonymId, setDeletingSynonymId]           = useState<string | null>(null);
  const expansionFileRef                                    = useRef<HTMLInputElement | null>(null);

  // ── Sensitive Words ──
  const [sensitiveWords, setSensitiveWords]                       = useState<SensitiveWord[]>([]);
  const [sensitiveMeta, setSensitiveMeta]                         = useState<SensitiveWordListResponse['meta'] | null>(null);
  const [sensitivePage, setSensitivePage]                         = useState(1);
  const [sensitiveSearch, setSensitiveSearch]                     = useState('');
  const [loadingSensitive, setLoadingSensitive]                   = useState(false);
  const [addingWordRow, setAddingWordRow]                         = useState(false);
  const [newWord, setNewWord]                                     = useState('');
  const [savingNewWord, setSavingNewWord]                         = useState(false);
  const [editingWordId, setEditingWordId]                         = useState<string | null>(null);
  const [editWord, setEditWord]                                   = useState('');
  const [savingEditWord, setSavingEditWord]                       = useState(false);
  const [pendingDeleteWordId, setPendingDeleteWordId]             = useState<string | null>(null);
  const [deletingWordId, setDeletingWordId]                       = useState<string | null>(null);
  const sensitiveFileRef                                          = useRef<HTMLInputElement | null>(null);
  const tipOriginalRef                                            = useRef<string>('');

  // ── Search History ──
  const [historyCaches, setHistoryCaches]       = useState<SearchStrategyCache[]>([]);
  const [historyMeta, setHistoryMeta]           = useState<SearchStrategyCacheListResponse['meta'] | null>(null);
  const [historyPage, setHistoryPage]           = useState(1);
  const [historySearch, setHistorySearch]       = useState('');
  const [loadingHistory, setLoadingHistory]     = useState(false);

  // ── Modal animation ──
  const [closing, setClosing] = useState(false);
  const tagInputRef           = useRef<HTMLInputElement | null>(null);
  const closeTimer            = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const handleClose = useCallback(() => {
    setClosing(true);
    closeTimer.current = setTimeout(onClose, 150);
  }, [onClose]);

  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);
  useEffect(() => { if (addingTag) tagInputRef.current?.focus(); }, [addingTag]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  // ── Fetch on mount ──
  useEffect(() => { fetchLabels(); fetchConfigs(); }, []);

  // ── Load tab data on activation ──
  useEffect(() => {
    if (activeTab === 'expansion') fetchSynonyms(synonymPage, synonymSearch);
    if (activeTab === 'sensitive') fetchSensitiveWords(sensitivePage, sensitiveSearch);
    if (activeTab === 'history')   fetchHistory(1, '');
  }, [activeTab]);

  // ── Labels ──
  const fetchLabels = async () => {
    setLoadingLabels(true);
    try {
      const res: LabelListResponse = await hermesApi.getLabels();
      if (res.success) setLabels(res.data);
    } catch { message.error('获取标签列表失败'); }
    finally { setLoadingLabels(false); }
  };

  const confirmDelete = async (labelId: string) => {
    try {
      const res: LabelDeleteResponse = await hermesApi.deleteLabel(labelId);
      if (res.success) {
        message.success(res.message || '标签删除成功');
        setLabels(prev => prev.filter(l => l.id !== labelId));
      } else { message.error('标签删除失败'); }
    } catch { message.error('标签删除失败，请重试'); }
    finally { setPendingDelete(null); }
  };

  const commitNewTag = async () => {
    const val = newTag.trim();
    setNewTag(''); setAddingTag(false);
    if (!val) return;
    if (labels.some(l => l.name === val)) { message.warning('标签已存在'); return; }
    try {
      const res: LabelCreateResponse = await hermesApi.createLabel({ name: val });
      if (res.success) { message.success(res.message || '标签创建成功'); setLabels(prev => [...prev, res.data]); }
      else { message.error('标签创建失败'); }
    } catch { message.error('标签创建失败，请重试'); }
  };

  // ── Configs ──
  const fetchConfigs = async () => {
    setLoadingConfigs(true);
    try {
      const res: ConfigsResponse = await hermesApi.getConfigs();
      if (res.success) {
        setConfigs(res.data.configs);
        const cs = res.data.configs.find(c => c.config_key === 'CHUNK_SIZE');
        if (cs) setChunkSize(Number(cs.config_value));
      }
    } catch { message.error('获取配置失败'); }
    finally { setLoadingConfigs(false); }
  };

  const updateConfig = async (key: string, value: string | number | boolean) => {
    setSavingKey(key);
    try {
      const res: ConfigUpdateResponse = await hermesApi.updateConfig(key, value);
      if (res.success) {
        message.success(res.message || '配置已更新');
        setConfigs(prev => prev.map(c => c.config_key === key ? { ...c, config_value: value, is_overridden: true } : c));
      } else { message.error('配置更新失败'); }
    } catch { message.error('配置更新失败，请重试'); }
    finally { setSavingKey(null); }
  };

  const getVal = <T,>(key: string, fallback: T): T => {
    const c = configs.find(c => c.config_key === key);
    return c !== undefined ? (c.config_value as unknown as T) : fallback;
  };

  // ── Synonyms ──
  const fetchSynonyms = async (page: number, search: string) => {
    setLoadingSynonyms(true);
    try {
      const res: SynonymListResponse = await hermesApi.getSynonyms({ page, page_size: PAGE_SIZE, search: search || undefined });
      if (res.success) { setSynonyms(res.data); setSynonymMeta(res.meta); }
    } catch { message.error('获取同义词列表失败'); }
    finally { setLoadingSynonyms(false); }
  };

  const handleSynonymSearch = (val: string) => { setSynonymSearch(val); };

  const handleSynonymSearchSubmit = () => { setSynonymPage(1); fetchSynonyms(1, synonymSearch); };

  const handleSynonymPageChange = (p: number) => { setSynonymPage(p); fetchSynonyms(p, synonymSearch); };

  const commitNewSynonym = async () => {
    const term = newTerm.trim(); const colloquial = newColloquial.trim();
    if (!term || !colloquial) { message.warning('专业术语和口语不能为空'); return; }
    setSavingNew(true);
    try {
      const res: SynonymResponse = await hermesApi.createSynonym({ term, colloquial });
      if (res.success) {
        message.success(res.message || '同义词对创建成功');
        setAddingRow(false); setNewTerm(''); setNewColloquial('');
        fetchSynonyms(synonymPage, synonymSearch);
      } else { message.error('创建失败'); }
    } catch { message.error('创建失败，请重试'); }
    finally { setSavingNew(false); }
  };

  const commitEditSynonym = async (id: string) => {
    const term = editTerm.trim(); const colloquial = editColloquial.trim();
    if (!term || !colloquial) { message.warning('专业术语和口语不能为空'); return; }
    setSavingEdit(true);
    try {
      const res: SynonymResponse = await hermesApi.updateSynonym(id, { term, colloquial });
      if (res.success) {
        message.success(res.message || '同义词对修改成功');
        setSynonyms(prev => prev.map(s => s.id === id ? res.data : s));
        setEditingId(null);
      } else { message.error('修改失败'); }
    } catch { message.error('修改失败，请重试'); }
    finally { setSavingEdit(false); }
  };

  const confirmDeleteSynonym = async (id: string) => {
    setDeletingSynonymId(id);
    try {
      const res: SynonymDeleteResponse = await hermesApi.deleteSynonym(id);
      if (res.success) {
        message.success(res.message || '删除成功');
        setSynonyms(prev => prev.filter(s => s.id !== id));
        setSynonymMeta(m => m ? { ...m, total: m.total - 1 } : m);
      } else { message.error('删除失败'); }
    } catch { message.error('删除失败，请重试'); }
    finally { setDeletingSynonymId(null); setPendingDeleteSynonymId(null); }
  };

  const handleExpansionImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try {
      const res = await hermesApi.uploadSynonyms(file);
      if (res.success) { message.success(res.message || '导入成功'); setSynonymPage(1); fetchSynonyms(1, synonymSearch); }
      else { message.error(res.message || '导入失败'); }
    } catch { message.error('导入失败，请重试'); }
  };

  // ── Sensitive Words ──
  const fetchSensitiveWords = async (page: number, search: string) => {
    setLoadingSensitive(true);
    try {
      const res: SensitiveWordListResponse = await hermesApi.getSensitiveWords({ page, page_size: PAGE_SIZE, search: search || undefined });
      if (res.success) { setSensitiveWords(res.data); setSensitiveMeta(res.meta); }
    } catch { message.error('获取敏感词列表失败'); }
    finally { setLoadingSensitive(false); }
  };

  const handleSensitiveSearch = (val: string) => { setSensitiveSearch(val); };

  const handleSensitiveSearchSubmit = () => { setSensitivePage(1); fetchSensitiveWords(1, sensitiveSearch); };

  const handleSensitivePageChange = (p: number) => { setSensitivePage(p); fetchSensitiveWords(p, sensitiveSearch); };

  const commitNewWord = async () => {
    const word = newWord.trim();
    if (!word) { message.warning('敏感词不能为空'); return; }
    setSavingNewWord(true);
    try {
      const res: SensitiveWordResponse = await hermesApi.createSensitiveWord({ word });
      if (res.success) {
        message.success(res.message || '敏感词创建成功');
        setAddingWordRow(false); setNewWord('');
        fetchSensitiveWords(sensitivePage, sensitiveSearch);
      } else { message.error('创建失败'); }
    } catch { message.error('创建失败，请重试'); }
    finally { setSavingNewWord(false); }
  };

  const commitEditWord = async (id: string) => {
    const word = editWord.trim();
    if (!word) { message.warning('敏感词不能为空'); return; }
    setSavingEditWord(true);
    try {
      const res: SensitiveWordResponse = await hermesApi.updateSensitiveWord(id, { word });
      if (res.success) {
        message.success(res.message || '敏感词修改成功');
        setSensitiveWords(prev => prev.map(w => w.id === id ? res.data : w));
        setEditingWordId(null);
      } else { message.error('修改失败'); }
    } catch { message.error('修改失败，请重试'); }
    finally { setSavingEditWord(false); }
  };

  const confirmDeleteWord = async (id: string) => {
    setDeletingWordId(id);
    try {
      const res: SensitiveWordDeleteResponse = await hermesApi.deleteSensitiveWord(id);
      if (res.success) {
        message.success(res.message || '删除成功');
        setSensitiveWords(prev => prev.filter(w => w.id !== id));
        setSensitiveMeta(m => m ? { ...m, total: m.total - 1 } : m);
      } else { message.error('删除失败'); }
    } catch { message.error('删除失败，请重试'); }
    finally { setDeletingWordId(null); setPendingDeleteWordId(null); }
  };

  const handleSensitiveImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try {
      const res = await hermesApi.uploadSensitiveWords(file);
      if (res.success) { message.success(res.message || '导入成功'); setSensitivePage(1); fetchSensitiveWords(1, sensitiveSearch); }
      else { message.error(res.message || '导入失败'); }
    } catch { message.error('导入失败，请重试'); }
  };

  // ── Search History ──
  const fetchHistory = async (page: number, search: string) => {
    setLoadingHistory(true);
    try {
      const res: SearchStrategyCacheListResponse = await hermesApi.getSearchStrategyCaches({ page, page_size: PAGE_SIZE, search: search || undefined });
      if (res.success) { setHistoryCaches(res.data); setHistoryMeta(res.meta); }
    } catch { message.error('获取检索历史失败'); }
    finally { setLoadingHistory(false); }
  };

  const handleHistorySearchSubmit = () => { setHistoryPage(1); fetchHistory(1, historySearch); };
  const handleHistoryPageChange   = (p: number) => { setHistoryPage(p); fetchHistory(p, historySearch); };

  // ── Helpers ──
  const pct = Math.round((chunkSize / 500) * 100);

  const SavingIcon = ({ configKey }: { configKey: string }) =>
    savingKey === configKey ? <Loader2 size={12} className={styles.spinInline} /> : null;

  return (
    <div className={`${styles.overlay} ${closing ? styles.overlayClosing : ''}`}
      onClick={e => { if (e.target === e.currentTarget) handleClose(); }}>
      <div className={`${styles.modal} ${styles.settingsModal} ${closing ? styles.modalClosing : ''}`}>

        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>知识库设置</span>
          <button className={styles.closeBtn} onClick={handleClose}><X size={16} /></button>
        </div>

        <div className={styles.tabBar}>
          {TABS.map(t => (
            <button key={t.key}
              className={`${styles.tabItem} ${activeTab === t.key ? styles.tabItemActive : ''}`}
              onClick={() => setActiveTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className={styles.modalBody}>

          {/* ══════════════ 策略管理 ══════════════ */}
          {activeTab === 'policy' && (
            <>
              <div className={styles.section}>
                <div className={styles.sectionTitle}>标签管理</div>
                <div className={styles.tagArea}>
                  {loadingLabels ? (
                    <span className={styles.loadingHint}><Loader2 size={12} className={styles.spinInline} />加载中...</span>
                  ) : (
                    <>
                      {labels.map(label =>
                        pendingDelete === label.id ? (
                          <span key={label.id} className={styles.tagConfirm}>
                            <span className={styles.tagConfirmText}>删除「{label.name}」？</span>
                            <button className={`${styles.tagConfirmBtn} ${styles.tagConfirmYes}`} onClick={() => confirmDelete(label.id)}>是</button>
                            <button className={`${styles.tagConfirmBtn} ${styles.tagConfirmNo}`} onClick={() => setPendingDelete(null)}>否</button>
                          </span>
                        ) : (
                          <span key={label.id} className={styles.tag}>
                            {label.name}
                            <button className={styles.tagRemoveBtn} onClick={() => setPendingDelete(label.id)} title="删除标签">
                              <Trash2 size={11} />
                            </button>
                          </span>
                        )
                      )}
                      {addingTag ? (
                        <input ref={tagInputRef} className={styles.tagInput} placeholder="输入标签名…"
                          value={newTag} onChange={e => setNewTag(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') commitNewTag(); if (e.key === 'Escape') { setAddingTag(false); setNewTag(''); } }}
                          onBlur={commitNewTag} />
                      ) : (
                        <button className={styles.addTagBtn} onClick={() => setAddingTag(true)} title="添加标签">
                          <Plus size={14} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className={styles.sectionDivider} />

              <div className={styles.section}>
                <div className={styles.sectionTitle}>策略优化</div>
                {loadingConfigs ? (
                  <div className={styles.loadingHint}><Loader2 size={14} className={styles.spinInline} />加载配置...</div>
                ) : (
                  <>
                    <div className={styles.formGroup}>
                      <div className={styles.formLabel}>
                        <span>分片大小<SavingIcon configKey="CHUNK_SIZE" /></span>
                        <span className={styles.formLabelValue}>{chunkSize} 字符</span>
                      </div>
                      <div className={styles.sliderWrap}>
                        <span className={styles.sliderHint}>0</span>
                        <input type="range" min={0} max={500} step={10} value={chunkSize}
                          onChange={e => setChunkSize(Number(e.target.value))}
                          onPointerUp={e => updateConfig('CHUNK_SIZE', Number((e.target as HTMLInputElement).value))}
                          className={styles.slider}
                          style={{ '--pct': `${pct}%` } as React.CSSProperties} />
                        <span className={styles.sliderHint}>500</span>
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <div className={styles.formLabel}>
                        <span>召回数量<SavingIcon configKey="TOP_K" /></span>
                      </div>
                      <div className={styles.topKRow}>
                        <input type="number" min={1} max={50}
                          value={Number(getVal('TOP_K', 5))}
                          onChange={e => {
                            const v = Math.max(1, Math.min(50, Number(e.target.value)));
                            setConfigs(prev => prev.map(c => c.config_key === 'TOP_K' ? { ...c, config_value: v } : c));
                          }}
                          onBlur={e => updateConfig('TOP_K', Math.max(1, Math.min(50, Number(e.target.value))))}
                          className={styles.numberInput} />
                        <label className={styles.checkItem}
                          onClick={() => updateConfig('AUTO_OPTIMIZE', !getVal('AUTO_OPTIMIZE', false))}>
                          <span className={`${styles.checkBox} ${getVal('AUTO_OPTIMIZE', false) ? styles.checkBoxActive : ''}`}>
                            {getVal<boolean>('AUTO_OPTIMIZE', false) && (
                              <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                                <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </span>
                          <span className={styles.checkLabel}>自动迭代优化<SavingIcon configKey="AUTO_OPTIMIZE" /></span>
                        </label>
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <div className={styles.formLabel}>
                        <span>Embedding 模型<SavingIcon configKey="EMBEDDING_MODEL_ID" /></span>
                      </div>
                      <Select style={{ width: '100%' }}
                        value={String(getVal('EMBEDDING_MODEL_ID', ''))}
                        onChange={value => updateConfig('EMBEDDING_MODEL_ID', value)}
                        options={(configs.find(c => c.config_key === 'EMBEDDING_MODEL_ID')?.options ?? []).map(o => ({ value: o, label: o }))} />
                    </div>

                    <div className={styles.formGroup}>
                      <div className={styles.formLabel}>
                        <span>召回逻辑<SavingIcon configKey="RETRIEVAL_MODE" /></span>
                      </div>
                      <div className={styles.radioGroup}>
                        {(['similarity', 'keyword', 'hybrid'] as const).map(val => {
                          const labelMap = { similarity: '相似度召回', keyword: '关键词召回', hybrid: '智能混合召回' };
                          const active = getVal('RETRIEVAL_MODE', 'similarity') === val;
                          return (
                            <label key={val} className={`${styles.radioItem} ${active ? styles.radioActive : ''}`}
                              onClick={e => { e.preventDefault(); if (!active) updateConfig('RETRIEVAL_MODE', val); }}>
                              <input type="radio" name="recall" value={val} readOnly checked={active} style={{ display: 'none' }} />
                              <span className={styles.radioDot}><span className={styles.radioDotInner} /></span>
                              <span className={styles.radioLabel}>{labelMap[val]}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {/* ══════════════ 查询拓展 ══════════════ */}
          {activeTab === 'expansion' && (
            <div className={styles.section}>
              <TableToolbar
                search={synonymSearch} onSearch={handleSynonymSearch} onSearchSubmit={handleSynonymSearchSubmit}
                onAdd={() => { setAddingRow(true); setNewTerm(''); setNewColloquial(''); setEditingId(null); }}
                addDisabled={addingRow} fileRef={expansionFileRef} onImport={handleExpansionImport}
                templateHref={`${import.meta.env.BASE_URL}同义词模板.xlsx`}
              />
              <div className={styles.tableWrap}>
                <table className={styles.expansionTable}>
                  <thead>
                    <tr>
                      <th>专业术语</th>
                      <th>口语</th>
                      <th>创建时间</th>
                      <th style={{ width: 88 }}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {addingRow && (
                      <tr className={styles.editRow}>
                        <td>
                          <input className={styles.inlineInput} value={newTerm} autoFocus
                            placeholder="专业术语" onChange={e => setNewTerm(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') commitNewSynonym(); if (e.key === 'Escape') setAddingRow(false); }} />
                        </td>
                        <td>
                          <input className={styles.inlineInput} value={newColloquial}
                            placeholder="口语" onChange={e => setNewColloquial(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') commitNewSynonym(); if (e.key === 'Escape') setAddingRow(false); }} />
                        </td>
                        <td className={styles.dateCell}>—</td>
                        <td>
                          <div className={styles.tableActions}>
                            <button className={styles.inlineSaveBtn} onClick={commitNewSynonym} disabled={savingNew} title="保存">
                              {savingNew ? <Loader2 size={12} className={styles.spinInline} /> : <Check size={12} />}
                            </button>
                            <button className={styles.inlineCancelBtn} onClick={() => setAddingRow(false)} title="取消">
                              <X size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                    {loadingSynonyms ? (
                      <tr><td colSpan={4} className={styles.tableEmpty}><Loader2 size={14} className={styles.spinInline} /> 加载中...</td></tr>
                    ) : synonyms.length === 0 && !addingRow ? (
                      <tr><td colSpan={4} className={styles.tableEmpty}>暂无数据，点击新增或导入 Excel 文件</td></tr>
                    ) : synonyms.map(s => (
                      <tr key={s.id} className={editingId === s.id ? styles.editRow : undefined}>
                        {editingId === s.id ? (
                          <>
                            <td><input className={styles.inlineInput} value={editTerm} autoFocus
                              onChange={e => setEditTerm(e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') commitEditSynonym(s.id); if (e.key === 'Escape') setEditingId(null); }} /></td>
                            <td><input className={styles.inlineInput} value={editColloquial}
                              onChange={e => setEditColloquial(e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') commitEditSynonym(s.id); if (e.key === 'Escape') setEditingId(null); }} /></td>
                            <td className={styles.dateCell}>{formatDate(s.created_at)}</td>
                            <td>
                              <div className={styles.tableActions}>
                                <button className={styles.inlineSaveBtn} onClick={() => commitEditSynonym(s.id)} disabled={savingEdit} title="保存">
                                  {savingEdit ? <Loader2 size={12} className={styles.spinInline} /> : <Check size={12} />}
                                </button>
                                <button className={styles.inlineCancelBtn} onClick={() => setEditingId(null)} title="取消">
                                  <X size={12} />
                                </button>
                              </div>
                            </td>
                          </>
                        ) : pendingDeleteSynonymId === s.id ? (
                          <>
                            <td>{s.term}</td><td>{s.colloquial}</td>
                            <td className={styles.dateCell}>{formatDate(s.created_at)}</td>
                            <td>
                              <div className={styles.tableActions}>
                                <span className={styles.deleteConfirmText}>删除？</span>
                                <button className={styles.confirmYesBtn} onClick={() => confirmDeleteSynonym(s.id)} disabled={deletingSynonymId === s.id}>
                                  {deletingSynonymId === s.id ? <Loader2 size={10} className={styles.spinInline} /> : '是'}
                                </button>
                                <button className={styles.confirmNoBtn} onClick={() => setPendingDeleteSynonymId(null)}>否</button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td>{s.term}</td><td>{s.colloquial}</td>
                            <td className={styles.dateCell}>{formatDate(s.created_at)}</td>
                            <td>
                              <div className={styles.tableActions}>
                                <button className={styles.actionBtn} title="编辑"
                                  onClick={() => { setEditingId(s.id); setEditTerm(s.term); setEditColloquial(s.colloquial); setAddingRow(false); }}>
                                  <Pencil size={13} />
                                </button>
                                <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} title="删除"
                                  onClick={() => setPendingDeleteSynonymId(s.id)}>
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={synonymMeta} page={synonymPage} onPageChange={handleSynonymPageChange} />
            </div>
          )}

          {/* ══════════════ 敏感词管理 ══════════════ */}
          {activeTab === 'sensitive' && (
            <div className={styles.section}>
              {/* 敏感词列表 */}
              <div className={styles.sectionTitle}>敏感词列表</div>
              <TableToolbar
                search={sensitiveSearch} onSearch={handleSensitiveSearch} onSearchSubmit={handleSensitiveSearchSubmit}
                onAdd={() => { setAddingWordRow(true); setNewWord(''); setEditingWordId(null); }}
                addDisabled={addingWordRow} fileRef={sensitiveFileRef} onImport={handleSensitiveImport}
                importLabel="导入敏感词"
                templateHref={`${import.meta.env.BASE_URL}敏感词模板.xlsx`}
              />
              <div className={styles.tableWrap}>
                <table className={styles.expansionTable}>
                  <thead>
                    <tr>
                      <th>敏感词</th>
                      <th>创建时间</th>
                      <th style={{ width: 88 }}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {addingWordRow && (
                      <tr className={styles.editRow}>
                        <td>
                          <input className={styles.inlineInput} value={newWord} autoFocus
                            placeholder="输入敏感词" onChange={e => setNewWord(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') commitNewWord(); if (e.key === 'Escape') setAddingWordRow(false); }} />
                        </td>
                        <td className={styles.dateCell}>—</td>
                        <td>
                          <div className={styles.tableActions}>
                            <button className={styles.inlineSaveBtn} onClick={commitNewWord} disabled={savingNewWord} title="保存">
                              {savingNewWord ? <Loader2 size={12} className={styles.spinInline} /> : <Check size={12} />}
                            </button>
                            <button className={styles.inlineCancelBtn} onClick={() => setAddingWordRow(false)} title="取消">
                              <X size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                    {loadingSensitive ? (
                      <tr><td colSpan={3} className={styles.tableEmpty}><Loader2 size={14} className={styles.spinInline} /> 加载中...</td></tr>
                    ) : sensitiveWords.length === 0 && !addingWordRow ? (
                      <tr><td colSpan={3} className={styles.tableEmpty}>暂无敏感词，点击新增或导入 Excel 文件</td></tr>
                    ) : sensitiveWords.map(w => (
                      <tr key={w.id} className={editingWordId === w.id ? styles.editRow : undefined}>
                        {editingWordId === w.id ? (
                          <>
                            <td><input className={styles.inlineInput} value={editWord} autoFocus
                              onChange={e => setEditWord(e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') commitEditWord(w.id); if (e.key === 'Escape') setEditingWordId(null); }} /></td>
                            <td className={styles.dateCell}>{formatDate(w.created_at)}</td>
                            <td>
                              <div className={styles.tableActions}>
                                <button className={styles.inlineSaveBtn} onClick={() => commitEditWord(w.id)} disabled={savingEditWord} title="保存">
                                  {savingEditWord ? <Loader2 size={12} className={styles.spinInline} /> : <Check size={12} />}
                                </button>
                                <button className={styles.inlineCancelBtn} onClick={() => setEditingWordId(null)} title="取消">
                                  <X size={12} />
                                </button>
                              </div>
                            </td>
                          </>
                        ) : pendingDeleteWordId === w.id ? (
                          <>
                            <td>{w.word}</td>
                            <td className={styles.dateCell}>{formatDate(w.created_at)}</td>
                            <td>
                              <div className={styles.tableActions}>
                                <span className={styles.deleteConfirmText}>删除？</span>
                                <button className={styles.confirmYesBtn} onClick={() => confirmDeleteWord(w.id)} disabled={deletingWordId === w.id}>
                                  {deletingWordId === w.id ? <Loader2 size={10} className={styles.spinInline} /> : '是'}
                                </button>
                                <button className={styles.confirmNoBtn} onClick={() => setPendingDeleteWordId(null)}>否</button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td><span className={styles.sensitiveWordTag}>{w.word}</span></td>
                            <td className={styles.dateCell}>{formatDate(w.created_at)}</td>
                            <td>
                              <div className={styles.tableActions}>
                                <button className={styles.actionBtn} title="编辑"
                                  onClick={() => { setEditingWordId(w.id); setEditWord(w.word); setAddingWordRow(false); }}>
                                  <Pencil size={13} />
                                </button>
                                <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} title="删除"
                                  onClick={() => setPendingDeleteWordId(w.id)}>
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={sensitiveMeta} page={sensitivePage} onPageChange={handleSensitivePageChange} />

              {/* 提示语配置 */}
              <div className={styles.sectionDivider} style={{ margin: '20px -28px' }} />
              <div className={styles.sectionTitle} style={{ marginTop: 20 }}>提示语配置</div>
              {loadingConfigs ? (
                <div className={styles.loadingHint}><Loader2 size={13} className={styles.spinInline} />加载中...</div>
              ) : (
                <div className={styles.formGroup}>
                  <div className={styles.formLabel}>
                    <span>命中提示语<SavingIcon configKey="SENSITIVE_WORD_TIP" /></span>
                    <span className={styles.formLabelHint}>命中敏感词时向用户展示的提示信息</span>
                  </div>
                  <input
                    className={styles.tipInput}
                    value={String(getVal('SENSITIVE_WORD_TIP', ''))}
                    placeholder="留空则使用系统默认提示"
                    onFocus={() => { tipOriginalRef.current = String(getVal('SENSITIVE_WORD_TIP', '')); }}
                    onChange={e => {
                      const v = e.target.value;
                      setConfigs(prev => prev.map(c => c.config_key === 'SENSITIVE_WORD_TIP' ? { ...c, config_value: v } : c));
                    }}
                    onBlur={e => {
                      if (e.target.value !== tipOriginalRef.current) {
                        updateConfig('SENSITIVE_WORD_TIP', e.target.value);
                      }
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* ══════════════ 检索历史 ══════════════ */}
          {activeTab === 'history' && (
            <div className={styles.section}>
              <div className={styles.expansionToolbar}>
                <input
                  className={styles.toolbarSearch}
                  placeholder="输入关键词，按 Enter 搜索"
                  value={historySearch}
                  onChange={e => setHistorySearch(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleHistorySearchSubmit(); }}
                  onBlur={handleHistorySearchSubmit}
                />
              </div>
              <div className={styles.tableWrap}>
                <table className={styles.expansionTable}>
                  <thead>
                    <tr>
                      <th>检索度量 Query</th>
                      <th style={{ width: 140, textAlign: 'right' }}>语义搜索最大相关性</th>
                      <th style={{ width: 140, textAlign: 'right' }}>关键词最大相关性</th>
                      <th style={{ width: 140 }}>时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingHistory ? (
                      <tr><td colSpan={4} className={styles.tableEmpty}><Loader2 size={14} className={styles.spinInline} /> 加载中...</td></tr>
                    ) : historyCaches.length === 0 ? (
                      <tr><td colSpan={4} className={styles.tableEmpty}>暂无检索历史记录</td></tr>
                    ) : historyCaches.map(item => (
                      <tr key={item.id}>
                        <td>
                          <span className={styles.historyQueryText} title={item.query_text}>
                            {item.query_text}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span className={styles.historyScoreTag} data-level={item.similarity_score >= 0.85 ? 'high' : item.similarity_score >= 0.7 ? 'mid' : 'low'}>
                            {item.similarity_score > 0 ? (item.similarity_score * 100).toFixed(2) + '%' : '—'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span className={styles.historyScoreTag} data-level={item.keyword_score >= 0.85 ? 'high' : item.keyword_score >= 0.7 ? 'mid' : 'low'}>
                            {item.keyword_score > 0 ? (item.keyword_score * 100).toFixed(2) + '%' : '—'}
                          </span>
                        </td>
                        <td className={styles.dateCell}>{formatDate(item.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={historyMeta} page={historyPage} onPageChange={handleHistoryPageChange} />
            </div>
          )}

        </div>

        <div className={styles.modalFooter}>
          <button className={styles.cancelBtn} onClick={handleClose}>关闭</button>
        </div>

      </div>
    </div>
  );
};

export default SettingsModal;
