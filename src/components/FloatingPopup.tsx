import React, { useState, useEffect, useRef } from 'react';
import { Spin, Button, Input, Tag, message } from 'antd';
import { SendOutlined, CloseOutlined, BookOutlined } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { explainTerm, askFollowUp } from '../services/api';
import { useStore, DictEntry } from '../store/useStore';
import dayjs from 'dayjs';

/** Convert basic markdown to HTML for the system popup */
function markdownToHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/```(\w*)\n?([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/~~([^~]+)~~/g, '<s>$1</s>')
    .replace(/\n/g, '<br>');
}

interface FloatingPopupProps {
  text: string;
  position: { x: number; y: number };
  onClose: () => void;
}

/** Extract a short keyword from pasted text for dictionary storage */
function extractTerm(text: string): string {
  const trimmed = text.trim();
  // If it's already short, use as-is
  if (trimmed.length <= 40) return trimmed;
  // Take the first sentence or line
  const match = trimmed.match(/^[^，。；\n]+/);
  if (match && match[0].length <= 40) return match[0];
  // Fallback: first 40 chars
  return trimmed.substring(0, 40) + '…';
}

export default function FloatingPopup({ text, position, onClose }: FloatingPopupProps) {
  const apiKey = useStore((s) => s.apiKey);
  const apiProvider = useStore((s) => s.apiProvider);
  const apiBaseUrl = useStore((s) => s.apiBaseUrl);
  const modelName = useStore((s) => s.modelName);
  const personality = useStore((s) => s.personality);
  const addDictEntry = useStore((s) => s.addDictEntry);
  const addXP = useStore((s) => s.addXP);
  const addSession = useStore((s) => s.addSession);
  const dictionary = useStore((s) => s.dictionary);
  const clipboardMode = useStore((s) => s.clipboardMode);

  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [history, setHistory] = useState<{ role: string; content: string }[]>([]);
  const [followUp, setFollowUp] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);

  const shortTerm = extractTerm(text);
  const popupStartRef = useRef(Date.now());
  const addedToDictRef = useRef(false);

  // Record learning session when popup closes (via cleanup on unmount)
  useEffect(() => {
    const startTime = popupStartRef.current;
    return () => {
      const elapsedMs = Date.now() - startTime;
      if (elapsedMs >= 3000) {
        const durationMinutes = Math.max(1, Math.round(elapsedMs / 60000));
        addSession({
          date: dayjs().format('YYYY-MM-DD'),
          startTime: dayjs(startTime).format('HH:mm'),
          endTime: dayjs().format('HH:mm'),
          durationMinutes,
          termsLearned: addedToDictRef.current ? 1 : 0,
          quizzesTaken: 0,
          quizzesCorrect: 0,
          course: '剪贴板',
        });
      }
    };
  }, [addSession]);

  useEffect(() => {
    const context = '';
    explainTerm(text, context, apiKey, apiProvider, modelName, personality, apiBaseUrl || undefined)
      .then((result) => {
        setContent(result);
        setHistory([{ role: 'assistant', content: result }]);
        setLoading(false);

        // Show system-level always-on-top popup with API config for follow-up
        try {
          const html = markdownToHtml(result);
          if (window.electronAPI?.showSystemPopup) {
            window.electronAPI.showSystemPopup({
              term: shortTerm,
              contentHtml: html,
              apiConfig: { apiKey, provider: apiProvider, model: modelName, baseUrl: apiBaseUrl },
            });
          }
        } catch { /* popup is best-effort */ }

        // When clipboardMode is on, close the in-app popup (only keep system popup)
        if (clipboardMode) {
          onClose();
        }
      })
      .catch((err) => {
        setContent('获取解释失败：' + err.message);
        setLoading(false);
      });
  }, [text]);

  const handleAddToDict = () => {
    // Check by extracted short term to avoid duplicates
    if (dictionary.find((d) => d.term.toLowerCase() === shortTerm.toLowerCase())) {
      message.info('已在词典中');
      return;
    }
    const entry: DictEntry = {
      id: Date.now().toString(),
      term: shortTerm,
      definition: content,
      context: text, // store the original full text as context
      course: '剪贴板',
      createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
      timesReviewed: 1,
      quizCorrect: 0,
      quizWrong: 0,
    };
    addDictEntry(entry);
    addXP(10);
    addedToDictRef.current = true;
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

  const left = Math.min(position.x + 10, window.innerWidth - 360);
  const top = Math.min(position.y + 10, window.innerHeight - 380);

  return (
    <div className="hover-popup visible" style={{ left, top }}>
      <div className="header">
        <span className="popup-term">{shortTerm}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <Tag color="blue" style={{ cursor: 'pointer', fontSize: 11, margin: 0 }} onClick={handleAddToDict}>
            <BookOutlined /> 词典
          </Tag>
          <CloseOutlined style={{ cursor: 'pointer', fontSize: 12 }} onClick={onClose} />
        </div>
      </div>
      <div className="body">
        {loading ? <Spin size="small" /> : (
          <div className="popup-markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {content}
            </ReactMarkdown>
          </div>
        )}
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
