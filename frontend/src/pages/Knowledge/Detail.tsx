import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Check, FileSearch, Loader2, XCircle } from 'lucide-react';
import styles from './Detail.module.css';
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
    <div className={styles.chunkCard}>
      <div className={styles.chunkHeader}>
        <span className={styles.chunkIndex}>#{chunk.chunk_index}</span>
        <span className={styles.chunkId}>{chunk.id}</span>
        <button className={styles.copyBtn} onClick={handleCopy} title="复制 Chunk ID">
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
      </div>
      <div className={styles.chunkContent}>{chunk.content}</div>
    </div>
  );
};

const KnowledgeBaseDetail: React.FC = () => {
  const { fileId } = useParams<{ fileId: string }>();
  const navigate = useNavigate();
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
    <div className={styles.container}>
      <div className={styles.mainPanel}>
        <div className={styles.header}>
          <button className={styles.backBtn} onClick={() => navigate('/knowledge')}>
            <ArrowLeft size={15} />
            返回知识库
          </button>
          <div className={styles.fileTitle}>
            <span className={styles.fileTitleText}>{filename || fileId}</span>
            {!loading && !error && pagination.total > 0 && (
              <span className={styles.chunkCount}>{pagination.total} 个分块</span>
            )}
          </div>
        </div>

        {loading ? (
          <div className={styles.loadingState}>
            <Loader2 size={32} className={styles.spinIcon} />
            <div style={{ marginTop: '12px', color: '#525252' }}>加载中...</div>
          </div>
        ) : error ? (
          <div className={styles.emptyState}>
            <XCircle size={40} strokeWidth={1} className={styles.errorIcon} />
            <div className={styles.emptyTitle}>{error}</div>
          </div>
        ) : chunks.length === 0 ? (
          <div className={styles.emptyState}>
            <FileSearch size={40} strokeWidth={1} className={styles.emptyIcon} />
            <div className={styles.emptyTitle}>暂无分块数据</div>
            <div className={styles.emptyDesc}>该文件尚未完成向量化处理</div>
          </div>
        ) : (
          <>
            <div className={styles.chunkList}>
              {chunks.map(chunk => (
                <ChunkCard key={chunk.id} chunk={chunk} />
              ))}
            </div>
            {pagination.totalPages > 1 && (
              <div className={styles.pagination}>
                <button
                  className={styles.pageBtn}
                  onClick={() => handlePageChange(pagination.current - 1)}
                  disabled={pagination.current === 1}
                >
                  上一页
                </button>
                <div className={styles.pageInfo}>
                  第 {pagination.current} / {pagination.totalPages} 页，共 {pagination.total} 条
                </div>
                <button
                  className={styles.pageBtn}
                  onClick={() => handlePageChange(pagination.current + 1)}
                  disabled={pagination.current === pagination.totalPages}
                >
                  下一页
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default KnowledgeBaseDetail;


