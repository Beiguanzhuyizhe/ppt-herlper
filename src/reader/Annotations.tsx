import { useMemo, type MouseEvent } from 'react';
import { Button, Card, Space, Tag, Tooltip, Typography } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import { useStore } from '../store/useStore';
import { findTerm } from '../learning/dictionary';
import { candidates, sentences } from './words';

const { Text } = Typography;
type Props = {
  text: string; course: string; onClose(): void;
  handleWordHover(term: string, event: MouseEvent): void;
};
export default function Annotations({ text, course, onClose, handleWordHover }: Props) {
  const dictionary = useStore(s => s.dictionary);
  const slideSentences = useMemo(() => sentences(text).map(line => ({
    text: line, keyTerms: candidates(line, 8).map(term => ({
      term, definition: findTerm(dictionary, term, course)?.definition ?? '',
    })),
  })), [text, dictionary, course]);
  return (
    <Card
      title={<Space><FileTextOutlined /><Text style={{ fontSize: 14 }}>本页文本</Text></Space>}
      size="small"
      style={{ width: 300, flexShrink: 0, maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }}
      extra={<Button size="small" type="text" onClick={onClose}>✕</Button>}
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
                    onClick={(e) => { handleWordHover(kt.term, e); }}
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
  );
}
