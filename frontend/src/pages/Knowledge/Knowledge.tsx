import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, CheckCircle2, Loader2, XCircle, Clock, Trash2, InboxIcon, Search, Settings, Download } from 'lucide-react';
import { message, Popconfirm } from 'antd';
import styles from './Knowledge.module.css';
import type { Document, DocumentListResponse } from './types';
import SearchModal from './SearchModal';
import SettingsModal from './SettingsModal';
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
  const config: Record<string, { label: string; icon: React.ElementType; color: string }> = {
    waiting: { label: '等待中', icon: Clock,        color: '#737373' },
    running: { label: '处理中', icon: Loader2,      color: '#F59E0B' },
    success: { label: '已完成', icon: CheckCircle2, color: '#20cfc6' },
    failed:  { label: '失败',   icon: XCircle,      color: '#ef4444' },
  };
  const { label, icon: Icon, color } = config[status] ?? config['waiting'];
  return (
    <span className={styles.statusBadge} style={{ color }}>
      <Icon size={12} className={status === 'running' ? styles.spinIcon : ''} />
      {label}
    </span>
  );
};

const Knowledge: React.FC = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const navigate = useNavigate();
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
        message.error('获取文档列表失败');
        setDocuments([]);
      }
    } catch (error) {
      if (!silent) {
        message.error('获取文档列表失败');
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
          message.success(response.message || '文件上传成功');
          fetchDocuments(pagination.current, pagination.pageSize);
        } else {
          message.error('文件上传失败');
        }
      } catch (error) {
        message.error('文件上传失败，请重试');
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
        message.success(response.message || '文档删除成功');
        const newTotal = pagination.total - 1;
        const newTotalPages = Math.ceil(newTotal / pagination.pageSize);
        const targetPage = pagination.current > newTotalPages && newTotalPages > 0
          ? newTotalPages
          : pagination.current;
        fetchDocuments(targetPage, pagination.pageSize);
      } else {
        message.error('文档删除失败');
      }
    } catch (error) {
      message.error('文档删除失败，请重试');
      console.error('Delete failed:', error);
    } finally {
      setDeletingId(null);
    }
  };

  const handlePageChange = (page: number) => {
    fetchDocuments(page, pagination.pageSize);
  };

  return (
    <div className={styles.container}>
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}

      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.titleGroup}>
            <h1>知识库</h1>
            <button className={styles.iconBtn} onClick={() => setSettingsOpen(true)} title="知识库设置">
              <Settings size={15} />
            </button>
          </div>
          <div className={styles.headerActions}>
            <button className={styles.actionBtn} onClick={() => setSearchOpen(true)}>
              <Search size={14} />
              知识检索
            </button>
            <button
              className={styles.actionBtnPrimary}
              onClick={handleUpload}
              disabled={uploading}
            >
              <Upload size={14} />
              {uploading ? '上传中...' : '上传文件'}
            </button>
          </div>
        </div>
        <p style={{ color: '#737373', fontSize: '14px', marginBottom: '24px' }}>
          管理上传的知识库文档，支持txt/md/json/pdf/word/jpg/png/jpeg/wav格式。
        </p>
      </div>

      <div className={styles.panel}>
        {loading ? (
          <div className={styles.loadingState}>
            <Loader2 size={32} className={styles.spinIcon} />
            <div style={{ marginTop: '12px', color: '#525252' }}>加载中...</div>
          </div>
        ) : !documents || documents.length === 0 ? (
          <div className={styles.emptyState}>
            <InboxIcon size={40} strokeWidth={1} className={styles.emptyIcon} />
            <div className={styles.emptyTitle}>暂无文档</div>
            <div className={styles.emptyDesc}>请点击右上角「上传文件」添加您的第一个知识库文档</div>
          </div>
        ) : (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.fileTable}>
              <thead>
                <tr>
                  <th>文件名</th>
                  <th>文件类型</th>
                  <th>标签</th>
                  <th>状态</th>
                  <th>大小</th>
                  <th>分块数量</th>
                  <th>上传时间</th>
                  <th>原文件</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr
                    key={doc.id}
                    className={`${styles.fileRow} ${doc.status !== 'success' ? styles.fileRowDisabled : ''}`}
                    onClick={() => {
                      if (doc.status === 'success') {
                        sessionStorage.setItem(`doc_name_${doc.id}`, doc.filename || '未命名文件');
                        navigate(`/knowledge/${doc.id}`);
                      }
                    }}
                    style={{ cursor: doc.status === 'success' ? 'pointer' : 'default' }}
                  >
                    <td>
                      <div className={styles.fileName}>
                        <FileText size={14} className={styles.fileIcon} />
                        <span className={styles.fileNameLink}>{doc.filename || '未命名文件'}</span>
                      </div>
                    </td>
                    <td>
                      <span className={styles.typeBadge}>{(doc.file_type || 'unknown').toUpperCase()}</span>
                    </td>
                    <td>
                      <div className={styles.labelCell}>
                        {doc.labels && doc.labels.length > 0
                          ? doc.labels.map(l => <span key={l.id} className={styles.labelBadge}>{l.name}</span>)
                          : <span className={styles.labelEmpty}>-</span>
                        }
                      </div>
                    </td>
                    <td><StatusBadge status={doc.status || 'waiting'} /></td>
                    <td className={styles.mono}>{formatFileSize(doc.file_size || 0)}</td>
                    <td className={styles.mono}>{doc.chunk_count || 0}</td>
                    <td className={styles.mono}>{doc.created_at ? formatDateTime(doc.created_at) : '-'}</td>
                    <td onClick={e => e.stopPropagation()}>
                      {doc.download_url ? (
                        <button className={styles.downloadBtn} title="下载原文件" onClick={() => handleDownload(doc.download_url!)}>
                          <Download size={14} />
                        </button>
                      ) : '-'}
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <Popconfirm
                        title="确认删除此文档？"
                        // description="删除后将无法恢复"
                        onConfirm={() => handleDelete(doc.id)}
                        okText="确认删除"
                        cancelText="取消"
                        okButtonProps={{ danger: true }}
                        disabled={deletingId === doc.id}
                      >
                        <button
                          className={styles.deleteBtn}
                          disabled={deletingId === doc.id}
                          title="删除文件"
                        >
                          {deletingId === doc.id
                            ? <Loader2 size={13} className={styles.spinIcon} />
                            : <Trash2 size={13} />
                          }
                        </button>
                      </Popconfirm>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

export default Knowledge;
