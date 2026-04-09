import { useEffect, useState } from 'react';
import { Card, Table, Button, InputNumber, message, Spin, Tag } from 'antd';
import { SaveOutlined, ReloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';

interface Rule { code: string; name: string; amount: number; type: string; description: string; isActive: boolean; updatedAt: string; }

export default function Rules() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editedValues, setEditedValues] = useState<Record<string, number>>({});

  useEffect(() => { fetchRules(); }, []);

  const fetchRules = async () => {
    setLoading(true);
    try {
      const response = await api.getCreditRules();
      const data = response.data || response;
      const rulesList = data.rules || [];
      setRules(rulesList);
      // Reset edited values when fetching new data
      const initialValues: Record<string, number> = {};
      rulesList.forEach((r: Rule) => { initialValues[r.code] = r.amount; });
      setEditedValues(initialValues);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const handleValueChange = (code: string, value: number | null) => {
    if (value !== null) {
      setEditedValues(prev => ({ ...prev, [code]: value }));
    }
  };

  const handleSave = async (rule: Rule) => {
    const newValue = editedValues[rule.code];
    if (newValue === undefined || newValue === rule.amount) {
      message.info('值未改变');
      return;
    }
    setSaving(rule.code);
    try {
      await api.updateCreditRule(rule.code, newValue);
      message.success('保存成功');
      // Update local rules state
      setRules(prev => prev.map(r => r.code === rule.code ? { ...r, amount: newValue } : r));
    } catch (e: any) {
      message.error(e.response?.data?.message || '保存失败');
      // Reset to original value on error
      setEditedValues(prev => ({ ...prev, [rule.code]: rule.amount }));
    } finally {
      setSaving(null);
    }
  };

  const handleReload = async () => {
    try {
      await api.reloadCreditRules();
      message.success('已重新加载');
      fetchRules();
    } catch (e: any) {
      message.error(e.response?.data?.message || '重新加载失败');
    }
  };

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  const typeColors: Record<string, string> = { reward: 'green', spend: 'blue', limit: 'orange' };
  const typeLabels: Record<string, string> = { reward: '奖励', spend: '消耗', limit: '限制' };

  const columns: ColumnsType<Rule> = [
    { title: '规则代码', dataIndex: 'code', width: 200 },
    { title: '名称', dataIndex: 'name', width: 150 },
    {
      title: '类型', dataIndex: 'type', width: 100,
      render: t => <Tag color={typeColors[t]}>{typeLabels[t] || t}</Tag>
    },
    { title: '描述', dataIndex: 'description', ellipsis: true },
    {
      title: '当前值', dataIndex: 'amount', width: 150,
      render: (v, r) => (
        <InputNumber
          value={editedValues[r.code] ?? v}
          min={0}
          onChange={val => handleValueChange(r.code, val)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: '操作', key: 'action', width: 100,
      render: (_, r) => {
        const hasChanged = editedValues[r.code] !== r.amount;
        return (
          <Button
            type="primary"
            size="small"
            icon={<SaveOutlined />}
            loading={saving === r.code}
            disabled={!hasChanged}
            onClick={() => handleSave(r)}
          >
            保存
          </Button>
        );
      }
    },
  ];

  return (
    <Card title="灵感值规则配置" extra={<Button icon={<ReloadOutlined />} onClick={handleReload}>热更新规则</Button>}>
      <Table columns={columns} dataSource={rules} rowKey="code" pagination={false} />
    </Card>
  );
}
