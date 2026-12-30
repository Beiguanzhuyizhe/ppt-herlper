import { rules } from '../learning/data';
import QuestionCard from '../components/QuestionCard';
import QuizHistory from '../components/QuizHistory';
import { useState, useEffect, useRef } from 'react';
import { buildQuiz, type Item } from '../learning/quiz';
import { useToday } from '../store/useToday';
import { Card, Button, Typography, Space, Alert, Progress, Empty, Tag, message, Spin } from 'antd';
import { ReloadOutlined, TrophyOutlined } from '@ant-design/icons';
import { useStore } from '../store/useStore';
import { generateQuiz } from '../services/api';
import CatCompanion from '../components/CatCompanion';

const { Text, Title } = Typography;

export default function QuizPage({ openSettings }: { openSettings: () => void }) {
  const apiKey = useStore((s) => s.apiKey);
  const dictionary = useStore((s) => s.dictionary);
  const submit = useStore(s => s.submit);
  const quizHistory = useStore((s) => s.quizHistory);
  const totalXP = useStore((s) => s.totalXP);

  const [quizzes, setQuizzes] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);

  const { todayStats: { quizzesCorrect: todayCorrect, quizzesTotal: todayTotal } } = useToday();
  const [error, setError] = useState('');
  const pending = useRef<AbortController>();
  useEffect(() => () => pending.current?.abort(), []);

  async function startQuiz() {
    if (!dictionary.length) { message.warning('词典为空，请先添加词条'); return; }
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setStarted(true);
    setError('');
    setQuizzes([]);
    try {
      const { items, error } = await buildQuiz(dictionary, generateQuiz, controller.signal);
      if (controller.signal.aborted) return;
      setQuizzes(items);
      setStarted(items.length > 0);
      setError(error);
    } catch {
      if (!controller.signal.aborted) {
        setError('生成题目失败，请重试');
        setStarted(false);
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function handleAnswer(index: number, option: number) {
    const item = quizzes[index];
    if (!submit(item, option)) return;
    setQuizzes(previous => previous.map(q => q.id === item.id ? { ...q, selectedIndex: option, answered: true } : q));
    if (option === item.correctIndex) message.success(`回答正确！+${rules.correct} XP`);
    else message.info(`回答错误，正确答案是 ${item.options[item.correctIndex]}`);
  }

  const allAnswered = quizzes.length > 0 && quizzes.every((q) => q.answered);
  const correctCount = quizzes.filter((q) => q.selectedIndex === q.correctIndex).length;

  const passed = correctCount / Math.max(quizzes.length, 1) >= 0.6;

  if (!apiKey.trim()) {
    return (
      <div style={{ maxWidth: 700, margin: '100px auto', textAlign: 'center' }}>
        <Empty description="请先在设置中配置 API Key">
          <Button type="primary" onClick={openSettings}>前往设置</Button>
        </Empty>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>每日测验</Title>
          <Text type="secondary">巩固所学知识</Text>
        </div>
        <Space>
          <Tag icon={<TrophyOutlined />} color="gold">今日 {todayCorrect}/{todayTotal}</Tag>
          <Tag color="purple">总 XP: {totalXP}</Tag>
        </Space>
      </div>

      {error && <Alert showIcon style={{ marginBottom: 12 }} type="warning"
        message={`生成 ${quizzes.length}/${rules.quizSize} 题。${error}`}
        action={<Button onClick={startQuiz}>重新生成</Button>} />}
      {!started ? (
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📝</div>
          <Title level={4}>准备好了吗？</Title>
          <Text type="secondary" style={{ display: 'block', marginBottom: 20 }}>
            将根据词典中的词条生成 {rules.quizSize} 道选择题，答对可获得经验值！
          </Text>
          <Button type="primary" size="large" onClick={startQuiz} loading={loading}>
            开始测验
          </Button>
          {dictionary.length === 0 && (
            <Alert message="词典为空，请先在 PPT 阅读中学习词条" type="warning" showIcon style={{ marginTop: 16, maxWidth: 400, margin: '16px auto 0' }} />
          )}
        </Card>
      ) : loading ? (
        <Card style={{ textAlign: 'center', padding: 60 }}>
          <Spin size="large" />
          <div style={{ marginTop: 16 }}>正在生成题目...</div>
        </Card>
      ) : (
        <>
          {quizzes.map((quiz, i) => (
            <QuestionCard key={quiz.id} item={quiz} number={i + 1} onAnswer={answer => handleAnswer(i, answer)} />
          ))}

          {allAnswered && (
            <Card style={{ textAlign: 'center', marginTop: 16 }}>
              <Title level={4}>
                得分：{correctCount} / {quizzes.length}
              </Title>
              <Progress percent={Math.round((correctCount / quizzes.length) * 100)} status={passed ? 'success' : 'exception'} />
              <Alert
                message={correctCount === quizzes.length ? '全部正确！太棒了！' : passed ? '不错，继续加油！' : '需要多复习一下哦'}
                type={passed ? 'success' : 'warning'}
                showIcon
                style={{ marginTop: 12, marginBottom: 12 }}
              />
              <Button icon={<ReloadOutlined />} onClick={startQuiz} loading={loading}>再来一次</Button>
            </Card>
          )}
        </>
      )}

      {quizHistory.length > 0 && <QuizHistory entries={dictionary} history={quizHistory} />}

      <CatCompanion />
    </div>
  );
}
