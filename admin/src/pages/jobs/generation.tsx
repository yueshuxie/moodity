import { useEffect, useState } from 'react';
import { Table, Card, Tag, Button, Select, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';

interface Job { id: string; userId: string; status: string; errorMessage?: string; createdAt: string; }

export default function GenerationJobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);

  useEffect(() => { fetchJobs(); }, [pagination.page, pagination.pageSize, statusFilter]);

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const data = await api.getGenerationJobs({ page: pagination.page, pageSize: pagination.pageSize, status: statusFilter });
      setJobs(data.items || []);
      setPagination(p => ({ ...p, total: data.pagination?.total || 0 }));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const handleRetry = async (jobId: string) => {
    try { await api.retryGenerationJob(jobId); message.success('已加入重试队列'); fetchJobs(); } catch { message.error('重试失败'); }
  };

  const statusColors: Record<string, string> = { queued: 'default', generating: 'processing', uploading: 'processing', succeeded: 'success', failed: 'error' };
  const statusLabels: Record<string, string> = { queued: '排队中', generating: '生成中', uploading: '上传中', succeeded: '成功', failed: '失败' };

  const columns: ColumnsType<Job> = [
    { title: 'ID', dataIndex: 'id', width: 280, ellipsis: true },
    { title: '用户ID', dataIndex: 'userId', width: 280, ellipsis: true },
    { title: '状态', dataIndex: 'status', width: 100, render: s => <Tag color={statusColors[s]}>{statusLabels[s] || s}</Tag> },
    { title: '错误信息', dataIndex: 'errorMessage', ellipsis: true, render: t => t || '-' },
    { title: '创建时间', dataIndex: 'createdAt', width: 180, render: d => new Date(d).toLocaleString() },
    { title: '操作', key: 'action', width: 80, render: (_, r) => r.status === 'failed' ? <Button type="link" size="small" onClick={() => handleRetry(r.id)}>重试</Button> : '-' },
  ];

  return (
    <Card>
      <Select style={{ width: 200, marginBottom: 16 }} placeholder="筛选状态" allowClear value={statusFilter} onChange={v => { setStatusFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
        <Select.Option value="queued">排队中</Select.Option>
        <Select.Option value="generating">生成中</Select.Option>
        <Select.Option value="succeeded">成功</Select.Option>
        <Select.Option value="failed">失败</Select.Option>
      </Select>
      <Table columns={columns} dataSource={jobs} rowKey="id" loading={loading}
        pagination={{ current: pagination.page, pageSize: pagination.pageSize, total: pagination.total, showSizeChanger: true, showTotal: t => `共 ${t} 条`, onChange: (p, ps) => setPagination({ ...pagination, page: p, pageSize: ps }) }} />
    </Card>
  );
}
