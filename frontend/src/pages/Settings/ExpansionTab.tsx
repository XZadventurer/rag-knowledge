import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Loader2, Upload, Download, Pencil, Check, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useToast } from '../../components/Toast';
import type { SynonymPair, SynonymListResponse, SynonymResponse, SynonymDeleteResponse } from '../Knowledge/types';
import { hermesApi } from '../../services/api';

const PAGE_SIZE = 10;

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const ExpansionTab: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();
  const [synonyms, setSynonyms] = useState<SynonymPair[]>([]);
  const [synonymMeta, setSynonymMeta] = useState<SynonymListResponse['meta'] | null>(null);
  const [synonymPage, setSynonymPage] = useState(1);
  const [synonymSearch, setSynonymSearch] = useState('');
  const [loadingSynonyms, setLoadingSynonyms] = useState(false);
  const [addingRow, setAddingRow] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [newColloquial, setNewColloquial] = useState('');
  const [savingNew, setSavingNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTerm, setEditTerm] = useState('');
  const [editColloquial, setEditColloquial] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingDeleteSynonymId, setPendingDeleteSynonymId] = useState<string | null>(null);
  const [deletingSynonymId, setDeletingSynonymId] = useState<string | null>(null);
  const expansionFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => { fetchSynonyms(synonymPage, synonymSearch); }, []);

  const fetchSynonyms = async (page: number, search: string) => {
    setLoadingSynonyms(true);
    try {
      const res: SynonymListResponse = await hermesApi.getSynonyms({ page, page_size: PAGE_SIZE, search: search || undefined });
      if (res.success) { setSynonyms(res.data); setSynonymMeta(res.meta); }
    } catch { toastError('获取同义词列表失败'); }
    finally { setLoadingSynonyms(false); }
  };

  const handleSynonymSearchSubmit = () => { setSynonymPage(1); fetchSynonyms(1, synonymSearch); };
  const handleSynonymPageChange = (p: number) => { setSynonymPage(p); fetchSynonyms(p, synonymSearch); };

  const commitNewSynonym = async () => {
    const term = newTerm.trim(); const colloquial = newColloquial.trim();
    if (!term || !colloquial) { toastError('专业术语和口语不能为空'); return; }
    setSavingNew(true);
    try {
      const res: SynonymResponse = await hermesApi.createSynonym({ term, colloquial });
      if (res.success) {
        toastSuccess(res.message || '同义词对创建成功');
        setAddingRow(false); setNewTerm(''); setNewColloquial('');
        fetchSynonyms(synonymPage, synonymSearch);
      } else { toastError('创建失败'); }
    } catch { toastError('创建失败，请重试'); }
    finally { setSavingNew(false); }
  };

  const commitEditSynonym = async (id: string) => {
    const term = editTerm.trim(); const colloquial = editColloquial.trim();
    if (!term || !colloquial) { toastError('专业术语和口语不能为空'); return; }
    setSavingEdit(true);
    try {
      const res: SynonymResponse = await hermesApi.updateSynonym(id, { term, colloquial });
      if (res.success) {
        toastSuccess(res.message || '同义词对修改成功');
        setSynonyms(prev => prev.map(s => s.id === id ? res.data : s));
        setEditingId(null);
      } else { toastError('修改失败'); }
    } catch { toastError('修改失败，请重试'); }
    finally { setSavingEdit(false); }
  };

  const confirmDeleteSynonym = async (id: string) => {
    setDeletingSynonymId(id);
    try {
      const res: SynonymDeleteResponse = await hermesApi.deleteSynonym(id);
      if (res.success) {
        toastSuccess(res.message || '删除成功');
        setSynonyms(prev => prev.filter(s => s.id !== id));
        setSynonymMeta(m => m ? { ...m, total: m.total - 1 } : m);
      } else { toastError('删除失败'); }
    } catch { toastError('删除失败，请重试'); }
    finally { setDeletingSynonymId(null); setPendingDeleteSynonymId(null); }
  };

  const handleExpansionImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try {
      const res = await hermesApi.uploadSynonyms(file);
      if (res.success) { toastSuccess(res.message || '导入成功'); setSynonymPage(1); fetchSynonyms(1, synonymSearch); }
      else { toastError(res.message || '导入失败'); }
    } catch { toastError('导入失败，请重试'); }
  };

  const tableCell = 'px-4 py-3 text-sm text-slate-600 border-b border-slate-50';
  const tableHead = 'px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 bg-slate-50/60';

  return (
    <div className="p-6">
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4">
        <input
          className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
          placeholder="输入关键词，按 Enter 搜索"
          value={synonymSearch}
          onChange={e => setSynonymSearch(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSynonymSearchSubmit(); }}
          onBlur={handleSynonymSearchSubmit}
        />
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => { setAddingRow(true); setNewTerm(''); setNewColloquial(''); setEditingId(null); }}
            disabled={addingRow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary-600 text-white rounded-lg text-xs font-medium hover:bg-primary-700 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Plus size={13} /> 新增
          </button>
          <button
            onClick={() => expansionFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-slate-600 border border-slate-200 rounded-lg text-xs font-medium hover:border-primary-300 hover:text-primary-600 transition-colors cursor-pointer"
          >
            <Upload size={13} /> 导入
          </button>
          <input ref={expansionFileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExpansionImport} />
          <a
            href={`${import.meta.env.BASE_URL}同义词模板.xlsx`}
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
                <th className={tableHead}>专业术语</th>
                <th className={tableHead}>口语</th>
                <th className={tableHead}>创建时间</th>
                <th className={`${tableHead} w-[100px]`}>操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {addingRow && (
                <tr className="bg-primary-50/30">
                  <td className={tableCell}>
                    <input
                      className="w-full px-2.5 py-1.5 bg-white border border-primary-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-primary-500/10"
                      placeholder="专业术语" value={newTerm} autoFocus
                      onChange={e => setNewTerm(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') commitNewSynonym(); if (e.key === 'Escape') setAddingRow(false); }}
                    />
                  </td>
                  <td className={tableCell}>
                    <input
                      className="w-full px-2.5 py-1.5 bg-white border border-primary-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-primary-500/10"
                      placeholder="口语" value={newColloquial}
                      onChange={e => setNewColloquial(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') commitNewSynonym(); if (e.key === 'Escape') setAddingRow(false); }}
                    />
                  </td>
                  <td className={`${tableCell} text-slate-400 text-xs`}>—</td>
                  <td className={tableCell}>
                    <div className="flex items-center gap-1">
                      <button onClick={commitNewSynonym} disabled={savingNew} className="w-7 h-7 flex items-center justify-center rounded-md bg-primary-50 text-primary-600 hover:bg-primary-100 border border-primary-200 cursor-pointer disabled:opacity-40">
                        {savingNew ? <Loader2 size={12} className="animate-spin-slow" /> : <Check size={12} />}
                      </button>
                      <button onClick={() => setAddingRow(false)} className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-50 text-slate-400 hover:bg-slate-100 border border-slate-200 cursor-pointer">
                        <X size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              )}
              {loadingSynonyms ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-400">
                  <Loader2 size={14} className="animate-spin-slow inline-block mr-1" /> 加载中...
                </td></tr>
              ) : synonyms.length === 0 && !addingRow ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-400">暂无数据，点击新增或导入 Excel 文件</td></tr>
              ) : synonyms.map(s => (
                <tr key={s.id} className={editingId === s.id ? 'bg-primary-50/30' : 'hover:bg-slate-50/60 transition-colors'}>
                  {editingId === s.id ? (
                    <>
                      <td className={tableCell}>
                        <input className="w-full px-2.5 py-1.5 bg-white border border-primary-300 rounded-md text-sm outline-none" value={editTerm} autoFocus
                          onChange={e => setEditTerm(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') commitEditSynonym(s.id); if (e.key === 'Escape') setEditingId(null); }} />
                      </td>
                      <td className={tableCell}>
                        <input className="w-full px-2.5 py-1.5 bg-white border border-primary-300 rounded-md text-sm outline-none" value={editColloquial}
                          onChange={e => setEditColloquial(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') commitEditSynonym(s.id); if (e.key === 'Escape') setEditingId(null); }} />
                      </td>
                      <td className={`${tableCell} text-slate-400 text-xs font-mono`}>{formatDate(s.created_at)}</td>
                      <td className={tableCell}>
                        <div className="flex items-center gap-1">
                          <button onClick={() => commitEditSynonym(s.id)} disabled={savingEdit} className="w-7 h-7 flex items-center justify-center rounded-md bg-primary-50 text-primary-600 hover:bg-primary-100 border border-primary-200 cursor-pointer disabled:opacity-40">
                            {savingEdit ? <Loader2 size={12} className="animate-spin-slow" /> : <Check size={12} />}
                          </button>
                          <button onClick={() => setEditingId(null)} className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-50 text-slate-400 hover:bg-slate-100 border border-slate-200 cursor-pointer">
                            <X size={12} />
                          </button>
                        </div>
                      </td>
                    </>
                  ) : pendingDeleteSynonymId === s.id ? (
                    <>
                      <td className={tableCell}>{s.term}</td>
                      <td className={tableCell}>{s.colloquial}</td>
                      <td className={`${tableCell} text-slate-400 text-xs font-mono`}>{formatDate(s.created_at)}</td>
                      <td className={tableCell}>
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-danger-500">删除？</span>
                          <button onClick={() => confirmDeleteSynonym(s.id)} disabled={deletingSynonymId === s.id} className="px-1.5 py-0.5 rounded bg-danger-50 text-danger-600 hover:bg-danger-100 text-[11px] cursor-pointer disabled:opacity-40">
                            {deletingSynonymId === s.id ? <Loader2 size={10} className="animate-spin-slow inline" /> : '是'}
                          </button>
                          <button onClick={() => setPendingDeleteSynonymId(null)} className="px-1.5 py-0.5 rounded bg-slate-50 text-slate-500 hover:bg-slate-100 text-[11px] cursor-pointer">否</button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className={tableCell}>{s.term}</td>
                      <td className={tableCell}>{s.colloquial}</td>
                      <td className={`${tableCell} text-slate-400 text-xs font-mono`}>{formatDate(s.created_at)}</td>
                      <td className={tableCell}>
                        <div className="flex items-center gap-1">
                          <button onClick={() => { setEditingId(s.id); setEditTerm(s.term); setEditColloquial(s.colloquial); setAddingRow(false); }} className="w-7 h-7 flex items-center justify-center rounded-md bg-white text-slate-400 hover:text-slate-600 hover:bg-slate-50 border border-slate-200 cursor-pointer" title="编辑">
                            <Pencil size={13} />
                          </button>
                          <button onClick={() => setPendingDeleteSynonymId(s.id)} className="w-7 h-7 flex items-center justify-center rounded-md bg-white text-slate-400 hover:text-danger-500 hover:bg-danger-50 border border-slate-200 cursor-pointer" title="删除">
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
      {synonymMeta && synonymMeta.total_pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-primary-300 hover:text-primary-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            disabled={synonymPage <= 1}
            onClick={() => handleSynonymPageChange(synonymPage - 1)}
          >
            <ChevronLeft size={14} />
          </button>
          <span className="text-xs text-slate-500 font-mono">
            第 {synonymPage} / {synonymMeta.total_pages} 页 · 共 {synonymMeta.total} 条
          </span>
          <button
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-primary-300 hover:text-primary-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            disabled={synonymPage >= synonymMeta.total_pages}
            onClick={() => handleSynonymPageChange(synonymPage + 1)}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default ExpansionTab;
