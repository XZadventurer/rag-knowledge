import React, { useState, useEffect } from 'react';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { SearchStrategyCache, SearchStrategyCacheListResponse } from '../Knowledge/types';
import { hermesApi } from '../../services/api';

const PAGE_SIZE = 10;

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const HistoryTab: React.FC = () => {
  const [historyCaches, setHistoryCaches] = useState<SearchStrategyCache[]>([]);
  const [historyMeta, setHistoryMeta] = useState<SearchStrategyCacheListResponse['meta'] | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historySearch, setHistorySearch] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => { fetchHistory(1, ''); }, []);

  const fetchHistory = async (page: number, search: string) => {
    setLoadingHistory(true);
    try {
      const res: SearchStrategyCacheListResponse = await hermesApi.getSearchStrategyCaches({ page, page_size: PAGE_SIZE, search: search || undefined });
      if (res.success) { setHistoryCaches(res.data); setHistoryMeta(res.meta); }
    } catch { /* silent */ }
    finally { setLoadingHistory(false); }
  };

  const handleHistorySearchSubmit = () => { setHistoryPage(1); fetchHistory(1, historySearch); };
  const handleHistoryPageChange = (p: number) => { setHistoryPage(p); fetchHistory(p, historySearch); };

  const scoreClass = (score: number) => {
    if (score >= 0.85) return 'text-success-600 bg-success-50 border-success-200';
    if (score >= 0.7) return 'text-warning-600 bg-warning-50 border-warning-200';
    return 'text-slate-500 bg-slate-50 border-slate-200';
  };

  const tableCell = 'px-4 py-3 text-sm text-slate-600 border-b border-slate-50';
  const tableHead = 'px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 bg-slate-50/60';

  return (
    <div className="p-6">
      {/* Search */}
      <div className="mb-4">
        <input
          className="w-full max-w-md px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
          placeholder="输入关键词，按 Enter 搜索"
          value={historySearch}
          onChange={e => setHistorySearch(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleHistorySearchSubmit(); }}
          onBlur={handleHistorySearchSubmit}
        />
      </div>

      {/* Table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={tableHead}>检索度量 Query</th>
                <th className={`${tableHead} text-right w-[160px]`}>语义搜索最大相关性</th>
                <th className={`${tableHead} text-right w-[160px]`}>关键词最大相关性</th>
                <th className={`${tableHead} w-[140px]`}>时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loadingHistory ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-400">
                  <Loader2 size={14} className="animate-spin-slow inline-block mr-1" /> 加载中...
                </td></tr>
              ) : historyCaches.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-400">暂无检索历史记录</td></tr>
              ) : historyCaches.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className={tableCell}>
                    <span className="line-clamp-2 text-xs text-slate-700 leading-relaxed break-all" title={item.query_text}>
                      {item.query_text}
                    </span>
                  </td>
                  <td className={`${tableCell} text-right`}>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${scoreClass(item.similarity_score)}`}>
                      {item.similarity_score > 0 ? (item.similarity_score * 100).toFixed(2) + '%' : '—'}
                    </span>
                  </td>
                  <td className={`${tableCell} text-right`}>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${scoreClass(item.keyword_score)}`}>
                      {item.keyword_score > 0 ? (item.keyword_score * 100).toFixed(2) + '%' : '—'}
                    </span>
                  </td>
                  <td className={`${tableCell} text-slate-400 text-xs font-mono`}>{formatDate(item.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {historyMeta && historyMeta.total_pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-primary-300 hover:text-primary-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer" disabled={historyPage <= 1} onClick={() => handleHistoryPageChange(historyPage - 1)}>
            <ChevronLeft size={14} />
          </button>
          <span className="text-xs text-slate-500 font-mono">第 {historyPage} / {historyMeta.total_pages} 页 · 共 {historyMeta.total} 条</span>
          <button className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-primary-300 hover:text-primary-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer" disabled={historyPage >= historyMeta.total_pages} onClick={() => handleHistoryPageChange(historyPage + 1)}>
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default HistoryTab;
