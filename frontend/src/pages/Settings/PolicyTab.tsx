import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Loader2, Check } from 'lucide-react';
import { useToast } from '../../components/Toast';
import type { Label, LabelListResponse, LabelCreateResponse, LabelDeleteResponse, ConfigItem, ConfigsResponse, ConfigUpdateResponse } from '../Knowledge/types';
import { hermesApi } from '../../services/api';

const PolicyTab: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  // Labels
  const [labels, setLabels] = useState<Label[]>([]);
  const [loadingLabels, setLoadingLabels] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [addingTag, setAddingTag] = useState(false);
  const [newTag, setNewTag] = useState('');
  const tagInputRef = useRef<HTMLInputElement>(null);

  // Configs
  const [configs, setConfigs] = useState<ConfigItem[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [chunkSize, setChunkSize] = useState<number>(512);

  useEffect(() => { fetchLabels(); fetchConfigs(); }, []);
  useEffect(() => { if (addingTag) tagInputRef.current?.focus(); }, [addingTag]);

  // Labels
  const fetchLabels = async () => {
    setLoadingLabels(true);
    try {
      const res: LabelListResponse = await hermesApi.getLabels();
      if (res.success) setLabels(res.data);
    } catch { toastError('获取标签列表失败'); }
    finally { setLoadingLabels(false); }
  };

  const confirmDelete = async (labelId: string) => {
    try {
      const res: LabelDeleteResponse = await hermesApi.deleteLabel(labelId);
      if (res.success) {
        toastSuccess(res.message || '标签删除成功');
        setLabels(prev => prev.filter(l => l.id !== labelId));
      } else { toastError('标签删除失败'); }
    } catch { toastError('标签删除失败，请重试'); }
    finally { setPendingDelete(null); }
  };

  const commitNewTag = async () => {
    const val = newTag.trim();
    setNewTag(''); setAddingTag(false);
    if (!val) return;
    if (labels.some(l => l.name === val)) { toastError('标签已存在'); return; }
    try {
      const res: LabelCreateResponse = await hermesApi.createLabel({ name: val });
      if (res.success) { toastSuccess(res.message || '标签创建成功'); setLabels(prev => [...prev, res.data]); }
      else { toastError('标签创建失败'); }
    } catch { toastError('标签创建失败，请重试'); }
  };

  // Configs
  const fetchConfigs = async () => {
    setLoadingConfigs(true);
    try {
      const res: ConfigsResponse = await hermesApi.getConfigs();
      if (res.success) {
        setConfigs(res.data.configs);
        const cs = res.data.configs.find(c => c.config_key === 'CHUNK_SIZE');
        if (cs) setChunkSize(Number(cs.config_value));
      }
    } catch { toastError('获取配置失败'); }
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

  const getVal = <T,>(key: string, fallback: T): T => {
    const c = configs.find(c => c.config_key === key);
    return c !== undefined ? (c.config_value as unknown as T) : fallback;
  };

  const pct = Math.round((chunkSize / 500) * 100);

  const SavingIcon = ({ configKey }: { configKey: string }) =>
    savingKey === configKey ? <Loader2 size={12} className="animate-spin-slow inline-block ml-1" /> : null;

  return (
    <div className="p-6 space-y-8">
      {/* Labels */}
      <section>
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">标签管理</h3>
        <div className="flex flex-wrap gap-2 items-center">
          {loadingLabels ? (
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Loader2 size={12} className="animate-spin-slow" />加载中...
            </span>
          ) : (
            <>
              {labels.map(label =>
                pendingDelete === label.id ? (
                  <span key={label.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-danger-50 text-danger-600 text-xs border border-danger-100">
                    <span>删除「{label.name}」？</span>
                    <button onClick={() => confirmDelete(label.id)} className="px-1.5 py-0.5 rounded bg-danger-100 text-danger-700 hover:bg-danger-200 cursor-pointer text-[11px]">是</button>
                    <button onClick={() => setPendingDelete(null)} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer text-[11px]">否</button>
                  </span>
                ) : (
                  <span key={label.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs border border-slate-200 hover:border-slate-300 transition-colors">
                    {label.name}
                    <button onClick={() => setPendingDelete(label.id)} className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-danger-100 hover:text-danger-500 text-slate-400 transition-colors cursor-pointer">
                      <Trash2 size={10} />
                    </button>
                  </span>
                )
              )}
              {addingTag ? (
                <input
                  ref={tagInputRef}
                  className="px-3 py-1.5 rounded-full bg-white border border-primary-300 text-xs text-slate-800 outline-none w-28 focus:ring-2 focus:ring-primary-500/10"
                  placeholder="输入标签名…"
                  value={newTag}
                  onChange={e => setNewTag(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') commitNewTag(); if (e.key === 'Escape') { setAddingTag(false); setNewTag(''); } }}
                  onBlur={commitNewTag}
                />
              ) : (
                <button
                  onClick={() => setAddingTag(true)}
                  className="w-7 h-7 flex items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 hover:text-primary-500 hover:border-primary-300 hover:bg-primary-50 transition-all cursor-pointer"
                  title="添加标签"
                >
                  <Plus size={14} />
                </button>
              )}
            </>
          )}
        </div>
      </section>

      <div className="h-px bg-slate-100" />

      {/* Strategy */}
      <section>
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">策略优化</h3>
        {loadingConfigs ? (
          <div className="text-xs text-slate-400 flex items-center gap-1.5 py-4">
            <Loader2 size={14} className="animate-spin-slow" />加载配置...
          </div>
        ) : (
          <div className="space-y-6">
            {/* Chunk Size */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-slate-700">
                  分片大小<SavingIcon configKey="CHUNK_SIZE" />
                </label>
                <span className="text-xs font-mono font-bold text-primary-600">{chunkSize} 字符</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-300 font-mono">0</span>
                <input
                  type="range" min={0} max={500} step={10} value={chunkSize}
                  onChange={e => setChunkSize(Number(e.target.value))}
                  onPointerUp={e => updateConfig('CHUNK_SIZE', Number((e.target as HTMLInputElement).value))}
                  className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
                  style={{ background: `linear-gradient(to right, #4f46e5 ${pct}%, #e2e8f0 ${pct}%)` }}
                />
                <span className="text-[11px] text-slate-300 font-mono">500</span>
              </div>
            </div>

            {/* TOP_K */}
            <div>
              <label className="text-sm font-medium text-slate-700 mb-2 block">
                召回数量<SavingIcon configKey="TOP_K" />
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="number" min={1} max={50}
                  value={Number(getVal('TOP_K', 5))}
                  onChange={e => {
                    const v = Math.max(1, Math.min(50, Number(e.target.value)));
                    setConfigs(prev => prev.map(c => c.config_key === 'TOP_K' ? { ...c, config_value: v } : c));
                  }}
                  onBlur={e => updateConfig('TOP_K', Math.max(1, Math.min(50, Number(e.target.value))))}
                  className="w-20 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 text-center font-mono outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
                />
                <label
                  className="flex items-center gap-2 cursor-pointer select-none"
                  onClick={() => updateConfig('AUTO_OPTIMIZE', !getVal('AUTO_OPTIMIZE', false))}
                >
                  <span className={`w-[18px] h-[18px] rounded-[5px] border-[1.5px] flex items-center justify-center transition-all ${
                    getVal('AUTO_OPTIMIZE', false) ? 'bg-primary-500 border-primary-500' : 'bg-slate-50 border-slate-300'
                  }`}>
                    {getVal('AUTO_OPTIMIZE', false) && <Check size={10} className="text-white" />}
                  </span>
                  <span className="text-sm text-slate-600">自动迭代优化<SavingIcon configKey="AUTO_OPTIMIZE" /></span>
                </label>
              </div>
            </div>

            {/* Embedding Model */}
            <div>
              <label className="text-sm font-medium text-slate-700 mb-2 block">
                Embedding 模型<SavingIcon configKey="EMBEDDING_MODEL_ID" />
              </label>
              <select
                value={String(getVal('EMBEDDING_MODEL_ID', ''))}
                onChange={e => updateConfig('EMBEDDING_MODEL_ID', e.target.value)}
                className="w-full max-w-md px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 cursor-pointer"
              >
                {(configs.find(c => c.config_key === 'EMBEDDING_MODEL_ID')?.options ?? []).map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>

            {/* Retrieval Mode */}
            <div>
              <label className="text-sm font-medium text-slate-700 mb-2 block">
                召回逻辑<SavingIcon configKey="RETRIEVAL_MODE" />
              </label>
              <div className="flex flex-wrap gap-2">
                {(['similarity', 'keyword', 'hybrid'] as const).map(val => {
                  const labelMap = { similarity: '相似度召回', keyword: '关键词召回', hybrid: '智能混合召回' };
                  const active = getVal('RETRIEVAL_MODE', 'similarity') === val;
                  return (
                    <button
                      key={val}
                      onClick={() => { if (!active) updateConfig('RETRIEVAL_MODE', val); }}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-primary-50 text-primary-700 border-primary-200'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                        active ? 'border-primary-500' : 'border-slate-300'
                      }`}>
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />}
                      </span>
                      {labelMap[val]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default PolicyTab;
