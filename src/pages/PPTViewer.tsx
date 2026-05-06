import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Button, Card, Typography, Spin, Space, Tag, Input, message, Tooltip, Empty, Alert } from 'antd';
import { UploadOutlined, LeftOutlined, RightOutlined, BookOutlined, SendOutlined } from '@ant-design/icons';
import { parsePPTX, ParsedSlide } from '../services/pptParser';
import { explainTerm, askFollowUp } from '../services/api';
import { useStore, DictEntry } from '../store/useStore';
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

export default function PPTViewer() {
  const apiKey = useStore((s) => s.apiKey);
  const apiProvider = useStore((s) => s.apiProvider);
  const apiBaseUrl = useStore((s) => s.apiBaseUrl);
  const modelName = useStore((s) => s.modelName);
  const personality = useStore((s) => s.personality);
  const addDictEntry = useStore((s) => s.addDictEntry);
  const dictionary = useStore((s) => s.dictionary);
  const addXP = useStore((s) => s.addXP);
  const hoverDelay = useStore((s) => s.hoverDelay);

  const [slides, setSlides] = useState<ParsedSlide[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [pptTitle, setPptTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [popup, setPopup] = useState<PopupState>({ visible: false, term: '', x: 0, y: 0, loading: false, content: '', history: [] });
  const [followUp, setFollowUp] = useState('');
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasApiKey = !!apiKey;

  const handleFile = useCallback(async (file: File) => {
    setLoading(true);
    try {
      const result = await parsePPTX(file);
      setSlides(result.slides);
      setPptTitle(result.title);
      setCurrentSlide(0);
      message.success(`已加载 ${result.slides.length} 页幻灯片`);
    } catch (e) {
      message.error('PPT 解析失败：' + (e as Error).message);
    }
    setLoading(false);
    return false;
  }, []);

  const handleWordHover = useCallback((word: string, e: React.MouseEvent) => {
    if (!hasApiKey) return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);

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

  // Close popup on scroll
  useEffect(() => {
    const close = () => setPopup((p) => ({ ...p, visible: false }));
    window.addEventListener('scroll', close, true);
    return () => window.removeEventListener('scroll', close, true);
  }, []);

  if (!hasApiKey) {
    return (
      <div style={{ maxWidth: 700, margin: '100px auto', textAlign: 'center' }}>
        <Empty description={
          <div>
            <Title level={4}>请先配置 API Key</Title>
            <Text type="secondary">在「设置」页面配置 DeepSeek 或通义千问的 API Key 后，才能使用 PPT 悬停释义功能</Text>
          </div>
        }>
          <Button type="primary" onClick={() => window.location.hash = '#settings'}>前往设置</Button>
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
              <Text type="secondary">第 {currentSlide + 1} / {slides.length} 页</Text>
            </div>
            <Space>
              <Button icon={<LeftOutlined />} onClick={() => setCurrentSlide(Math.max(0, currentSlide - 1))} disabled={currentSlide === 0}>上一页</Button>
              <Button icon={<RightOutlined />} onClick={() => setCurrentSlide(Math.min(slides.length - 1, currentSlide + 1))} disabled={currentSlide === slides.length - 1}>下一页</Button>
              <Button icon={<UploadOutlined />} onClick={() => { setSlides([]); setPptTitle(''); }}>更换PPT</Button>
            </Space>
          </div>

          <Card className="ppt-slide" loading={loading}>
            <div style={{ fontSize: 14, lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
              {slides[currentSlide]?.elements.map((el, i) => (
                <span key={i}>
                  {el.text.split(/(\s+)/).map((word, j) => {
                    // Only make long words hoverable
                    const clean = word.replace(/[^a-zA-Z一-鿿0-9]/g, '');
                    if (clean.length >= 2) {
                      return (
                        <span key={j} className="ppt-word"
                          onMouseEnter={(e) => handleWordHover(clean, e)}
                          onMouseLeave={() => { if (hoverTimer.current) clearTimeout(hoverTimer.current); }}
                        >
                          {word}
                        </span>
                      );
                    }
                    return <span key={j}>{word}</span>;
                  })}
                  <br />
                </span>
              ))}
            </div>
          </Card>

          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              悬停在任意词语上查看解释（延迟 {hoverDelay}ms）
            </Text>
          </div>
        </>
      )}

      {/* Floating Popup */}
      {popup.visible && (
        <div className="hover-popup visible" style={{ left: Math.min(popup.x + 10, window.innerWidth - 330), top: Math.min(popup.y + 10, window.innerHeight - 350) }}>
          <div className="header">
            <span>{popup.term}</span>
            <Tag color="blue" style={{ cursor: 'pointer', fontSize: 11 }}
              onClick={() => {
                if (!dictionary.find((d) => d.term === popup.term)) {
                  const entry: DictEntry = {
                    id: Date.now().toString(), term: popup.term, definition: popup.content,
                    context: slides[currentSlide]?.plainText || '', course: pptTitle || '未分类',
                    createdAt: dayjs().format('YYYY-MM-DD HH:mm'), timesReviewed: 1, quizCorrect: 0, quizWrong: 0,
                  };
                  addDictEntry(entry);
                  message.success('已加入词典');
                } else {
                  message.info('已在词典中');
                }
              }}
            >
              加入词典
            </Tag>
          </div>
          <div className="body">
            {popup.loading ? <Spin size="small" /> : <Text style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{popup.content}</Text>}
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
