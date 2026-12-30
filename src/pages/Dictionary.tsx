import { useState, useMemo } from 'react';
import { Card, Input, Button, Tag, Empty, Popconfirm, Select, Space, Typography, Modal, message, Row, Col, Tooltip } from 'antd';
import { PlusOutlined, DeleteOutlined, SearchOutlined, ExportOutlined, StarFilled } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useStore, DictEntry } from '../store/useStore';
import { markdown } from '../learning/dictionary';
import { encodeLearning } from '../store/storage';
import dayjs from 'dayjs';

const { TextArea } = Input;
const { Text, Title } = Typography;

export default function Dictionary() {
  const dictionary = useStore((s) => s.dictionary);
  const courses = useStore((s) => s.courses);
  const addDictEntry = useStore((s) => s.addDictEntry);
  const removeDictEntry = useStore((s) => s.removeDictEntry);
  const edit = useStore(s => s.edit);

  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DictEntry | null>(null);

  const [newTerm, setNewTerm] = useState('');
  const [newDef, setNewDef] = useState('');
  const [newCourse, setNewCourse] = useState('');
  const [newContext, setNewContext] = useState('');

  const filtered = useMemo(() => {
    return dictionary.filter((e) => {
      const matchSearch = !search || e.term.toLowerCase().includes(search.toLowerCase()) || e.definition.toLowerCase().includes(search.toLowerCase());
      const matchCourse = !courseFilter || e.course === courseFilter;
      return matchSearch && matchCourse;
    });
  }, [dictionary, search, courseFilter]);

  const handleAdd = (distinct = false) => {
    const result = addDictEntry({
      term: newTerm, definition: newDef.trim() || '暂无释义',
      context: newContext.trim(), course: newCourse, source: 'manual',
    }, distinct);
    if (result === 'conflict') {
      Modal.confirm({
        title: '同一课程已有大小写不同的词条',
        content: '仅当两个写法含义不同，才单独收录。原词条不会改变。',
        okText: '单独收录', cancelText: '取消', onOk: () => handleAdd(true),
      });
      return;
    }
    if (result !== 'created') {
      message.info(result === 'invalid' ? '请填写词语' : '该课程已收录此词，请编辑原词条');
      return;
    }
    setNewTerm('');
    setNewDef('');
    setNewContext('');
    setModalOpen(false);
    message.success('已添加到词典');
  };

  const handleEdit = () => {
    if (!editingEntry) return;
    if (!edit(editingEntry)) {
      message.warning('请检查词条是否为空或已存在');
      return;
    }
    setEditModalOpen(false);
    message.success('已更新');
  };

  const handleExport = (backup: boolean) => {
    const text = backup ? encodeLearning(useStore.getState()) : markdown(dictionary);
    const blob = new Blob([text], { type: backup ? 'application/json' : 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${backup ? '学习备份' : '词典'}_${dayjs().format('YYYY-MM-DD')}.${backup ? 'json' : 'md'}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>词典 <Text type="secondary" style={{ fontSize: 14 }}>({dictionary.length} 词条)</Text></Title>
        <Space>
          <Button onClick={() => handleExport(true)}>备份学习记录</Button>
          <Button icon={<ExportOutlined />} onClick={() => handleExport(false)} disabled={dictionary.length === 0}>导出</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>添加词条</Button>
        </Space>
      </div>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space style={{ width: '100%' }}>
          <Input prefix={<SearchOutlined />} placeholder="搜索词条或释义" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 280 }} allowClear />
          <Select placeholder="按课程筛选" value={courseFilter || undefined} onChange={(v) => setCourseFilter(v || '')} allowClear style={{ width: 160 }}>
            {courses.map((c) => <Select.Option key={c} value={c}>{c}</Select.Option>)}
          </Select>
        </Space>
      </Card>

      {filtered.length === 0 ? (
        <Empty description={dictionary.length === 0 ? '词典为空，添加词条开始学习' : '没有匹配的词条'} />
      ) : (
        <Row gutter={[12, 12]}>
          {filtered.map((entry) => (
            <Col key={entry.id} span={8}>
              <Card size="small" hoverable style={{ cursor: 'pointer' }}
                onClick={() => { setEditingEntry({ ...entry }); setEditModalOpen(true); }}
                actions={[
                  <Popconfirm title="确定删除？" onConfirm={(e) => { e?.stopPropagation(); removeDictEntry(entry.id); }}>
                    <DeleteOutlined key="delete" onClick={(e) => e.stopPropagation()} />
                  </Popconfirm>,
                ]}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text strong style={{ fontSize: 15 }}>{entry.term}</Text>
                  <Tag color="blue">{entry.course}</Tag>
                </div>
                <div style={{ fontSize: 13, display: 'block', marginBottom: 4, lineHeight: 1.6, color: '#666', maxHeight: 80, overflow: 'hidden' }}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img','a']} unwrapDisallowed>{entry.definition}</ReactMarkdown>
                </div>
                <div style={{ fontSize: 12, color: '#999' }}>
                  {entry.timesReviewed > 0 && <Tooltip title="复习次数"><StarFilled style={{ color: '#faad14', marginRight: 4 }} />{entry.timesReviewed}</Tooltip>}
                  <Text style={{ marginLeft: 8, fontSize: 11 }}>{entry.createdAt}</Text>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Add modal */}
      <Modal title="添加词条" open={modalOpen} onOk={() => handleAdd()} onCancel={() => setModalOpen(false)} okText="添加" cancelText="取消">
        <Space direction="vertical" style={{ width: '100%' }}>
          <Input placeholder="术语名称" value={newTerm} onChange={(e) => setNewTerm(e.target.value)} />
          <TextArea placeholder="释义（可选，留空显示暂无释义）" value={newDef} onChange={(e) => setNewDef(e.target.value)} rows={3} />
          <Input placeholder="课程名称（可选）" value={newCourse} onChange={(e) => setNewCourse(e.target.value)} />
          <TextArea placeholder="上下文（可选）" value={newContext} onChange={(e) => setNewContext(e.target.value)} rows={2} />
        </Space>
      </Modal>

      {/* Edit modal */}
      <Modal title="编辑词条" open={editModalOpen} onOk={handleEdit} onCancel={() => setEditModalOpen(false)} okText="保存" cancelText="取消">
        {editingEntry && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Input value={editingEntry.term} onChange={(e) => setEditingEntry({ ...editingEntry, term: e.target.value })} />
            <TextArea value={editingEntry.definition} onChange={(e) => setEditingEntry({ ...editingEntry, definition: e.target.value })} rows={3} />
            <Input value={editingEntry.course} onChange={(e) => setEditingEntry({ ...editingEntry, course: e.target.value })} />
          </Space>
        )}
      </Modal>
    </div>
  );
}
