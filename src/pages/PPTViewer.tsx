import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Upload, Button, Card, Typography, Spin, Space, Tag, Input, message, Tooltip, Empty, Alert, Collapse } from 'antd';
import { UploadOutlined, LeftOutlined, RightOutlined, BookOutlined, SendOutlined, FileTextOutlined } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import PptxViewJS from 'pptxviewjs';
import { parsePPTX, ParsedSlide } from '../services/pptParser';
import { explainTerm, askFollowUp } from '../services/api';
import { useStore, DictEntry, LearningSession } from '../store/useStore';
import dayjs from 'dayjs';

const { Text, Title } = Typography;

interface PopupState {
  visible: boolean;
  term: string;
  x: number;
  y: number;
  loading: boolean;
  content: string;
  history: { role: string; content: string }[];
}

export default function PPTViewer({ openSettings }: { openSettings: () => void }) {
  const apiKey = useStore((s) => s.apiKey);
  const apiProvider = useStore((s) => s.apiProvider);
  const apiBaseUrl = useStore((s) => s.apiBaseUrl);
  const modelName = useStore((s) => s.modelName);
  const personality = useStore((s) => s.personality);
  const addDictEntry = useStore((s) => s.addDictEntry);
  const dictionary = useStore((s) => s.dictionary);
  const addXP = useStore((s) => s.addXP);
  const addSession = useStore((s) => s.addSession);
  const hoverDelay = useStore((s) => s.hoverDelay);

  const [slides, setSlides] = useState<ParsedSlide[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [pptTitle, setPptTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [popup, setPopup] = useState<PopupState>({ visible: false, term: '', x: 0, y: 0, loading: false, content: '', history: [] });
  const [followUp, setFollowUp] = useState('');
  const [canvasReady, setCanvasReady] = useState(false);
  const [renderStatus, setRenderStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const viewerRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionStartRef = useRef<string | null>(null);
  const termsLearnedRef = useRef<Set<string>>(new Set());
  const saveSessionRef = useRef<() => void>(() => {});

  const hasApiKey = !!apiKey;

  // Adaptive canvas sizing: fill container width, maintain aspect ratio
  useEffect(() => {
    if (!canvasContainerRef.current || !canvasRef.current || !canvasReady) return;
    const container = canvasContainerRef.current;
    const canvas = canvasRef.current;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width } = entry.contentRect;
        if (width > 0 && canvas.width > 0) {
          const aspectRatio = canvas.height / canvas.width;
          const displayWidth = Math.min(width, 960);
          const displayHeight = displayWidth * aspectRatio;
          canvas.style.width = `${displayWidth}px`;
          canvas.style.height = `${displayHeight}px`;
        }
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [canvasReady]);

  const handleFile = useCallback(async (file: File) => {
    setLoading(true);
    setCanvasReady(false);
    setRenderStatus('idle');
    setCurrentFile(file);
    termsLearnedRef.current = new Set();
    sessionStartRef.current = null;
    setCurrentSlide(0);

    try {
      // Step 1: Parse text for hover functionality
      const result = await parsePPTX(file);
      setSlides(result.slides);
      setPptTitle(result.title);

      // Step 2: Initialize pptxviewjs for canvas rendering
      if (!viewerRef.current) {
        viewerRef.current = new PptxViewJS.PPTXViewer({ debug: false });
      }
      const buffer = await file.arrayBuffer();
      await viewerRef.current.loadFile(buffer);
      setCanvasReady(true);

      // Step 3: Verify canvas renders successfully
      setTimeout(() => {
        const canvas = canvasRef.current;
        if (canvas) {
          try {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const hasContent = imageData.data.some(v => v !== 0);
              setRenderStatus(hasContent ? 'ok' : 'error');
            }
          } catch { setRenderStatus('error'); }
        }
      }, 500);

      message.success(`已加载 ${result.slides.length} 页幻灯片`);
    } catch (e) {
      const errMsg = (e as Error).message;
      message.error('PPT 解析失败：' + errMsg);
      setRenderStatus('error');
    }
    setLoading(false);
  }, []);

  // Render slide to canvas when slide changes or canvas becomes ready
  useEffect(() => {
    if (!viewerRef.current || !canvasRef.current || !canvasReady) return;
    viewerRef.current.renderSlide(currentSlide, canvasRef.current);
  }, [currentSlide, canvasReady]);

  // Clean up pptxviewjs on unmount and save learning session
  useEffect(() => {
    return () => {
      saveSessionRef.current();
      if (viewerRef.current) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
  }, []);

  const handleWordHover = useCallback((word: string, e: React.MouseEvent) => {
    if (!hasApiKey) return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);

    // Start session tracking on first hover
    if (!sessionStartRef.current) {
      sessionStartRef.current = dayjs().format('YYYY-MM-DD HH:mm:ss');
    }

    // Check dictionary first
    const existing = dictionary.find((d) => d.term.toLowerCase() === word.toLowerCase());
    if (existing) {
      setPopup({
        visible: true, term: word,
        x: e.clientX, y: e.clientY,
        loading: false,
        content: existing.definition,
        history: [],
      });
      return;
    }

    hoverTimer.current = setTimeout(() => {
      setPopup({ visible: true, term: word, x: e.clientX, y: e.clientY, loading: true, content: '', history: [] });

      const context = slides[currentSlide]?.plainText || '';

      explainTerm(word, context, apiKey, apiProvider, modelName, personality, apiBaseUrl || undefined)
        .then((content) => {
          setPopup((p) => ({
            ...p,
            loading: false,
            content,
            history: [
              { role: 'system', content: `解释概念"${word}"` },
              { role: 'assistant', content },
            ],
          }));

          // Track unique terms learned
          termsLearnedRef.current.add(word.toLowerCase());

          // Auto-add to dictionary
          if (!dictionary.find((d) => d.term.toLowerCase() === word.toLowerCase())) {
            const entry: DictEntry = {
              id: Date.now().toString(),
              term: word,
              definition: content.substring(0, 200),
              context,
              course: pptTitle || '未分类',
              createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
              timesReviewed: 1,
              quizCorrect: 0,
              quizWrong: 0,
            };
            addDictEntry(entry);
            addXP(10);
          }
        })
        .catch((err) => {
          setPopup((p) => ({ ...p, loading: false, content: '获取解释失败：' + err.message }));
        });
    }, hoverDelay);
  }, [hasApiKey, dictionary, slides, currentSlide, apiKey, apiProvider, modelName, personality, apiBaseUrl, hoverDelay, addDictEntry, addXP, pptTitle]);

  const handleAskFollowUp = useCallback(async () => {
    if (!followUp.trim() || !popup.term || popup.loading) return;
    const question = followUp.trim();
    setFollowUp('');
    setPopup((p) => ({ ...p, loading: true, history: [...p.history, { role: 'user', content: question }] }));

    try {
      const answer = await askFollowUp(
        question, popup.term, popup.history,
        apiKey, apiProvider, modelName, apiBaseUrl || undefined
      );
      setPopup((p) => ({
        ...p,
        loading: false,
        content: answer,
        history: [...p.history, { role: 'assistant', content: answer }],
      }));
    } catch (err) {
      setPopup((p) => ({ ...p, loading: false, content: '请求失败：' + (err as Error).message }));
    }
  }, [followUp, popup, apiKey, apiProvider, modelName, apiBaseUrl]);

  // Save learning session when user navigates away or switches slides
  const saveSession = useCallback(() => {
    if (!sessionStartRef.current || termsLearnedRef.current.size === 0) return;
    const start = dayjs(sessionStartRef.current);
    const end = dayjs();
    const durationMinutes = Math.max(1, Math.round(end.diff(start, 'minute')));
    const session: LearningSession = {
      date: dayjs().format('YYYY-MM-DD'),
      startTime: sessionStartRef.current,
      endTime: end.format('YYYY-MM-DD HH:mm:ss'),
      durationMinutes,
      termsLearned: termsLearnedRef.current.size,
      quizzesTaken: 0,
      quizzesCorrect: 0,
      course: pptTitle || '未分类',
    };
    addSession(session);
    sessionStartRef.current = null;
  }, [addSession, pptTitle]);
  saveSessionRef.current = saveSession;

  // Record session when changing slides or unmounting
  const handleSlideChange = useCallback((newIdx: number) => {
    saveSession();
    setCurrentSlide(newIdx);
  }, [saveSession]);

  // Close popup when clicking elsewhere — use composedPath for scrollbar safety
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const path = e.composedPath();
      const isInsidePopup = path.some((el) => el instanceof Element && el.closest('.hover-popup'));
      if (!isInsidePopup) {
        setPopup((p) => ({ ...p, visible: false }));
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Parse current slide text into sentences with key terms
  const slideSentences = useMemo(() => {
    const text = slides[currentSlide]?.plainText || '';
    if (!text.trim()) return [];
    // Split by sentence-ending punctuation (Chinese + English)
    const raw = text.split(/(?<=[。！？.!?\n])\s*/).filter(s => s.trim().length > 0);
    return raw.map(s => {
      const trimmed = s.trim();
      // Extract potential key terms from this sentence
      const terms = (trimmed.match(/[a-zA-Z]{3,}(?:'s)?|[一-鿿]{2,6}(?=[一-鿿]|[\s，。；：])/g) || [])
        .map(t => t.replace(/[^a-zA-Z一-鿿]/g, ''))
        .filter(t => t.length >= 2)
        .filter((t, i, arr) => arr.indexOf(t) === i)
        .slice(0, 8);
      const termDefs = terms.map(t => ({
        term: t,
        definition: dictionary.find(d => d.term.toLowerCase() === t.toLowerCase())?.definition || '',
      }));
      return { text: trimmed, keyTerms: termDefs };
    });
  }, [slides, currentSlide, dictionary]);

  // Collect unique important words from current slide for hover tags
  const slideWords = slides[currentSlide]?.elements
    .flatMap(el => el.text.split(/[\s,，。；;：:、！!?？()（）\[\]【】]+/))
    .map(w => w.replace(/^[^a-zA-Z一-鿿0-9]+|[^a-zA-Z一-鿿0-9]+$/g, ''))
    .filter(w => w.length >= 2)
    .filter((w, i, arr) => arr.indexOf(w) === i)
    .slice(0, 40) || [];

  if (!hasApiKey) {
    return (
      <div style={{ maxWidth: 700, margin: '100px auto', textAlign: 'center' }}>
        <Empty description={
          <div>
            <Title level={4}>请先配置 API Key</Title>
            <Text type="secondary">在「设置」页面配置 DeepSeek 或通义千问的 API Key 后，才能使用 PPT 悬停释义功能</Text>
          </div>
        }>
          <Button type="primary" onClick={openSettings}>前往设置</Button>
        </Empty>
      </div>
    );
  }

  return (
    <div className="ppt-viewer">
      {slides.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <Upload.Dragger accept=".pptx" showUploadList={false} beforeUpload={handleFile}>
            <p style={{ fontSize: 48, marginBottom: 12 }}>📄</p>
            <Title level={4}>点击或拖拽上传 PPTX 文件</Title>
            <Text type="secondary">仅支持 .pptx 格式，悬停任意词语即可查看解释</Text>
          </Upload.Dragger>
        </Card>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <Title level={4} style={{ margin: 0 }}>{pptTitle || 'PPT 阅读'}</Title>
              <Space size={8}>
                <Text type="secondary">第 {currentSlide + 1} / {slides.length} 页</Text>
                {renderStatus === 'ok' && <Tag color="success" style={{ fontSize: 11, margin: 0 }}>渲染正常</Tag>}
                {renderStatus === 'error' && <Tag color="error" style={{ fontSize: 11, margin: 0 }}>渲染异常</Tag>}
              </Space>
            </div>
            <Space>
              <Tooltip title={sidebarOpen ? '收起侧栏' : '打开侧栏'}>
                <Button size="small" icon={<FileTextOutlined />} type={sidebarOpen ? 'primary' : 'default'} onClick={() => setSidebarOpen(!sidebarOpen)} />
              </Tooltip>
              <Button icon={<LeftOutlined />} onClick={() => handleSlideChange(Math.max(0, currentSlide - 1))} disabled={currentSlide === 0}>上一页</Button>
              <Button icon={<RightOutlined />} onClick={() => handleSlideChange(Math.min(slides.length - 1, currentSlide + 1))} disabled={currentSlide === slides.length - 1}>下一页</Button>
              <Button icon={<UploadOutlined />} onClick={() => {
                saveSession();
                setSlides([]);
                setPptTitle('');
                setCanvasReady(false);
                if (viewerRef.current) { viewerRef.current.destroy(); viewerRef.current = null; }
              }}>更换PPT</Button>
            </Space>
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {/* pptxviewjs Canvas — preserves original PPT formatting */}
              <Card className="ppt-slide" loading={loading} style={{ overflow: 'auto', textAlign: 'center', padding: canvasReady ? 0 : 24, minHeight: 300 }}>
                {canvasReady ? (
                  <div ref={canvasContainerRef} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
                    <canvas ref={canvasRef} style={{ display: 'block' }} />
                  </div>
                ) : (
                  <Spin />
                )}
              </Card>

              {/* Interactive word tags for hover-to-explain */}
              <Collapse
                ghost
                defaultActiveKey={['text']}
                style={{ marginTop: 12 }}
                items={[{
                  key: 'text',
                  label: (
                    <Space size={4}>
                      <FileTextOutlined />
                      <Text type="secondary" style={{ fontSize: 13 }}>悬停查看解释（延迟 {hoverDelay}ms）</Text>
                    </Space>
                  ),
                  children: (
                    <Card size="small" style={{ background: '#fafafa' }}>
                      {slideWords.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {slideWords.map((word, i) => (
                            <Tag
                              key={i}
                              className="ppt-word"
                              style={{ cursor: 'pointer', fontSize: 13, padding: '2px 8px', margin: 0 }}
                              onMouseEnter={(e) => handleWordHover(word, e)}
                              onMouseLeave={() => { if (hoverTimer.current) clearTimeout(hoverTimer.current); }}
                            >
                              {word}
                            </Tag>
                          ))}
                        </div>
                      ) : (
                        <Text type="secondary" style={{ fontSize: 12 }}>本页未检测到可悬停的词语</Text>
                      )}
                    </Card>
                  ),
                }]}
              />
            </div>

            {/* Sidebar: sentence annotations with key terms (collapsible) */}
            {sidebarOpen && slideSentences.length > 0 && (
              <Card
                title={<Space><FileTextOutlined /><Text style={{ fontSize: 14 }}>本页文本</Text></Space>}
                size="small"
                style={{ width: 300, flexShrink: 0, maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }}
                extra={<Button size="small" type="text" onClick={() => setSidebarOpen(false)}>✕</Button>}
              >
                {slideSentences.map((sent, si) => (
                  <div key={si} style={{ marginBottom: 12, paddingBottom: 8, borderBottom: '1px dashed #e8e8e8' }}>
                    <div style={{ fontSize: 13, lineHeight: 1.7, color: '#333', borderBottom: '1px dashed #1677ff', paddingBottom: 3, marginBottom: 4 }}>
                      {sent.text}
                    </div>
                    {sent.keyTerms.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                        {sent.keyTerms.map((kt, ti) => (
                          <Tooltip key={ti} title={kt.definition || '点击查询'}>
                            <Tag
                              style={{ cursor: kt.definition ? 'default' : 'pointer', fontSize: 11, margin: 0, lineHeight: '18px' }}
                              color={kt.definition ? 'blue' : 'default'}
                              onClick={(e) => { if (!kt.definition) handleWordHover(kt.term, e as any); }}
                            >
                              {kt.term}
                            </Tag>
                          </Tooltip>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </Card>
            )}
          </div>
        </>
      )}

      {/* Floating Popup with Markdown rendering */}
      {popup.visible && (
        <div className="hover-popup visible" style={{
          left: Math.min(popup.x + 10, window.innerWidth - 360),
          top: Math.min(popup.y + 10, window.innerHeight - 380),
        }}>
          <div className="header">
            <span className="popup-term">{popup.term}</span>
            <div style={{ display: 'flex', gap: 4 }}>
              <Tag color="blue" style={{ cursor: 'pointer', fontSize: 11, margin: 0 }}
                onClick={() => {
                  if (!dictionary.find((d) => d.term === popup.term)) {
                    const entry: DictEntry = {
                      id: Date.now().toString(), term: popup.term, definition: popup.content,
                      context: slides[currentSlide]?.plainText || '', course: pptTitle || '未分类',
                      createdAt: dayjs().format('YYYY-MM-DD HH:mm'), timesReviewed: 1, quizCorrect: 0, quizWrong: 0,
                    };
                    addDictEntry(entry);
                    termsLearnedRef.current.add(popup.term.toLowerCase());
                    addXP(10);
                    message.success('已加入词典');
                  } else {
                    message.info('已在词典中');
                  }
                }}
              >
                <BookOutlined /> 词典
              </Tag>
            </div>
          </div>
          <div className="body">
            {popup.loading ? (
              <Spin size="small" />
            ) : (
              <div className="popup-markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {popup.content}
                </ReactMarkdown>
              </div>
            )}
          </div>
          <div className="ask-input">
            <Input size="small" placeholder="继续追问..." value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              onPressEnter={handleAskFollowUp}
              disabled={popup.loading}
            />
            <Button size="small" type="primary" icon={<SendOutlined />} onClick={handleAskFollowUp} disabled={popup.loading || !followUp.trim()} />
          </div>
        </div>
      )}
    </div>
  );
}
