import { useToday } from '../learning/useToday';
import React, { useMemo } from 'react';
import { Card, Row, Col, Progress, Typography, Divider, List, Tag, Alert } from 'antd';
import { ClockCircleOutlined, BookOutlined, CheckCircleOutlined, FireOutlined, BulbOutlined } from '@ant-design/icons';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import dayjs from 'dayjs';
import { useStore } from '../store/useStore';
import CatCompanion from '../components/CatCompanion';

const { Title, Text, Paragraph } = Typography;

export default function Dashboard() {
  const sessions = useStore((s) => s.sessions);
  const dictionary = useStore((s) => s.dictionary);
  const quizHistory = useStore((s) => s.quizHistory);
  const totalXP = useStore((s) => s.totalXP);
  const { today, todayStats } = useToday();

  const hour = dayjs().hour();
  const greeting = hour < 6 ? '夜深了，注意休息！' :
    hour < 9 ? '早上好，开始今天的学习吧！' :
    hour < 12 ? '上午好，保持专注！' :
    hour < 14 ? '中午好，记得吃午饭！' :
    hour < 18 ? '下午好，继续加油！' :
    hour < 22 ? '晚上好，今天学得怎么样？' :
    '夜深了，学累了就去放松一下吧！';

  const encouragement = todayStats.duration === 0 && !todayStats.termsLearned && !todayStats.reviews && !todayStats.quizzesTotal ? '今天还没有学习记录，打开PPT开始吧！' :
    todayStats.quizzesTotal === 0 ? '今天学了一些新知识，做几道测验巩固一下吧！' :
    todayStats.quizzesCorrect / Math.max(todayStats.quizzesTotal, 1) >= 0.8 ?
      '今天的正确率很高，继续保持！' :
      '有做错的题目，记得回顾一下相关概念！';

  // Course time distribution
  const courseData = useMemo(() => {
    const todaySessions = sessions.filter((s) => s.date === today);
    const map: Record<string, number> = {};
    todaySessions.forEach((s) => {
      map[s.course || '未分类'] = (map[s.course || '未分类'] || 0) + s.durationMinutes;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [sessions, today]);

  const COLORS = ['#1677ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2'];

  // Recent quiz results
  const recentQuiz = quizHistory.filter((q) => q.date === today).slice(-5).reverse();

  // Need-review terms (low quiz accuracy)
  const needReview = dictionary.filter((d) => d.quizWrong > 0)
    .sort((a, b) => b.quizWrong / (b.quizWrong + b.quizCorrect) - a.quizWrong / (a.quizWrong + a.quizCorrect)).slice(0, 5);

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>{greeting}</Title>
          <Text type="secondary">{dayjs().format('YYYY年M月D日 dddd')}</Text>
        </div>
      </div>

      <Alert message={encouragement} type="info" showIcon style={{ marginBottom: 20 }} />

      {/* Stats Cards */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <ClockCircleOutlined style={{ fontSize: 20, color: '#1677ff' }} />
            <div className="stat-value">{todayStats.duration > 0 && todayStats.duration < 1 ? '< 1' : todayStats.duration}</div>
            <div className="stat-label">今日学习（分钟）</div>
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <BookOutlined style={{ fontSize: 20, color: '#52c41a' }} />
            <div className="stat-value">{todayStats.termsLearned}</div>
            <div className="stat-label">新增词条 · 复习 {todayStats.reviews} 次</div>
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <CheckCircleOutlined style={{ fontSize: 20, color: '#faad14' }} />
            <div className="stat-value">
              {todayStats.quizzesTotal > 0
                ? `${Math.round((todayStats.quizzesCorrect / todayStats.quizzesTotal) * 100)}%`
                : '-'}
            </div>
            <div className="stat-label">今日正确率</div>
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <FireOutlined style={{ fontSize: 20, color: '#ff4d4f' }} />
            <div className="stat-value">{totalXP}</div>
            <div className="stat-label">总经验 (XP)</div>
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        {/* Course distribution */}
        <Col span={12}>
          <Card title="学习时间分布" size="small" style={{ height: 280 }}>
            {courseData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={courseData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name }) => name}>
                    {courseData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => `${Number(value.toFixed(2))} 分钟`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', paddingTop: 60, color: '#999' }}>暂无数据</div>
            )}
          </Card>
        </Col>

        {/* Recent quizzes */}
        <Col span={12}>
          <Card title="今日测验" size="small" style={{ height: 280 }}>
            {recentQuiz.length > 0 ? (
              <List
                size="small"
                dataSource={recentQuiz}
                renderItem={(item) => (
                  <List.Item style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden' }}>
                      <Text style={{ fontSize: 13 }} ellipsis>{item.question}</Text>
                    </div>
                    <Tag color={item.userAnswer === item.correctAnswer ? 'success' : 'error'} style={{ flexShrink: 0 }}>
                      {item.userAnswer === item.correctAnswer ? '正确' : '错误'}
                    </Tag>
                  </List.Item>
                )}
              />
            ) : (
              <div style={{ textAlign: 'center', paddingTop: 60, color: '#999' }}>
                <BulbOutlined style={{ fontSize: 24, display: 'block', marginBottom: 8 }} />
                今天还没有做测验
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* Need review terms */}
      {needReview.length > 0 && (
        <Card title="需要复习的词条" size="small" style={{ marginTop: 16 }}>
          <Row gutter={[12, 12]}>
            {needReview.map((term) => (
              <Col key={term.id} span={6}>
                <Tag color="orange" style={{ padding: '4px 8px', fontSize: 13 }}>{term.term}</Tag>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      <CatCompanion />
    </div>
  );
}
