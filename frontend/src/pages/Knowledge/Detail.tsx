import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Check, FileSearch, XCircle, FileText, Calendar, Hash } from 'lucide-react';
import { motion } from 'framer-motion';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Pagination } from '../../components/Pagination';
import { useToast } from '../../components/Toast';
import type { Chunk } from './types';
import { hermesApi } from '../../services/api';

const PAGE_SIZE = 10;

const ChunkCard: React.FC<{ chunk: Chunk }> = ({ chunk }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(chunk.id).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <Card hover={false} padding="none" className="overflow-hidden border-slate-200/60">
      <div className="flex items-center gap-3 px-5 py-3 bg-slate-50/60 border-b border-slate-100">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-mono font-medium">
          <Hash size={10} />
          {chunk.chunk_index}
        </span>
        <span className="text-xs font-mono text-primary-600 font-medium truncate flex-1">{chunk.id}</span>
        <button
          onClick={handleCopy}
          className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all duration-150 cursor-pointer border ${
            copied
              ? 'bg-success-50 text-success-600 border-success-200'
              : 'bg-white text-slate-400 border-slate-200 hover:text-primary-500 hover:border-primary-200'
          }`}
          title="复制 Chunk ID"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
      </div>
      <div className="px-5 py-4 text-sm text-slate-600 leading-relaxed whitespace-pre-wrap break-words">
        {chunk.content}
      </div>
    </Card>
  );
};

const KnowledgeBaseDetail: React.FC = () => {
  const { fileId } = useParams<{ fileId: string }>();
  const navigate = useNavigate();
  useToast(); // keep hook available
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filename, setFilename] = useState<string>('');
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  useEffect(() => {
    if (!fileId) return;
    const stored = sessionStorage.getItem(`doc_name_${fileId}`);
    if (stored) setFilename(stored);
  }, [fileId]);

  const fetchChunks = async (page = 1, pageSize = PAGE_SIZE) => {
    if (!fileId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await hermesApi.getDocumentChunks(fileId, { page, page_size: pageSize });
      if (response.success) {
        setChunks(response.data || []);
        if (response.meta) {
          setPagination({
            current: response.meta.page,
            pageSize: response.meta.page_size,
            total: response.meta.total,
            totalPages: response.meta.total_pages,
          });
        }
      } else {
        setError('获取分块数据失败');
      }
    } catch (e) {
      setError('获取分块数据失败，请重试');
      console.error('Failed to fetch chunks:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChunks();
  }, [fileId]);

  const handlePageChange = (page: number) => {
    fetchChunks(page, pagination.pageSize);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Breadcrumb + Header */}
      <div className="mb-6">
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={() => navigate('/knowledge')} className="mb-3 -ml-2">
          返回知识库
        </Button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center border border-primary-100">
            <FileText size={20} className="text-primary-500" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-slate-800 truncate">{filename || fileId}</h1>
            {!loading && !error && pagination.total > 0 && (
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                <Calendar size={11} />
                共 {pagination.total} 个分块
              </p>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState text="加载分块数据..." />
      ) : error ? (
        <EmptyState
          icon={<XCircle size={28} className="text-danger-500" />}
          title={error}
          description="请返回知识库重试"
          actionLabel="返回知识库"
          onAction={() => navigate('/knowledge')}
        />
      ) : chunks.length === 0 ? (
        <EmptyState
          icon={<FileSearch size={28} className="text-slate-400" />}
          title="暂无分块数据"
          description="该文件尚未完成向量化处理"
          actionLabel="返回知识库"
          onAction={() => navigate('/knowledge')}
        />
      ) : (
        <>
          <div className="space-y-3">
            {chunks.map(chunk => (
              <ChunkCard key={chunk.id} chunk={chunk} />
            ))}
          </div>
          <div className="mt-5">
            <Pagination
              current={pagination.current}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onChange={handlePageChange}
            />
          </div>
        </>
      )}
    </motion.div>
  );
};

export default KnowledgeBaseDetail;
