import { Card, Space, Tabs, Tag, Typography } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, HistoryOutlined } from '@ant-design/icons';
import type { DictEntry, QuizRecord } from '../learning/data';

const { Text } = Typography;
type Props = { entries: DictEntry[]; history: QuizRecord[] };

export default function QuizHistory({ entries, history }: Props) {
  const byId = new Map(entries.map(e => [e.id, e.term]));
  function tab(correct: boolean) {
    const records = history.filter(q => q.userAnswer !== null && (q.userAnswer === q.correctAnswer) === correct).reverse();
    return {
      key: correct ? 'correct' : 'wrong',
      label: `${correct ? '做对' : '做错'} (${records.length})`,
      children: <div style={{ maxHeight: 300, overflowY: 'auto' }}>
        {records.map(record => <div key={record.id} style={{ padding: '8px 0', borderBottom: '1px solid #eee' }}>
          <Text strong style={{ display: 'block' }}>{record.question}</Text>
          <Tag>{record.termId ? byId.get(record.termId) ?? '词条已删除' : '未关联'}</Tag>
          <Space wrap>
            {!correct && record.userAnswer !== null && <Text type="danger">
              <CloseCircleFilled /> 你的答案　{record.options[record.userAnswer]}
            </Text>}
            <Text type="success"><CheckCircleFilled /> 正确答案　{record.options[record.correctAnswer]}</Text>
            <Text type="secondary">{record.date}</Text>
          </Space>
        </div>)}
      </div>,
    };
  }
  return <Card size="small" style={{ marginTop: 20 }} title={<Space><HistoryOutlined />错题本</Space>}>
    <Tabs items={[tab(false), tab(true)]} />
  </Card>;
}
