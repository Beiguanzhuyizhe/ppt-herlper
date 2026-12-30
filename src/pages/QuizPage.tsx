import React, { useState, useCallback, useEffect } from 'react';
import { Card, Button, Typography, Space, Alert, Progress, Empty, Tag, message, Radio, Spin, Tooltip, Tabs } from 'antd';
import { ReloadOutlined, TrophyOutlined, CheckCircleFilled, CloseCircleFilled, HistoryOutlined } from '@ant-design/icons';
import { useStore, QuizRecord } from '../store/useStore';
import { generateQuiz } from '../services/api';
import dayjs from 'dayjs';
import CatCompanion from '../components/CatCompanion';

const { Text, Title } = Typography;

interface QuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  selectedIndex: number | null;
  answered: boolean;
}

export default function QuizPage({ openSettings }: { openSettings: () => void }) {
  const apiKey = useStore((s) => s.apiKey);
  const apiProvider = useStore((s) => s.apiProvider);
  const apiBaseUrl = useStore((s) => s.apiBaseUrl);
  const modelName = useStore((s) => s.modelName);
  const dictionary = useStore((s) => s.dictionary);
  const addQuizRecord = useStore((s) => s.addQuizRecord);
  const addXP = useStore((s) => s.addXP);
  const addDictEntry = useStore((s) => s.addDictEntry);
  const quizHistory = useStore((s) => s.quizHistory);
  const totalXP = useStore((s) => s.totalXP);

  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);

  const todayCorrect = quizHistory.filter((q) => q.date === dayjs().format('YYYY-MM-DD') && q.userAnswer === q.correctAnswer).length;
  const todayTotal = quizHistory.filter((q) => q.date === dayjs().format('YYYY-MM-DD') && q.userAnswer !== null).length;

  // Collect wrong answers for review
  const wrongAnswers = quizHistory.filter((q) => q.userAnswer !== null && q.userAnswer !== q.correctAnswer);

  const startQuiz = useCallback(async () => {
    if (!apiKey) { message.warning('请先在设置中配置 API Key'); return; }
    if (dictionary.length === 0) { message.warning('词典为空，请先添加词条'); return; }

    setLoading(true);
    setStarted(true);

    const terms = dictionary.map((d) => d.term);
    const items: QuizItem[] = [];

    // Generate 5 questions
    for (let i = 0; i < 5; i++) {
      const shuffled = [...terms].sort(() => Math.random() - 0.5).slice(0, 4);
      try {
        const result = await generateQuiz(shuffled, apiKey, apiProvider, modelName, apiBaseUrl || undefined);
        if (result) {
          items.push({ ...result, selectedIndex: null, answered: false });
        }
      } catch {
        // Skip failed generation
      }
      await new Promise((r) => setTimeout(r, 300));
    }

    if (items.length === 0) {
      message.error('生成题目失败，请重试');
      setStarted(false);
    } else {
      setQuizzes(items);
    }
    setLoading(false);
  }, [apiKey, apiProvider, apiBaseUrl, modelName, dictionary]);

  const handleAnswer = useCallback((quizIndex: number, optionIndex: number) => {
    if (quizzes[quizIndex].answered) return;

    const newQuizzes = [...quizzes];
    newQuizzes[quizIndex] = {
      ...newQuizzes[quizIndex],
      selectedIndex: optionIndex,
      answered: true,
    };
    setQuizzes(newQuizzes);

    const correct = optionIndex === newQuizzes[quizIndex].correctIndex;

    const record: QuizRecord = {
      id: Date.now().toString() + quizIndex,
      question: newQuizzes[quizIndex].question,
      options: newQuizzes[quizIndex].options,
      correctAnswer: newQuizzes[quizIndex].correctIndex,
      userAnswer: optionIndex,
      termId: '',
      date: dayjs().format('YYYY-MM-DD'),
    };
    addQuizRecord(record);

    if (correct) {
      addXP(15);
      message.success('回答正确！+15 XP');
    } else {
      message.info(`回答错误，正确答案是：${newQuizzes[quizIndex].options[newQuizzes[quizIndex].correctIndex]}`);
      addXP(5);
    }
  }, [quizzes, addQuizRecord, addXP]);

  const allAnswered = quizzes.length > 0 && quizzes.every((q) => q.answered);
  const correctCount = quizzes.filter((q) => q.selectedIndex === q.correctIndex).length;

  if (!apiKey) {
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
            <Card key={i} size="small" style={{ marginBottom: 12 }} title={`第 ${i + 1} 题`}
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
              <Progress percent={Math.round((correctCount / quizzes.length) * 100)} status={correctCount >= 3 ? 'success' : 'exception'} />
              <Alert
                message={correctCount === quizzes.length ? '全部正确！太棒了！' : correctCount >= 3 ? '不错，继续加油！' : '需要多复习一下哦'}
                type={correctCount >= 3 ? 'success' : 'warning'}
                showIcon
                style={{ marginTop: 12, marginBottom: 12 }}
              />
              <Button icon={<ReloadOutlined />} onClick={startQuiz} loading={loading}>再来一次</Button>
            </Card>
          )}
        </>
      )}

      {/* Error notebook: correct and wrong answers in separate tabs */}
      {wrongAnswers.length > 0 && (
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
