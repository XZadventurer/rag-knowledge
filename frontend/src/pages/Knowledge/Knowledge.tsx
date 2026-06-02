import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, FileText, CheckCircle2, Loader2, XCircle, Clock, Trash2,
  Search, Settings, Download, ArrowUpRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Pagination } from '../../components/Pagination';
import { useToast } from '../../components/Toast';
import type { Document, DocumentListResponse } from './types';
import { hermesApi } from '../../services/api';

const PAGE_SIZE = 20;

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDateTime = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
};

const StatusBadge: React.FC<{ status: Document['status'] }> = ({ status }) => {
  const config: Record<string, { label: string; variant: 'default' | 'warning' | 'success' | 'danger' }> = {
    waiting: { label: '等待中', variant: 'default' },
    running: { label: '处理中', variant: 'warning' },
    success: { label: '已完成', variant: 'success' },
    failed:  { label: '失败',   variant: 'danger' },
  };
  const { label, variant } = config[status] ?? config['waiting'];
  const isRunning = status === 'running';
  return (
    <Badge variant={variant} dot>
      <span className="flex items-center gap-1">
        {isRunning && <Loader2 size={11} className="animate-spin-slow" />}
        {!isRunning && status === 'success' && <CheckCircle2 size={11} />}
        {!isRunning && status === 'failed' && <XCircle size={11} />}
        {!isRunning && status === 'waiting' && <Clock size={11} />}
        {label}
      </span>
    </Badge>
  );
};

const Knowledge: React.FC = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const navigate = useNavigate();
  const { success: toastSuccess, error: toastError } = useToast();
  const pollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const fetchDocuments = async (page = 1, pageSize = PAGE_SIZE, silent = false) => {
    if (!silent) setLoading(true);
    if (pollTimer.current) clearTimeout(pollTimer.current);
    try {
      const response: DocumentListResponse = await hermesApi.getDocuments({
        page,
        page_size: pageSize,
      });
      if (response.success && response.data && response.meta) {
        setDocuments(response.data);
        setPagination({
          current: response.meta.page,
          pageSize: response.meta.page_size,
          total: response.meta.total,
          totalPages: response.meta.total_pages,
        });
        const hasPending = response.data.some(
          d => d.status !== 'success' && d.status !== 'failed'
        );
        if (hasPending) {
          pollTimer.current = setTimeout(() => fetchDocuments(page, pageSize, true), 3000);
        }
      } else if (!silent) {
        toastError('获取文档列表失败');
        setDocuments([]);
      }
    } catch (error) {
      if (!silent) {
        toastError('获取文档列表失败');
        console.error('Failed to fetch documents:', error);
        setDocuments([]);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
    return () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.md,.json,.pdf,.doc,.docx,.jpg,.jpeg,.png,.wav';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploading(true);
      try {
        const response = await hermesApi.uploadDocument(file);
        if (response.success) {
          toastSuccess(response.message || '文件上传成功');
          fetchDocuments(pagination.current, pagination.pageSize);
        } else {
          toastError('文件上传失败');
        }
      } catch (error) {
        toastError('文件上传失败，请重试');
        console.error('Upload failed:', error);
      } finally {
        setUploading(false);
      }
    };
    input.click();
  };

  const handleDownload = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDelete = async (docId: string) => {
    setDeletingId(docId);
    try {
      const response = await hermesApi.deleteDocument(docId);
      if (response.success) {
        toastSuccess(response.message || '文档删除成功');
        const newTotal = pagination.total - 1;
        const newTotalPages = Math.ceil(newTotal / pagination.pageSize);
        const targetPage = pagination.current > newTotalPages && newTotalPages > 0
          ? newTotalPages
          : pagination.current;
        fetchDocuments(targetPage, pagination.pageSize);
      } else {
        toastError('文档删除失败');
      }
    } catch (error) {
      toastError('文档删除失败，请重试');
      console.error('Delete failed:', error);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const handlePageChange = (page: number) => {
    fetchDocuments(page, pagination.pageSize);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <PageHeader
        title="知识库"
        description="管理上传的知识库文档，支持 txt/md/json/pdf/word/jpg/png/jpeg/wav 格式。"
      >
        <Button variant="secondary" size="md" icon={<Search size={16} />} onClick={() => navigate('/search')}>
          知识检索
        </Button>
        <Button variant="secondary" size="md" icon={<Settings size={16} />} onClick={() => navigate('/settings')}>
          设置
        </Button>
        <Button variant="primary" size="md" icon={<Upload size={16} />} onClick={handleUpload} loading={uploading}>
          {uploading ? '上传中...' : '上传文件'}
        </Button>
      </PageHeader>

      {loading ? (
        <LoadingState text="加载文档列表..." />
      ) : documents.length === 0 ? (
        <EmptyState
          title="暂无文档"
          description="请点击右上角「上传文件」添加您的第一个知识库文档。"
          actionLabel="上传文件"
          actionIcon={<Upload size={16} />}
          onAction={handleUpload}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">文件名</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">类型</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">标签</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">状态</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">大小</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">分块</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">上传时间</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">原文件</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider w-20">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {documents.map((doc) => {
                  const isSuccess = doc.status === 'success';
                  const isConfirming = confirmDeleteId === doc.id;
                  return (
                    <tr
                      key={doc.id}
                      className={`group transition-colors duration-150 ${isSuccess ? 'hover:bg-slate-50/80 cursor-pointer' : 'opacity-50 cursor-default'}`}
                      onClick={() => {
                        if (isSuccess) {
                          sessionStorage.setItem(`doc_name_${doc.id}`, doc.filename || '未命名文件');
                          navigate(`/knowledge/${doc.id}`);
                        }
                      }}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <FileText size={15} className="text-slate-400 flex-shrink-0" />
                          <span className={`font-medium truncate max-w-[200px] ${isSuccess ? 'text-slate-700 group-hover:text-primary-600 transition-colors' : 'text-slate-500'}`}>
                            {doc.filename || '未命名文件'}
                          </span>
                          {isSuccess && <ArrowUpRight size={13} className="text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-mono font-medium border border-slate-200">
                          {(doc.file_type || 'unknown').toUpperCase()}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {doc.labels && doc.labels.length > 0
                            ? doc.labels.map(l => (
                                <span key={l.id} className="inline-flex px-2 py-0.5 rounded-full bg-primary-50 text-primary-600 text-[11px] font-medium border border-primary-100">
                                  {l.name}
                                </span>
                              ))
                            : <span className="text-slate-300 text-xs">-</span>
                          }
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={doc.status || 'waiting'} />
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{formatFileSize(doc.file_size || 0)}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{doc.chunk_count || 0}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{doc.created_at ? formatDateTime(doc.created_at) : '-'}</td>
                      <td className="px-5 py-3.5" onClick={e => e.stopPropagation()}>
                        {doc.download_url ? (
                          <button
                            onClick={() => handleDownload(doc.download_url!)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-primary-50 text-primary-500 hover:bg-primary-100 hover:text-primary-600 transition-colors cursor-pointer border border-primary-100"
                            title="下载原文件"
                          >
                            <Download size={14} />
                          </button>
                        ) : (
                          <span className="text-slate-300 text-xs">-</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5" onClick={e => e.stopPropagation()}>
                        {isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleDelete(doc.id)}
                              disabled={deletingId === doc.id}
                              className="px-2 py-1 rounded-md bg-danger-50 text-danger-600 text-[11px] font-medium hover:bg-danger-100 transition-colors cursor-pointer border border-danger-100 disabled:opacity-40"
                            >
                              {deletingId === doc.id ? <Loader2 size={11} className="animate-spin-slow" /> : '确认'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-md bg-slate-50 text-slate-500 text-[11px] font-medium hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(doc.id)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-danger-50 text-danger-500 hover:bg-danger-100 hover:text-danger-600 transition-colors cursor-pointer border border-danger-100 opacity-0 group-hover:opacity-100"
                            title="删除文件"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            current={pagination.current}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onChange={handlePageChange}
          />
        </div>
      )}
    </motion.div>
  );
};

export default Knowledge;
