import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Sparkles, FileWarning, History } from 'lucide-react';
import { Tabs } from '../../components/Tabs';
import PolicyTab from './PolicyTab';
import ExpansionTab from './ExpansionTab';
import SensitiveTab from './SensitiveTab';
import HistoryTab from './HistoryTab';

type TabKey = 'policy' | 'expansion' | 'sensitive' | 'history';

const TABS = [
  { key: 'policy' as TabKey, label: '策略管理', icon: <Shield size={16} /> },
  { key: 'expansion' as TabKey, label: '查询拓展', icon: <Sparkles size={16} /> },
  { key: 'sensitive' as TabKey, label: '敏感词管理', icon: <FileWarning size={16} /> },
  { key: 'history' as TabKey, label: '检索历史', icon: <History size={16} /> },
];

const SettingsPage: React.FC = () => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const activeTab: TabKey = (tab as TabKey) || 'policy';

  const handleTabChange = (key: string) => {
    navigate(`/settings/${key}`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-5xl mx-auto"
    >
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">知识库设置</h1>
        <p className="text-sm text-slate-500 mt-1">管理标签、策略配置、同义词、敏感词和检索历史。</p>
      </div>

      <div className="flex gap-6">
        {/* Sidebar Tabs */}
        <div className="w-52 flex-shrink-0">
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-2 sticky top-6">
            <Tabs
              tabs={TABS}
              activeKey={activeTab}
              onChange={handleTabChange}
              orientation="vertical"
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
            {activeTab === 'policy' && <PolicyTab />}
            {activeTab === 'expansion' && <ExpansionTab />}
            {activeTab === 'sensitive' && <SensitiveTab />}
            {activeTab === 'history' && <HistoryTab />}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default SettingsPage;
