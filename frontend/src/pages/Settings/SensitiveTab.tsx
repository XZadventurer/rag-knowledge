import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Loader2, Upload, Download, Pencil, Check, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useToast } from '../../components/Toast';
import type { SensitiveWord, SensitiveWordListResponse, SensitiveWordResponse, SensitiveWordDeleteResponse, ConfigsResponse, ConfigUpdateResponse, ConfigItem } from '../Knowledge/types';
import { hermesApi } from '../../services/api';

const PAGE_SIZE = 10;

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const SensitiveTab: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  // Sensitive Words
  const [sensitiveWords, setSensitiveWords] = useState<SensitiveWord[]>([]);
  const [sensitiveMeta, setSensitiveMeta] = useState<SensitiveWordListResponse['meta'] | null>(null);
  const [sensitivePage, setSensitivePage] = useState(1);
  const [sensitiveSearch, setSensitiveSearch] = useState('');
  const [loadingSensitive, setLoadingSensitive] = useState(false);
  const [addingWordRow, setAddingWordRow] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [savingNewWord, setSavingNewWord] = useState(false);
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editWord, setEditWord] = useState('');
  const [savingEditWord, setSavingEditWord] = useState(false);
  const [pendingDeleteWordId, setPendingDeleteWordId] = useState<string | null>(null);
  const [deletingWordId, setDeletingWordId] = useState<string | null>(null);
  const sensitiveFileRef = useRef<HTMLInputElement | null>(null);

  // Configs for tip
  const [configs, setConfigs] = useState<ConfigItem[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const tipOriginalRef = useRef<string>('');

  useEffect(() => { fetchSensitiveWords(sensitivePage, sensitiveSearch); fetchConfigs(); }, []);

  const fetchSensitiveWords = async (page: number, search: string) => {
    setLoadingSensitive(true);
    try {
      const res: SensitiveWordListResponse = await hermesApi.getSensitiveWords({ page, page_size: PAGE_SIZE, search: search || undefined });
      if (res.success) { setSensitiveWords(res.data); setSensitiveMeta(res.meta); }
    } catch { toastError('获取敏感词列表失败'); }
    finally { setLoadingSensitive(false); }
  };

  const handleSensitiveSearchSubmit = () => { setSensitivePage(1); fetchSensitiveWords(1, sensitiveSearch); };
  const handleSensitivePageChange = (p: number) => { setSensitivePage(p); fetchSensitiveWords(p, sensitiveSearch); };

  const commitNewWord = async () => {
    const word = newWord.trim();
    if (!word) { toastError('敏感词不能为空'); return; }
    setSavingNewWord(true);
    try {
      const res: SensitiveWordResponse = await hermesApi.createSensitiveWord({ word });
      if (res.success) {
        toastSuccess(res.message || '敏感词创建成功');
        setAddingWordRow(false); setNewWord('');
        fetchSensitiveWords(sensitivePage, sensitiveSearch);
      } else { toastError('创建失败'); }
    } catch { toastError('创建失败，请重试'); }
    finally { setSavingNewWord(false); }
  };

  const commitEditWord = async (id: string) => {
    const word = editWord.trim();
    if (!word) { toastError('敏感词不能为空'); return; }
    setSavingEditWord(true);
    try {
      const res: SensitiveWordResponse = await hermesApi.updateSensitiveWord(id, { word });
      if (res.success) {
        toastSuccess(res.message || '敏感词修改成功');
        setSensitiveWords(prev => prev.map(w => w.id === id ? res.data : w));
        setEditingWordId(null);
      } else { toastError('修改失败'); }
    } catch { toastError('修改失败，请重试'); }
    finally { setSavingEditWord(false); }
  };

  const confirmDeleteWord = async (id: string) => {
    setDeletingWordId(id);
    try {
      const res: SensitiveWordDeleteResponse = await hermesApi.deleteSensitiveWord(id);
      if (res.success) {
        toastSuccess(res.message || '删除成功');
        setSensitiveWords(prev => prev.filter(w => w.id !== id));
        setSensitiveMeta(m => m ? { ...m, total: m.total - 1 } : m);
      } else { toastError('删除失败'); }
    } catch { toastError('删除失败，请重试'); }
    finally { setDeletingWordId(null); setPendingDeleteWordId(null); }
  };

  const handleSensitiveImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try {
      const res = await hermesApi.uploadSensitiveWords(file);
      if (res.success) { toastSuccess(res.message || '导入成功'); setSensitivePage(1); fetchSensitiveWords(1, sensitiveSearch); }
      else { toastError(res.message || '导入失败'); }
    } catch { toastError('导入失败，请重试'); }
  };

  // Configs
  const fetchConfigs = async () => {
    setLoadingConfigs(true);
    try {
      const res: ConfigsResponse = await hermesApi.getConfigs();
      if (res.success) setConfigs(res.data.configs);
    } catch { /* silent */ }
    finally { setLoadingConfigs(false); }
  };

  const updateConfig = async (key: string, value: string | number | boolean) => {
    setSavingKey(key);
    try {
      const res: ConfigUpdateResponse = await hermesApi.updateConfig(key, value);
      if (res.success) {
        toastSuccess(res.message || '配置已更新');
        setConfigs(prev => prev.map(c => c.config_key === key ? { ...c, config_value: value, is_overridden: true } : c));
      } else { toastError('配置更新失败'); }
    } catch { toastError('配置更新失败，请重试'); }
    finally { setSavingKey(null); }
  };

  const getVal = (key: string, fallback: string): string => {
    const c = configs.find(c => c.config_key === key);
    return c !== undefined ? String(c.config_value) : fallback;
  };

  const SavingIcon = ({ configKey }: { configKey: string }) =>
    savingKey === configKey ? <Loader2 size={12} className="animate-spin-slow inline-block ml-1" /> : null;

  const tableCell = 'px-4 py-3 text-sm text-slate-600 border-b border-slate-50';
  const tableHead = 'px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 bg-slate-50/60';

  return (
    <div className="p-6 space-y-8">
      {/* Sensitive Words List */}
      <section>
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">敏感词列表</h3>

        {/* Toolbar */}
        <div className="flex items-center gap-3 mb-4">
          <input
            className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
            placeholder="输入关键词，按 Enter 搜索"
            value={sensitiveSearch}
            onChange={e => setSensitiveSearch(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleSensitiveSearchSubmit(); }}
            onBlur={handleSensitiveSearchSubmit}
          />
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => { setAddingWordRow(true); setNewWord(''); setEditingWordId(null); }}
              disabled={addingWordRow}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary-600 text-white rounded-lg text-xs font-medium hover:bg-primary-700 transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Plus size={13} /> 新增
            </button>
            <button
              onClick={() => sensitiveFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-slate-600 border border-slate-200 rounded-lg text-xs font-medium hover:border-primary-300 hover:text-primary-600 transition-colors cursor-pointer"
            >
              <Upload size={13} /> 导入敏感词
            </button>
            <input ref={sensitiveFileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleSensitiveImport} />
            <a
              href={`${import.meta.env.BASE_URL}敏感词模板.xlsx`}
              download
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-primary-500 transition-colors"
            >
              <Download size={12} /> 下载模板
            </a>
          </div>
        </div>

        {/* Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={tableHead}>敏感词</th>
                  <th className={tableHead}>创建时间</th>
                  <th className={`${tableHead} w-[100px]`}>操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {addingWordRow && (
                  <tr className="bg-primary-50/30">
                    <td className={tableCell}>
                      <input
                        className="w-full px-2.5 py-1.5 bg-white border border-primary-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-primary-500/10"
                        placeholder="输入敏感词" value={newWord} autoFocus
                        onChange={e => setNewWord(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') commitNewWord(); if (e.key === 'Escape') setAddingWordRow(false); }}
                      />
                    </td>
                    <td className={`${tableCell} text-slate-400 text-xs`}>—</td>
                    <td className={tableCell}>
                      <div className="flex items-center gap-1">
                        <button onClick={commitNewWord} disabled={savingNewWord} className="w-7 h-7 flex items-center justify-center rounded-md bg-primary-50 text-primary-600 hover:bg-primary-100 border border-primary-200 cursor-pointer disabled:opacity-40">
                          {savingNewWord ? <Loader2 size={12} className="animate-spin-slow" /> : <Check size={12} />}
                        </button>
                        <button onClick={() => setAddingWordRow(false)} className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-50 text-slate-400 hover:bg-slate-100 border border-slate-200 cursor-pointer">
                          <X size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
                {loadingSensitive ? (
                  <tr><td colSpan={3} className="px-4 py-8 text-center text-xs text-slate-400">
                    <Loader2 size={14} className="animate-spin-slow inline-block mr-1" /> 加载中...
                  </td></tr>
                ) : sensitiveWords.length === 0 && !addingWordRow ? (
                  <tr><td colSpan={3} className="px-4 py-8 text-center text-xs text-slate-400">暂无敏感词，点击新增或导入 Excel 文件</td></tr>
                ) : sensitiveWords.map(w => (
                  <tr key={w.id} className={editingWordId === w.id ? 'bg-primary-50/30' : 'hover:bg-slate-50/60 transition-colors'}>
                    {editingWordId === w.id ? (
                      <>
                        <td className={tableCell}>
                          <input className="w-full px-2.5 py-1.5 bg-white border border-primary-300 rounded-md text-sm outline-none" value={editWord} autoFocus
                            onChange={e => setEditWord(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') commitEditWord(w.id); if (e.key === 'Escape') setEditingWordId(null); }} />
                        </td>
                        <td className={`${tableCell} text-slate-400 text-xs font-mono`}>{formatDate(w.created_at)}</td>
                        <td className={tableCell}>
                          <div className="flex items-center gap-1">
                            <button onClick={() => commitEditWord(w.id)} disabled={savingEditWord} className="w-7 h-7 flex items-center justify-center rounded-md bg-primary-50 text-primary-600 hover:bg-primary-100 border border-primary-200 cursor-pointer disabled:opacity-40">
                              {savingEditWord ? <Loader2 size={12} className="animate-spin-slow" /> : <Check size={12} />}
                            </button>
                            <button onClick={() => setEditingWordId(null)} className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-50 text-slate-400 hover:bg-slate-100 border border-slate-200 cursor-pointer">
                              <X size={12} />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : pendingDeleteWordId === w.id ? (
                      <>
                        <td className={tableCell}>
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-danger-50 text-danger-600 text-xs font-medium border border-danger-100">{w.word}</span>
                        </td>
                        <td className={`${tableCell} text-slate-400 text-xs font-mono`}>{formatDate(w.created_at)}</td>
                        <td className={tableCell}>
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-danger-500">删除？</span>
                            <button onClick={() => confirmDeleteWord(w.id)} disabled={deletingWordId === w.id} className="px-1.5 py-0.5 rounded bg-danger-50 text-danger-600 hover:bg-danger-100 text-[11px] cursor-pointer disabled:opacity-40">
                              {deletingWordId === w.id ? <Loader2 size={10} className="animate-spin-slow inline" /> : '是'}
                            </button>
                            <button onClick={() => setPendingDeleteWordId(null)} className="px-1.5 py-0.5 rounded bg-slate-50 text-slate-500 hover:bg-slate-100 text-[11px] cursor-pointer">否</button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className={tableCell}>
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-danger-50 text-danger-600 text-xs font-medium border border-danger-100">{w.word}</span>
                        </td>
                        <td className={`${tableCell} text-slate-400 text-xs font-mono`}>{formatDate(w.created_at)}</td>
                        <td className={tableCell}>
                          <div className="flex items-center gap-1">
                            <button onClick={() => { setEditingWordId(w.id); setEditWord(w.word); setAddingWordRow(false); }} className="w-7 h-7 flex items-center justify-center rounded-md bg-white text-slate-400 hover:text-slate-600 hover:bg-slate-50 border border-slate-200 cursor-pointer" title="编辑">
                              <Pencil size={13} />
                            </button>
                            <button onClick={() => setPendingDeleteWordId(w.id)} className="w-7 h-7 flex items-center justify-center rounded-md bg-white text-slate-400 hover:text-danger-500 hover:bg-danger-50 border border-slate-200 cursor-pointer" title="删除">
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
        </div>

        {/* Pagination */}
        {sensitiveMeta && sensitiveMeta.total_pages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-4">
            <button className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-primary-300 hover:text-primary-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer" disabled={sensitivePage <= 1} onClick={() => handleSensitivePageChange(sensitivePage - 1)}>
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs text-slate-500 font-mono">第 {sensitivePage} / {sensitiveMeta.total_pages} 页 · 共 {sensitiveMeta.total} 条</span>
            <button className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-primary-300 hover:text-primary-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer" disabled={sensitivePage >= sensitiveMeta.total_pages} onClick={() => handleSensitivePageChange(sensitivePage + 1)}>
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </section>

      {/* Tip Config */}
      <div className="h-px bg-slate-100" />
      <section>
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">提示语配置</h3>
        {loadingConfigs ? (
          <div className="text-xs text-slate-400 flex items-center gap-1.5 py-2">
            <Loader2 size={13} className="animate-spin-slow" />加载中...
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-700">
                命中提示语<SavingIcon configKey="SENSITIVE_WORD_TIP" />
              </label>
              <span className="text-[11px] text-slate-400">命中敏感词时向用户展示的提示信息</span>
            </div>
            <input
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
              value={getVal('SENSITIVE_WORD_TIP', '')}
              placeholder="留空则使用系统默认提示"
              onFocus={() => { tipOriginalRef.current = getVal('SENSITIVE_WORD_TIP', ''); }}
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
      </section>
    </div>
  );
};

export default SensitiveTab;
