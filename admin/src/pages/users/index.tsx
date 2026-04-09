import { useEffect, useState } from 'react';
import { Table, Card, Tag, Button, Input, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';

interface User { id: string; name: string; email: string; role: string; isActive: boolean; createdAt: string; }

export default function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    api.getUsers({ page: pagination.page, pageSize: pagination.pageSize, search })
      .then(data => { setUsers(data.items || []); setPagination(p => ({ ...p, total: data.pagination?.total || 0 })); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [pagination.page, pagination.pageSize, search]);

  const handleBan = async (userId: string, ban: boolean) => {
    try {
      if (ban) await api.banUser(userId, '管理员操作');
      else await api.unbanUser(userId, '管理员操作');
      message.success(ban ? '已封禁' : '已解封');
      setUsers(users.map(u => u.id === userId ? { ...u, isActive: !ban } : u));
    } catch { message.error('操作失败'); }
  };

  const columns: ColumnsType<User> = [
    { title: 'ID', dataIndex: 'id', width: 280, ellipsis: true },
    { title: '用户名', dataIndex: 'name', width: 120 },
    { title: '邮箱', dataIndex: 'email', width: 200 },
    { title: '角色', dataIndex: 'role', width: 80, render: r => <Tag color={r === 'admin' ? 'red' : 'blue'}>{r}</Tag> },
    { title: '状态', dataIndex: 'isActive', width: 80, render: v => <Tag color={v ? 'green' : 'red'}>{v ? '正常' : '封禁'}</Tag> },
    { title: '创建时间', dataIndex: 'createdAt', width: 180, render: d => new Date(d).toLocaleString() },
    { title: '操作', key: 'action', width: 100, render: (_, r) => <Button type="link" size="small" danger={r.isActive} onClick={() => handleBan(r.id, r.isActive)}>{r.isActive ? '封禁' : '解封'}</Button> },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16 }}>
        <Input.Search placeholder="搜索用户名或邮箱" allowClear style={{ width: 300 }} onSearch={v => { setSearch(v); setPagination(p => ({ ...p, page: 1 })); }} />
      </div>
      <Table columns={columns} dataSource={users} rowKey="id" loading={loading}
        pagination={{ current: pagination.page, pageSize: pagination.pageSize, total: pagination.total, showSizeChanger: true, showTotal: t => `共 ${t} 条`, onChange: (p, ps) => setPagination({ ...pagination, page: p, pageSize: ps }) }} />
    </Card>
  );
}
