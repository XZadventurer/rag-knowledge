import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, FileQuestion } from 'lucide-react';
import styles from './NotFound.module.css';

const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <FileQuestion size={80} className={styles.icon} strokeWidth={1.5} />
        <h1 className={styles.title}>404</h1>
        <p className={styles.message}>抱歉，您访问的页面不存在</p>
        <p className={styles.description}>
          请检查 URL 是否正确，或返回首页继续浏览
        </p>
        <button className={styles.homeBtn} onClick={() => navigate('/knowledge')}>
          <Home size={16} />
          返回首页
        </button>
      </div>
    </div>
  );
};

export default NotFound;
