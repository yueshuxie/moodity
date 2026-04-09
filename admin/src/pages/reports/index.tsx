import { useEffect, useState } from 'react';
import { Table, Card, Tag, Button, Select, Modal, Input, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';

interface Report { id: string; targetType: string; targetId: string; reason: string; status: string; createdAt: string; }

export default function Reports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [modal, setModal] = useState<{ visible: boolean; report: Report | null; action: string; note: string }>({ visible: false, report: null, action: 'dismiss', note: '' });
  const [handling, setHandling] = useState(false);

  useEffect(() => { fetchReports(); }, [pagination.page, pagination.pageSize, statusFilter]);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const data = await api.getReports({ page: pagination.page, pageSize: pagination.pageSize, status: statusFilter });
      setReports(data.items || []);
      setPagination(p => ({ ...p, total: data.pagination?.total || 0 }));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const handleReport = async () => {
    if (!modal.report || !modal.note.trim()) { message.error('请填写备注'); return; }
    setHandling(true);
    try {
      await api.handleReport(modal.report.id, modal.action as any, modal.note);
      message.success('处理成功');
      setModal({ visible: false, report: null, action: 'dismiss', note: '' });
      fetchReports();
    } catch { message.error('处理失败'); } finally { setHandling(false); }
  };

  const statusColors: Record<string, string> = { pending: 'orange', reviewing: 'blue', resolved: 'green', dismissed: 'default' };
  const statusLabels: Record<string, string> = { pending: '待处理', reviewing: '审核中', resolved: '已解决', dismissed: '已驳回' };

  const columns: ColumnsType<Report> = [
    { title: 'ID', dataIndex: 'id', width: 280, ellipsis: true },
    { title: '类型', dataIndex: 'targetType', width: 80 },
    { title: '原因', dataIndex: 'reason', width: 200, ellipsis: true },
    { title: '状态', dataIndex: 'status', width: 100, render: s => <Tag color={statusColors[s]}>{statusLabels[s] || s}</Tag> },
    { title: '创建时间', dataIndex: 'createdAt', width: 180, render: d => new Date(d).toLocaleString() },
    { title: '操作', key: 'action', width: 80, render: (_, r) => r.status === 'pending' ? <Button type="link" size="small" onClick={() => setModal({ visible: true, report: r, action: 'dismiss', note: '' })}>处理</Button> : '-' },
  ];

  return (
    <>
      <Card>
        <Select style={{ width: 200, marginBottom: 16 }} placeholder="筛选状态" allowClear value={statusFilter} onChange={v => { setStatusFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <Select.Option value="pending">待处理</Select.Option>
          <Select.Option value="reviewing">审核中</Select.Option>
          <Select.Option value="resolved">已解决</Select.Option>
          <Select.Option value="dismissed">已驳回</Select.Option>
        </Select>
        <Table columns={columns} dataSource={reports} rowKey="id" loading={loading}
          pagination={{ current: pagination.page, pageSize: pagination.pageSize, total: pagination.total, showSizeChanger: true, showTotal: t => `共 ${t} 条`, onChange: (p, ps) => setPagination({ ...pagination, page: p, pageSize: ps }) }} />
      </Card>
      <Modal title="处理举报" open={modal.visible} onCancel={() => setModal({ visible: false, report: null, action: 'dismiss', note: '' })} onOk={handleReport} confirmLoading={handling}>
        <Select style={{ width: '100%', marginBottom: 16 }} value={modal.action} onChange={v => setModal({ ...modal, action: v })}>
          <Select.Option value="dismiss">驳回举报</Select.Option>
          <Select.Option value="takedown">下架内容</Select.Option>
          <Select.Option value="ban_user">封禁用户</Select.Option>
        </Select>
        <Input.TextArea rows={4} placeholder="请填写处理备注" value={modal.note} onChange={e => setModal({ ...modal, note: e.target.value })} />
      </Modal>
    </>
  );
}
