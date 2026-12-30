import { useState, useRef, useEffect, useMemo, type MouseEvent as ReactMouse } from 'react';
import { Upload, Button, Card, Typography, Spin, Space, Tag, Tooltip, Empty, Alert, Input, Collapse } from 'antd';
import { UploadOutlined, LeftOutlined, RightOutlined, FileTextOutlined } from '@ant-design/icons';
import { useDeck } from '../reader/useDeck';
import PageCanvas from '../reader/PageCanvas';
import Annotations from '../reader/Annotations';
import { candidates } from '../reader/words';
import { useStore } from '../store/useStore';
import { useReading } from '../services/learningStats';
import { useLookup } from '../lookup/useLookup';
import LookupPanel from '../lookup/LookupPanel';

const { Text, Title } = Typography;

export default function PPTViewer({ openSettings }: { openSettings: () => void }) {
  const hasApiKey = useStore(s => !!s.apiKey.trim());
  const hoverDelay = useStore(s => s.hoverDelay);
  const { deck, index: currentSlide, setIndex, select: handleFile, close, error, loading } = useDeck();
  const slides = deck?.slides ?? [];
  const pptTitle = deck?.title ?? '';
  const [courseName, setCourseName] = useState('');
  const course = courseName || pptTitle;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>();
  const { session, view } = useLookup();
  const page = deck ? deck.documentId + '/' + currentSlide : '';
  const pageText = slides[currentSlide]?.plainText ?? '';
  const slideWords = useMemo(() => candidates(pageText), [pageText]);
  const markAddition = useReading(course, page);

  function dismiss() {
    clearTimeout(hoverTimer.current);
    session.close();
  }
  function handleSlideChange(index: number) {
    dismiss();
    setIndex(index);
  }
  function handleWordHover(term: string, event: ReactMouse) {
    dismiss();
    const position = { x: event.clientX, y: event.clientY };
    hoverTimer.current = setTimeout(async () => {
      if (document.hidden) return;
      const result = await session.start({
        term, position, source: 'ppt', course, context: pageText,
        documentName: deck?.documentName, slidePath: slides[currentSlide]?.path,
      });
      if (result === 'created') markAddition();
    }, hoverDelay);
  }
  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (!(event.target instanceof Element && event.target.closest('.hover-popup'))) dismiss();
    };
    const onVisibility = () => { if (document.hidden) dismiss(); };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('mousedown', outside);
    return () => {
      clearTimeout(hoverTimer.current);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('mousedown', outside);
    };
  }, [session]);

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
      {!deck ? (
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          {error && <Alert type="error" message={error} />}
          {loading && <Spin />}
          <Upload.Dragger accept=".pptx" showUploadList={false} beforeUpload={handleFile}>
            <p style={{ fontSize: 48, marginBottom: 12 }}>📄</p>
            <Title level={4}>点击或拖拽上传 PPTX 文件</Title>
            <Text type="secondary">仅支持 .pptx 格式，悬停页面下方的词语标签即可查看解释</Text>
          </Upload.Dragger>
        </Card>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <Title level={4} style={{ margin: 0 }}>{pptTitle || 'PPT 阅读'}</Title>
              <Space size={8}>
                <Text type="secondary">第 {currentSlide + 1} / {slides.length} 页</Text>
                <Input size="small" aria-label="课件所属课程" prefix="课程" style={{ width: 190 }}
                  key={deck.documentId} defaultValue={course} onBlur={e => {
                    dismiss();
                    setCourseName(e.target.value.trim());
                    e.target.value = e.target.value.trim() || pptTitle;
                  }} onPressEnter={e => e.currentTarget.blur()} />
              </Space>
            </div>
            <Space>
              <Tooltip title={sidebarOpen ? '收起侧栏' : '打开侧栏'}>
                <Button size="small" icon={<FileTextOutlined />} type={sidebarOpen ? 'primary' : 'default'} onClick={() => setSidebarOpen(!sidebarOpen)} />
              </Tooltip>
              <Button icon={<LeftOutlined />} onClick={() => handleSlideChange(Math.max(0, currentSlide - 1))} disabled={currentSlide === 0}>上一页</Button>
              <Button icon={<RightOutlined />} onClick={() => handleSlideChange(Math.min(slides.length - 1, currentSlide + 1))} disabled={currentSlide === slides.length - 1}>下一页</Button>
              <Button icon={<UploadOutlined />} onClick={() => {
                dismiss();
                setCourseName('');
                close();
              }}>更换PPT</Button>
            </Space>
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {/* pptxviewjs Canvas — preserves original PPT formatting */}
              <Card className="ppt-slide">
                <PageCanvas key={deck.documentId + currentSlide} deck={deck} index={currentSlide} />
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

            {sidebarOpen && <Annotations course={course} text={pageText}
              handleWordHover={handleWordHover} onClose={() => setSidebarOpen(false)} />}
          </div>
        </>
      )}
      {view && <LookupPanel key={view.id} view={view} act={session.act} />}
    </div>
  );
}
