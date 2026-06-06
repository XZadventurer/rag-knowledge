import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, FileQuestion } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '../../components/Button';

const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6"
    >
      <div className="w-20 h-20 rounded-2xl bg-slate-100 flex items-center justify-center mb-6">
        <FileQuestion size={36} className="text-slate-400" strokeWidth={1.5} />
      </div>
      <h1 className="text-4xl font-bold text-slate-800 mb-2">404</h1>
      <p className="text-base font-medium text-slate-600 mb-1">抱歉，您访问的页面不存在</p>
      <p className="text-sm text-slate-400 mb-8 max-w-xs">
        请检查 URL 是否正确，或返回首页继续浏览
      </p>
      <Button variant="primary" size="md" icon={<Home size={16} />} onClick={() => navigate('/knowledge')}>
        返回首页
      </Button>
    </motion.div>
  );
};

export default NotFound;
