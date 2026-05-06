import React from 'react';
import { Card, Form, Input, Select, Slider, Switch, Typography, Divider, Space, Tag, Button, message, Alert } from 'antd';
import { KeyOutlined, RobotOutlined, ThunderboltOutlined, SmileOutlined, ExperimentOutlined } from '@ant-design/icons';
import { useStore } from '../store/useStore';

const { Text, Title } = Typography;

const personalityOptions = [
  { value: 'academic', label: '严谨学术', desc: '使用专业术语，精确定义' },
  { value: 'metaphor', label: '比喻通俗', desc: '用生活例子类比' },
  { value: 'concise', label: '简明扼要', desc: '一句话概括' },
  { value: 'socratic', label: '苏格拉底', desc: '反问引导思考' },
];

const providerOptions = [
  { value: 'deepseek', label: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'] },
  { value: 'qwen', label: '通义千问', models: ['qwen-plus', 'qwen-turbo', 'qwen-max'] },
  { value: 'openai', label: 'OpenAI', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo'] },
];

export default function Settings() {
  const store = useStore();

  const currentProvider = providerOptions.find((p) => p.value === store.apiProvider);
  const availableModels = currentProvider?.models || [];

  const resetToDefaults = () => {
    store.setApiProvider('deepseek');
    store.setModelName('deepseek-chat');
    store.setPersonality('academic');
    store.setHoverDelay(500);
    store.setClipboardMode(true);
    store.setOcrMode(false);
    message.success('已恢复默认设置');
  };

  return (
    <div style={{ maxWidth: 700, margin: '0 auto' }}>
      <Title level={3} style={{ marginBottom: 20 }}>设置</Title>

      {/* API Configuration */}
      <Card title={<span><KeyOutlined /> API 配置</span>} size="small" style={{ marginBottom: 16 }}>
        <Form layout="vertical">
          <Form.Item label="API Key">
            <Input.Password
              placeholder="输入你的 API Key"
              value={store.apiKey}
              onChange={(e) => store.setApiKey(e.target.value)}
            />
          </Form.Item>
          <div style={{ fontSize: 12, color: '#999', marginTop: -12, marginBottom: 12 }}>
            DeepSeek: api.deepseek.com | 通义千问: dashscope.aliyuncs.com
          </div>

          <Form.Item label="API 提供商">
            <Select value={store.apiProvider} onChange={(v) => { store.setApiProvider(v); store.setModelName(''); }}>
              {providerOptions.map((p) => (
                <Select.Option key={p.value} value={p.value}>{p.label}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          {store.apiProvider && (
            <Form.Item label="模型">
              <Select value={store.modelName || undefined} onChange={(v) => store.setModelName(v)} placeholder="选择模型">
                {availableModels.map((m) => (
                  <Select.Option key={m} value={m}>{m}</Select.Option>
                ))}
              </Select>
            </Form.Item>
          )}

          <Form.Item label="自定义 API 地址（可选）">
            <Input
              placeholder="留空使用默认地址"
              value={store.apiBaseUrl}
              onChange={(e) => store.setApiBaseUrl(e.target.value)}
            />
          </Form.Item>
        </Form>
      </Card>

      {/* Personality */}
      <Card title={<span><SmileOutlined /> 回答风格</span>} size="small" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          {personalityOptions.map((p) => (
            <Tag
              key={p.value}
              color={store.personality === p.value ? 'blue' : 'default'}
              style={{ padding: '6px 12px', cursor: 'pointer', fontSize: 13 }}
              onClick={() => store.setPersonality(p.value)}
            >
              {p.label}
            </Tag>
          ))}
        </div>
        <Text type="secondary" style={{ fontSize: 13 }}>
          {personalityOptions.find((p) => p.value === store.personality)?.desc}
        </Text>
      </Card>

      {/* Hover Settings */}
      <Card title={<span><ThunderboltOutlined /> 悬停设置</span>} size="small" style={{ marginBottom: 16 }}>
        <Form layout="vertical">
          <Form.Item label={`悬停延迟: ${store.hoverDelay}ms`}>
            <Slider
              min={200}
              max={1500}
              step={100}
              value={store.hoverDelay}
              onChange={(v) => store.setHoverDelay(v)}
              marks={{ 200: '快', 800: '中', 1500: '慢' }}
            />
          </Form.Item>

          <Space direction="vertical" style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span><Tag>剪贴板模式</Tag> 复制文本时自动弹出解释</span>
              <Switch checked={store.clipboardMode} onChange={(v) => store.setClipboardMode(v)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span><Tag>OCR 模式</Tag> <Text type="secondary">（试验性）</Text> 鼠标悬停自动识别屏幕文字</span>
              <Switch checked={store.ocrMode} onChange={(v) => store.setOcrMode(v)} />
            </div>
          </Space>

          {store.ocrMode && (
            <Alert message="OCR 模式通过截取屏幕区域并识别文字实现，可能存在延迟和识别不准确的问题" type="warning" showIcon style={{ marginTop: 12, fontSize: 12 }} />
          )}
        </Form>
      </Card>

      {/* About */}
      <Card title={<span><ExperimentOutlined /> 关于</span>} size="small" style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>
          PPT 课堂助手 v1.0.0
        </p>
        <p style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>
          功能：悬停释义、词典管理、学习总结、每日测验、猫猫养成
        </p>
        <Button size="small" onClick={resetToDefaults}>恢复默认设置</Button>
      </Card>
    </div>
  );
}
