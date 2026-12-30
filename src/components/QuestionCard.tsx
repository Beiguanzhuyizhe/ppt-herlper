import { Card, Radio, Space, Typography } from 'antd';
import { CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons';
import type { Item } from '../learning/quiz';

type Props = { item: Item; number: number; onAnswer(index: number): void };

function feedback(item: Item, index: number) {
  if (!item.answered) return;
  if (index === item.correctIndex) return { background: '#f6ffed', borderColor: '#52c41a' };
  if (index === item.selectedIndex) return { background: '#fff2f0', borderColor: '#ff4d4f' };
}

export default function QuestionCard({ item, number, onAnswer }: Props) {
  const mark = item.selectedIndex === item.correctIndex
    ? <CheckCircleFilled style={{ color: '#52c41a', fontSize: 18 }} />
    : <CloseCircleFilled style={{ color: '#ff4d4f', fontSize: 18 }} />;
  return <Card size="small" style={{ marginBottom: 12 }} title={`第 ${number} 题`} extra={item.answered && mark}>
    <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>{item.question}</Typography.Text>
    <Radio.Group value={item.selectedIndex} onChange={e => onAnswer(e.target.value)}
      disabled={item.answered} style={{ width: '100%' }}>
      <Space direction="vertical" style={{ width: '100%' }}>
        {item.options.map((option, index) => (
          <Radio key={index} value={index} style={{
            display: 'flex', padding: '6px 12px', border: '1px solid #d9d9d9', borderRadius: 6,
            width: '100%', overflowWrap: 'anywhere', ...feedback(item, index),
          }}>
            {option}
          </Radio>
        ))}
      </Space>
    </Radio.Group>
  </Card>;
}
