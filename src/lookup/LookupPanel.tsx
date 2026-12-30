import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Input, Spin } from 'antd';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Action, Lookup } from '../shared/contracts';

export default function LookupPanel({ view, act }: { view: Lookup; act: (a: Action) => void }) {
  const [question, setQuestion] = useState('');
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [view]);
  const { id, history, loading, saved, position } = view;
  const disabled = loading || !history.length;
  return <div className="hover-popup visible" style={{
    left: Math.max(0, Math.min(position.x + 10, window.innerWidth - 360)),
    top: Math.max(0, Math.min(position.y + 10, window.innerHeight - 380)),
  }}>
    <div className="header">
      <span className="popup-term">{view.term}</span>
      <Button size="small" disabled={disabled || saved} onClick={() => act({ id, kind: 'collect' })}>
        {saved ? '已收录' : '收录'}
      </Button>
      <Button type="text" aria-label="关闭释义" onClick={() => act({ id, kind: 'close' })}>×</Button>
    </div>
    <div className="body" ref={body}>
      {history.map((m, i) => m.role === 'user' ? <strong key={i}>{m.content}</strong> :
        <ReactMarkdown key={i} remarkPlugins={[remarkGfm]} disallowedElements={['img','a']} unwrapDisallowed>
          {m.content}
        </ReactMarkdown>)}
      {loading && <Spin size="small" />}
      {view.error && <Alert type="error" message={view.error} />}
    </div>
    <form className="ask-input" onSubmit={e => {
      e.preventDefault();
      if (disabled || !question.trim()) return;
      act({ id, kind: 'ask', question });
      setQuestion('');
    }}>
      <Input placeholder="继续追问" value={question} disabled={disabled} onChange={e => setQuestion(e.target.value)} />
      <Button htmlType="submit" disabled={disabled || !question.trim()}>追问</Button>
    </form>
  </div>;
}
