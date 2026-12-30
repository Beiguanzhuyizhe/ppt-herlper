import { useEffect, useRef, useState } from 'react';
import { Alert, Spin } from 'antd';
import type { Deck } from './deck';

export default function PageCanvas({ deck, index }: { deck: Deck; index: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(deck.fallback);
  const [painting, setPainting] = useState(true);
  useEffect(() => {
    if (!canvas.current || deck.fallback) return;
    let current = true;
    void deck.render(index, canvas.current).then(() => {
      if (current) setPainting(false);
    }).catch(() => {
      if (current) setError('本页绘制失败，已切换到文本阅读。');
    });
    return () => { current = false; };
  }, [deck, index]);

  if (error) return <>
    <Alert type="warning" message={error} />
    <p style={{ whiteSpace: 'pre-wrap', margin: 24 }}>{deck.slides[index].plainText || '这一页没有文本'}</p>
  </>;
  return <Spin spinning={painting} tip="正在绘制幻灯片">
    <canvas aria-label={`幻灯片 ${index+1}`} ref={canvas}
      style={{ display: 'block', width: '100%', maxWidth: 960, height: 'auto', margin: 'auto', visibility: painting ? 'hidden' : 'visible' }} />
  </Spin>;
}
