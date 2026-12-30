import React, { useEffect, useState } from 'react';
import { BookOutlined, FilePptOutlined, DashboardOutlined, SettingOutlined, QuestionCircleOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { message } from 'antd';
import { useStore } from './store/useStore';
import PageBoundary from './components/PageBoundary';
import Dashboard from './pages/Dashboard';
import dayjs from 'dayjs';
import Dictionary from './pages/Dictionary';
import PPTViewer from './pages/PPTViewer';
import QuizPage from './pages/QuizPage';
import Settings from './pages/Settings';
import FloatingPopup from './components/FloatingPopup';

type PageKey = 'dashboard' | 'dictionary' | 'ppt' | 'quiz' | 'settings';

const pages: { key: PageKey; label: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: '今日总结', icon: <DashboardOutlined /> },
  { key: 'dictionary', label: '词典', icon: <BookOutlined /> },
  { key: 'ppt', label: 'PPT 阅读', icon: <FilePptOutlined /> },
  { key: 'quiz', label: '每日测验', icon: <QuestionCircleOutlined /> },
  { key: 'settings', label: '设置', icon: <SettingOutlined /> },
];

interface ClipPopup {
  text: string;
  position: { x: number; y: number };
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageKey>('dashboard');
  const [returnTo, setReturnTo] = useState<PageKey>();
  const openSettings = () => { setReturnTo(currentPage); setCurrentPage('settings'); };
  const sidebarCollapsed = useStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useStore((s) => s.setSidebarCollapsed);
  const clipboardMode = useStore((s) => s.clipboardMode);
  const ocrMode = useStore((s) => s.ocrMode);
  const addDictEntry = useStore((s) => s.addDictEntry);
  const addXP = useStore((s) => s.addXP);
  const dictionary = useStore((s) => s.dictionary);
  const addCourse = useStore((s) => s.addCourse);

  const [clipPopup, setClipPopup] = useState<ClipPopup | null>(null);

  // Listen for clipboard text from main process
  useEffect(() => {
    if (typeof window !== 'undefined' && window.electronAPI?.onClipboardText) {
      const cleanup = window.electronAPI.onClipboardText((data) => {
        if (clipboardMode && data.text && data.text.trim().length > 1) {
          setClipPopup({ text: data.text.trim(), position: data.position });
        }
      });
      return cleanup;
    }
  }, [clipboardMode]);

  // Listen for hover mode changes
  useEffect(() => {
    if (typeof window !== 'undefined' && window.electronAPI?.onHoverModeChanged) {
      const cleanup = window.electronAPI.onHoverModeChanged((active) => {
        message.info(active ? '悬停模式已开启' : '悬停模式已关闭');
      });
      return cleanup;
    }
  }, []);

  // OCR mode: start/stop main-process OCR loop
  useEffect(() => {
    if (!window.electronAPI) return;

    if (ocrMode) {
      window.electronAPI.startOcr().catch(() => {});
    } else {
      window.electronAPI.stopOcr().catch(() => {});
    }
  }, [ocrMode]);

  // Listen for OCR word detection
  useEffect(() => {
    if (!window.electronAPI?.onOcrWord) return;
    const cleanup = window.electronAPI.onOcrWord((data) => {
      if (data.text && data.text.trim().length >= 2) {
        setClipPopup({ text: data.text.trim(), position: data.position });
      }
    });
    return cleanup;
  }, []);

  // Listen for add-dict-entry from system popup
  useEffect(() => {
    if (!window.electronAPI?.onAddDictEntry) return;
    const cleanup = window.electronAPI.onAddDictEntry(({ term, definition }) => {
      if (!dictionary.find(d => d.term.toLowerCase() === term.toLowerCase())) {
        addDictEntry({
          id: Date.now().toString(), term, definition,
          context: '', course: '剪贴板',
          createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
          timesReviewed: 1, quizCorrect: 0, quizWrong: 0,
        });
        addXP(10);
        addCourse('剪贴板');
      }
    });
    return cleanup;
  }, [addDictEntry, addXP, addCourse, dictionary]);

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
        <PageBoundary key={currentPage}>{renderPage()}</PageBoundary>

        {/* Clipboard popup overlay */}
        {clipPopup && (
          <FloatingPopup
            text={clipPopup.text}
            position={clipPopup.position}
            onClose={() => setClipPopup(null)}
          />
        )}
      </div>
    </div>
  );
}
