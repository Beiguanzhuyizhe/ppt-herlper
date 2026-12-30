import React, { useEffect, useState } from 'react';
import { BookOutlined, FilePptOutlined, DashboardOutlined, SettingOutlined, QuestionCircleOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { message, Alert } from 'antd';
import { useStore } from './store/useStore';
import PageBoundary from './components/PageBoundary';
import FloatingPopup from './components/FloatingPopup';

const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const PPTViewer = React.lazy(() => import('./pages/PPTViewer'));
const Dictionary = React.lazy(() => import('./pages/Dictionary'));
const QuizPage = React.lazy(() => import('./pages/QuizPage'));
const Settings = React.lazy(() => import('./pages/Settings'));
type PageKey = 'dashboard' | 'dictionary' | 'ppt' | 'quiz' | 'settings';

const pages: { key: PageKey; label: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: '今日总结', icon: <DashboardOutlined /> },
  { key: 'dictionary', label: '词典', icon: <BookOutlined /> },
  { key: 'ppt', label: 'PPT 阅读', icon: <FilePptOutlined /> },
  { key: 'quiz', label: '每日测验', icon: <QuestionCircleOutlined /> },
  { key: 'settings', label: '设置', icon: <SettingOutlined /> },
];

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageKey>('dashboard');
  const [returnTo, setReturnTo] = useState<PageKey>();
  const openSettings = () => { setReturnTo(currentPage); setCurrentPage('settings'); };
  const sidebarCollapsed = useStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useStore((s) => s.setSidebarCollapsed);
  const storageError = useStore(s => s.storageError);
  const modeError = useStore(s => s.modeError);
  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;
    const receive = useStore.getState().receiveModes;
    const off = api.onModes(receive);
    void api.getModes().then(receive).catch(() => message.warning('获取桌面开关状态失败'));
    return off;
  }, []);

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard />;
      case 'dictionary': return <Dictionary />;
      case 'ppt': return <PPTViewer openSettings={openSettings} />;
      case 'quiz': return <QuizPage openSettings={openSettings} />;
      case 'settings': return <Settings />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="app-layout">
      <div className="app-sidebar" style={{ width: sidebarCollapsed ? 60 : 220, transition: 'width 0.2s' }}>
        <div className="logo" style={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start' }}>
          {sidebarCollapsed ? '📘' : '📘 PPT课堂助手'}
        </div>
        <div style={{ padding: '8px 0', flex: 1 }}>
          {pages.map((p) => (
            <div
              key={p.key}
              onClick={() => { setReturnTo(undefined); setCurrentPage(p.key); }}
              style={{
                padding: '10px 16px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                background: currentPage === p.key ? '#e6f4ff' : 'transparent',
                color: currentPage === p.key ? '#1677ff' : '#333',
                borderRight: currentPage === p.key ? '3px solid #1677ff' : '3px solid transparent',
                fontSize: 14,
                transition: 'all 0.15s',
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              }}
              onMouseEnter={(e) => { if (currentPage !== p.key) e.currentTarget.style.background = '#f5f5f5'; }}
              onMouseLeave={(e) => { if (currentPage !== p.key) e.currentTarget.style.background = 'transparent'; }}
            >
              <span style={{ fontSize: 18 }}>{p.icon}</span>
              {!sidebarCollapsed && <span>{p.label}</span>}
            </div>
          ))}
        </div>
        <div
          style={{ padding: '10px 16px', cursor: 'pointer', textAlign: 'center', borderTop: '1px solid #e8e8e8', color: '#999' }}
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        >
          {sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        </div>
      </div>
      <div className="app-content" style={{ position: 'relative' }}>
        {currentPage === 'settings' && returnTo && (
          <button className="return-link" onClick={() => { setCurrentPage(returnTo); setReturnTo(undefined); }}>← 返回原页面</button>
        )}
        {modeError && <Alert type="warning" message={modeError} showIcon />}
        {storageError && <Alert type="warning" message={storageError} showIcon />}
        <PageBoundary key={currentPage}>
          <React.Suspense fallback={<div role="status">正在加载…</div>}>{renderPage()}</React.Suspense>
        </PageBoundary>

        <FloatingPopup />
      </div>
    </div>
  );
}
