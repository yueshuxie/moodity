import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Table, DatePicker, Spin } from 'antd';
import { DollarOutlined, CloudServerOutlined, LineChartOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import api from '../../services/api';

export default function Costs() {
  const [overview, setOverview] = useState<any>(null);
  const [dailyCosts, setDailyCosts] = useState<any[]>([]);
  const [providerCosts, setProviderCosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([dayjs().subtract(30, 'days'), dayjs()]);

  useEffect(() => { fetchData(); }, [dateRange]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [o, d, p] = await Promise.all([
        api.getCostOverview({ startDate: dateRange[0].format('YYYY-MM-DD'), endDate: dateRange[1].format('YYYY-MM-DD') }),
        api.getDailyCost({ startDate: dateRange[0].format('YYYY-MM-DD'), endDate: dateRange[1].format('YYYY-MM-DD') }),
        api.getProviderCost({ startDate: dateRange[0].format('YYYY-MM-DD'), endDate: dateRange[1].format('YYYY-MM-DD') }),
      ]);
      setOverview(o);
      setDailyCosts(d.items || []);
      setProviderCosts(p.items || []);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  const dailyColumns: ColumnsType<any> = [
    { title: '日期', dataIndex: 'date', width: 150 },
    { title: '调用次数', dataIndex: 'calls', width: 150, render: v => v?.toLocaleString() },
    { title: '成本 (USD)', dataIndex: 'cost', render: v => `$${v?.toFixed(2)}` },
  ];

  const providerColumns: ColumnsType<any> = [
    { title: 'Provider', dataIndex: 'provider', width: 150, render: t => t?.toUpperCase() },
    { title: '调用次数', dataIndex: 'calls', width: 150, render: v => v?.toLocaleString() },
    { title: '成本 (USD)', dataIndex: 'cost', width: 150, render: v => `$${v?.toFixed(2)}` },
    { title: '占比', dataIndex: 'percentage', render: v => `${v?.toFixed(1)}%` },
  ];

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <DatePicker.RangePicker value={dateRange} onChange={(dates) => dates?.[0] && dates?.[1] && setDateRange([dates[0], dates[1]])} />
      </Card>
      <Row gutter={16}>
        <Col xs={24} sm={8}><Card><Statistic title="总调用次数" value={overview?.totalCalls || 0} prefix={<CloudServerOutlined />} /></Card></Col>
        <Col xs={24} sm={8}><Card><Statistic title="总成本" value={overview?.totalCost || 0} prefix={<DollarOutlined />} suffix="USD" /></Card></Col>
        <Col xs={24} sm={8}><Card><Statistic title="平均每次成本" value={overview?.totalCalls ? overview.totalCost / overview.totalCalls : 0} prefix={<LineChartOutlined />} precision={4} suffix="USD" /></Card></Col>
      </Row>
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}><Card title="每日成本趋势"><Table columns={dailyColumns} dataSource={dailyCosts} rowKey="date" pagination={{ pageSize: 10 }} size="small" /></Card></Col>
        <Col xs={24} lg={12}><Card title="Provider 分布"><Table columns={providerColumns} dataSource={providerCosts} rowKey="provider" pagination={false} size="small" /></Card></Col>
      </Row>
    </div>
  );
}
