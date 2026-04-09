import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Spin } from 'antd';
import { UserOutlined, CustomerServiceOutlined, FlagOutlined, CloudServerOutlined, WarningOutlined } from '@ant-design/icons';
import api from '../../services/api';

interface DashboardStats {
  totalUsers: number;
  totalMusics: number;
  pendingReports: number;
  totalReports: number;
  totalGenerationJobs: number;
  failedJobs: number;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboardStats().then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} lg={8}><Card><Statistic title="总用户数" value={stats?.totalUsers || 0} prefix={<UserOutlined />} /></Card></Col>
      <Col xs={24} sm={12} lg={8}><Card><Statistic title="总音乐数" value={stats?.totalMusics || 0} prefix={<CustomerServiceOutlined />} /></Card></Col>
      <Col xs={24} sm={12} lg={8}><Card><Statistic title="待处理举报" value={stats?.pendingReports || 0} prefix={<FlagOutlined />} /></Card></Col>
      <Col xs={24} sm={12} lg={8}><Card><Statistic title="总举报数" value={stats?.totalReports || 0} prefix={<FlagOutlined />} /></Card></Col>
      <Col xs={24} sm={12} lg={8}><Card><Statistic title="AI生成任务" value={stats?.totalGenerationJobs || 0} prefix={<CloudServerOutlined />} /></Card></Col>
      <Col xs={24} sm={12} lg={8}><Card><Statistic title="失败任务" value={stats?.failedJobs || 0} valueStyle={{ color: '#ff4d4f' }} prefix={<WarningOutlined />} /></Card></Col>
    </Row>
  );
}
