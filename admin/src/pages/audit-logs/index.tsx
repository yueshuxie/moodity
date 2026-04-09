import { useEffect, useState } from 'react';
import { Table, Card, Select } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';

interface Log { id: string; adminId: string; action: string; targetType: string; targetId: string; reason?: string; createdAt: string; }

export default function AuditLogs() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });
  const [actionFilter, setActionFilter] = useState<string | undefined>(undefined);

  useEffect(() => { fetchLogs(); }, [pagination.page, pagination.pageSize, actionFilter]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await api.getAuditLogs({ page: pagination.page, pageSize: pagination.pageSize, action: actionFilter });
      setLogs(data.items || []);
      setPagination(p => ({ ...p, total: data.pagination?.total || 0 }));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const actionLabels: Record<string, string> = { takedown: '下架内容', restore: '恢复内容', ban_user: '封禁用户', unban_user: '解封用户', handle_report: '处理举报', retry_job: '重试任务' };

  const columns: ColumnsType<Log> = [
    { title: 'ID', dataIndex: 'id', width: 280, ellipsis: true },
    { title: '管理员ID', dataIndex: 'adminId', width: 280, ellipsis: true },
    { title: '操作', dataIndex: 'action', width: 120, render: a => actionLabels[a] || a },
    { title: '目标类型', dataIndex: 'targetType', width: 100 },
    { title: '目标ID', dataIndex: 'targetId', width: 280, ellipsis: true },
    { title: '原因', dataIndex: 'reason', ellipsis: true, render: t => t || '-' },
    { title: '时间', dataIndex: 'createdAt', width: 180, render: d => new Date(d).toLocaleString() },
  ];

  return (
    <Card>
      <Select style={{ width: 200, marginBottom: 16 }} placeholder="筛选操作类型" allowClear value={actionFilter} onChange={v => { setActionFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
        <Select.Option value="takedown">下架内容</Select.Option>
        <Select.Option value="restore">恢复内容</Select.Option>
        <Select.Option value="ban_user">封禁用户</Select.Option>
        <Select.Option value="unban_user">解封用户</Select.Option>
        <Select.Option value="handle_report">处理举报</Select.Option>
        <Select.Option value="retry_job">重试任务</Select.Option>
      </Select>
      <Table columns={columns} dataSource={logs} rowKey="id" loading={loading}
        pagination={{ current: pagination.page, pageSize: pagination.pageSize, total: pagination.total, showSizeChanger: true, showTotal: t => `共 ${t} 条`, onChange: (p, ps) => setPagination({ ...pagination, page: p, pageSize: ps }) }} />
    </Card>
  );
}
