import React, { useState, useEffect, useRef } from 'react';
import { Spin, Button, Input, Tag, message } from 'antd';
import { SendOutlined, CloseOutlined, BookOutlined } from '@ant-design/icons';
import { explainTerm, askFollowUp } from '../services/api';
import { useStore, DictEntry } from '../store/useStore';
import dayjs from 'dayjs';

interface FloatingPopupProps {
  text: string;
  position: { x: number; y: number };
  onClose: () => void;
}

export default function FloatingPopup({ text, position, onClose }: FloatingPopupProps) {
  const apiKey = useStore((s) => s.apiKey);
  const apiProvider = useStore((s) => s.apiProvider);
  const apiBaseUrl = useStore((s) => s.apiBaseUrl);
  const modelName = useStore((s) => s.modelName);
  const personality = useStore((s) => s.personality);
  const addDictEntry = useStore((s) => s.addDictEntry);
  const addXP = useStore((s) => s.addXP);
  const dictionary = useStore((s) => s.dictionary);

  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [history, setHistory] = useState<{ role: string; content: string }[]>([]);
  const [followUp, setFollowUp] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);

  useEffect(() => {
    const context = '';
    explainTerm(text, context, apiKey, apiProvider, modelName, personality, apiBaseUrl || undefined)
      .then((result) => {
        setContent(result);
        setHistory([{ role: 'assistant', content: result }]);
        setLoading(false);
      })
      .catch((err) => {
        setContent('获取解释失败：' + err.message);
        setLoading(false);
      });
  }, [text]);

  const handleAddToDict = () => {
    if (dictionary.find((d) => d.term.toLowerCase() === text.toLowerCase())) {
      message.info('已在词典中');
      return;
    }
    const entry: DictEntry = {
      id: Date.now().toString(),
      term: text,
      definition: content,
      context: '',
      course: '剪贴板',
      createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
      timesReviewed: 1,
      quizCorrect: 0,
      quizWrong: 0,
    };
    addDictEntry(entry);
    addXP(10);
    message.success('已加入词典');
  };

  const handleAsk = async () => {
    if (!followUp.trim() || followUpLoading) return;
    setFollowUpLoading(true);
    try {
      const answer = await askFollowUp(followUp, text, history, apiKey, apiProvider, modelName, apiBaseUrl || undefined);
      setContent(answer);
      setHistory([...history, { role: 'user', content: followUp }, { role: 'assistant', content: answer }]);
      setFollowUp('');
    } catch (err) {
      message.error('请求失败');
    }
    setFollowUpLoading(false);
  };

  const left = Math.min(position.x + 10, window.innerWidth - 340);
  const top = Math.min(position.y + 10, window.innerHeight - 320);

  return (
    <div className="hover-popup visible" style={{ left, top }}>
      <div className="header">
        <span style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <Tag color="blue" style={{ cursor: 'pointer', fontSize: 11, margin: 0 }} onClick={handleAddToDict}>
            <BookOutlined /> 词典
          </Tag>
          <CloseOutlined style={{ cursor: 'pointer', fontSize: 12 }} onClick={onClose} />
        </div>
      </div>
      <div className="body">
        {loading ? <Spin size="small" /> : <span style={{ whiteSpace: 'pre-wrap' }}>{content}</span>}
      </div>
      <div className="ask-input">
        <Input size="small" placeholder="继续追问..." value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          onPressEnter={handleAsk}
          disabled={loading || followUpLoading}
        />
        <Button size="small" type="primary" icon={<SendOutlined />} onClick={handleAsk}
          disabled={loading || followUpLoading || !followUp.trim()} />
      </div>
    </div>
  );
}
