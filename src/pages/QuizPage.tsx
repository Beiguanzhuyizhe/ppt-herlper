import { useState, useEffect, useRef } from 'react';
import { buildQuiz, type Item } from '../learning/quiz';
import { useToday } from '../learning/useToday';
import { Card, Button, Typography, Space, Alert, Progress, Empty, Tag, message, Radio, Spin, Tooltip, Tabs } from 'antd';
import { ReloadOutlined, TrophyOutlined, CheckCircleFilled, CloseCircleFilled, HistoryOutlined } from '@ant-design/icons';
import { useStore } from '../store/useStore';
import { generateQuiz } from '../services/api';
import CatCompanion from '../components/CatCompanion';

const { Text, Title } = Typography;

export default function QuizPage({ openSettings }: { openSettings: () => void }) {
  const apiKey = useStore((s) => s.apiKey);
  const apiProvider = useStore((s) => s.apiProvider);
  const apiBaseUrl = useStore((s) => s.apiBaseUrl);
  const modelName = useStore((s) => s.modelName);
  const dictionary = useStore((s) => s.dictionary);
  const submit = useStore(s => s.submit);
  const quizHistory = useStore((s) => s.quizHistory);
  const totalXP = useStore((s) => s.totalXP);

  const [quizzes, setQuizzes] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);

  const { todayStats: { quizzesCorrect: todayCorrect, quizzesTotal: todayTotal } } = useToday();
  const wrongAnswers = quizHistory.filter(q => q.userAnswer !== null && q.userAnswer !== q.correctAnswer);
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
      const { items, error } = await buildQuiz(dictionary, (target, others, signal) =>
        generateQuiz(target, others, apiKey, apiProvider, modelName, apiBaseUrl, signal), controller.signal);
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
    if (option === item.correctIndex) message.success('回答正确！+15 XP');
    else message.info(`回答错误，正确答案是 ${item.options[item.correctIndex]}`);
  }

  const allAnswered = quizzes.length > 0 && quizzes.every((q) => q.answered);
  const correctCount = quizzes.filter((q) => q.selectedIndex === q.correctIndex).length;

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
        message={`生成 ${quizzes.length}/5 题。${error}`}
        action={<Button onClick={startQuiz}>重新生成</Button>} />}
      {!started ? (
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📝</div>
          <Title level={4}>准备好了吗？</Title>
          <Text type="secondary" style={{ display: 'block', marginBottom: 20 }}>
            将根据词典中的词条生成 5 道选择题，答对可获得经验值！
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
            <Card key={quiz.id} size="small" style={{ marginBottom: 12 }} title={`第 ${i + 1} 题`}
              extra={quiz.answered ? (
                quiz.selectedIndex === quiz.correctIndex
                  ? <CheckCircleFilled style={{ color: '#52c41a', fontSize: 18 }} />
                  : <CloseCircleFilled style={{ color: '#ff4d4f', fontSize: 18 }} />
              ) : null}
            >
              <Text style={{ fontSize: 14, fontWeight: 500, display: 'block', marginBottom: 12 }}>{quiz.question}</Text>
              <Radio.Group value={quiz.selectedIndex} onChange={(e) => handleAnswer(i, e.target.value)} disabled={quiz.answered}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {quiz.options.map((opt, j) => (
                    <Radio key={j} value={j} style={{
                      display: 'block',
                      padding: '6px 12px',
                      border: '1px solid #d9d9d9',
                      borderRadius: 6,
                      width: '100%',
                      background: quiz.answered && j === quiz.correctIndex ? '#f6ffed' :
                        quiz.answered && j === quiz.selectedIndex && j !== quiz.correctIndex ? '#fff2f0' : 'white',
                      borderColor: quiz.answered && j === quiz.correctIndex ? '#52c41a' :
                        quiz.answered && j === quiz.selectedIndex && j !== quiz.correctIndex ? '#ff4d4f' : '#d9d9d9',
                      overflow: 'hidden',
                    }}>
                      <span style={{
                        display: 'inline-block',
                        maxWidth: 520,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        verticalAlign: 'middle',
                      }}>
                        {opt}
                      </span>
                    </Radio>
                  ))}
                </Space>
              </Radio.Group>
            </Card>
          ))}

          {allAnswered && (
            <Card style={{ textAlign: 'center', marginTop: 16 }}>
              <Title level={4}>
                得分：{correctCount} / {quizzes.length}
              </Title>
              <Progress percent={Math.round((correctCount / quizzes.length) * 100)} status={correctCount / quizzes.length >= 0.6 ? 'success' : 'exception'} />
              <Alert
                message={correctCount === quizzes.length ? '全部正确！太棒了！' : correctCount / quizzes.length >= 0.6 ? '不错，继续加油！' : '需要多复习一下哦'}
                type={correctCount / quizzes.length >= 0.6 ? 'success' : 'warning'}
                showIcon
                style={{ marginTop: 12, marginBottom: 12 }}
              />
              <Button icon={<ReloadOutlined />} onClick={startQuiz} loading={loading}>再来一次</Button>
            </Card>
          )}
        </>
      )}

      {/* Error notebook: correct and wrong answers in separate tabs */}
      {quizHistory.length > 0 && (
        <Card size="small" style={{ marginTop: 20 }} title={
          <Space><HistoryOutlined /><span>错题本</span></Space>
        }>
          <Tabs
            items={[
              {
                key: 'wrong',
                label: <span>做错 ({wrongAnswers.length})</span>,
                children: (
                  <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                    {wrongAnswers.slice().reverse().map((record, i) => (
                      <div key={i} style={{
                        padding: '8px 0',
                        borderBottom: i < wrongAnswers.length - 1 ? '1px solid #f0f0f0' : 'none',
                      }}>
                        <Text style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 4 }}>{record.question}</Text>
                        <Tag>{record.termId ? dictionary.find(e => e.id === record.termId)?.term ?? '词条已删除' : '未关联'}</Tag>
                        <Space size={12} wrap>
                          <Text style={{ fontSize: 12, color: '#ff4d4f' }}>
                            <CloseCircleFilled /> 你的答案：{record.options[record.userAnswer!]}
                          </Text>
                          <Text style={{ fontSize: 12, color: '#52c41a' }}>
                            <CheckCircleFilled /> 正确答案：{record.options[record.correctAnswer]}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#bbb' }}>{record.date}</Text>
                        </Space>
                      </div>
                    ))}
                  </div>
                ),
              },
              {
                key: 'correct',
                label: <span>做对 ({quizHistory.filter(q => q.userAnswer !== null && q.userAnswer === q.correctAnswer).length})</span>,
                children: (
                  <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                    {quizHistory.filter(q => q.userAnswer !== null && q.userAnswer === q.correctAnswer).slice().reverse().map((record, i) => (
                      <div key={i} style={{
                        padding: '8px 0',
                        borderBottom: i < quizHistory.filter(q => q.userAnswer !== null && q.userAnswer === q.correctAnswer).length - 1 ? '1px solid #f0f0f0' : 'none',
                      }}>
                        <Text style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 4 }}>{record.question}</Text>
                        <Tag>{record.termId ? dictionary.find(e => e.id === record.termId)?.term ?? '词条已删除' : '未关联'}</Tag>
                        <Space size={12} wrap>
                          <Text style={{ fontSize: 12, color: '#52c41a' }}>
                            <CheckCircleFilled /> {record.options[record.correctAnswer]}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#bbb' }}>{record.date}</Text>
                        </Space>
                      </div>
                    ))}
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}

      <CatCompanion />
    </div>
  );
}
