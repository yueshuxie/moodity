import { useEffect, useState } from 'react';
import { Card, Select, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';
import type { CopyrightJob } from '../../types';

const { Text } = Typography;

function shortValue(value?: string | null, size = 10) {
  if (!value) {
    return '-';
  }

  return value.length > size ? `${value.slice(0, size)}...` : value;
}

const claimStatusColors: Record<string, string> = {
  claim_requested: 'default',
  processing: 'processing',
  claimed: 'warning',
  anchored: 'success',
  failed: 'error',
};

const claimStatusLabels: Record<string, string> = {
  claim_requested: '已请求',
  processing: '处理中',
  claimed: '已确权',
  anchored: '已锚定',
  failed: '失败',
};

const relayStatusColors: Record<string, string> = {
  queued: 'default',
  processing: 'processing',
  broadcasted: 'warning',
  confirmed: 'success',
  failed: 'error',
  canceled: 'error',
};

export default function CopyrightJobs() {
  const [jobs, setJobs] = useState<CopyrightJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);

  useEffect(() => {
    void fetchJobs();
  }, [pagination.page, pagination.pageSize, statusFilter]);

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const data = await api.getCopyrightJobs({
        page: pagination.page,
        pageSize: pagination.pageSize,
        status: statusFilter,
      });
      setJobs(data.items || []);
      setPagination((prev) => ({
        ...prev,
        total: data.pagination?.total || 0,
      }));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const columns: ColumnsType<CopyrightJob> = [
    {
      title: '任务ID',
      dataIndex: 'id',
      width: 120,
      render: (value: string) => (
        <Tooltip title={value}>
          <Text code>{shortValue(value)}</Text>
        </Tooltip>
      ),
    },
    {
      title: '音乐ID',
      dataIndex: 'musicId',
      width: 120,
      render: (value: string) => (
        <Tooltip title={value}>
          <Text code>{shortValue(value)}</Text>
        </Tooltip>
      ),
    },
    {
      title: '用户',
      key: 'user',
      width: 180,
      render: (_, record) => record.user?.email || shortValue(record.userId, 8),
    },
    {
      title: '确权状态',
      dataIndex: 'status',
      width: 110,
      render: (status: string) => (
        <Tag color={claimStatusColors[status] || 'default'}>
          {claimStatusLabels[status] || status}
        </Tag>
      ),
    },
    {
      title: 'Claim Relay',
      key: 'claimRelay',
      width: 220,
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Space size={6}>
            <Tag color="blue">{record.relayProvider || '-'}</Tag>
            {record.relayStatus ? (
              <Tag color={relayStatusColors[record.relayStatus] || 'default'}>
                {record.relayStatus}
              </Tag>
            ) : (
              <Text type="secondary">-</Text>
            )}
          </Space>
          <Tooltip title={record.relayJobId || ''}>
            <Text type="secondary">job: {shortValue(record.relayJobId)}</Text>
          </Tooltip>
        </Space>
      ),
    },
    {
      title: 'Publish Relay',
      key: 'publishRelay',
      width: 220,
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Space size={6}>
            <Tag color="purple">{record.publishRelayProvider || '-'}</Tag>
            {record.publishRelayStatus ? (
              <Tag color={relayStatusColors[record.publishRelayStatus] || 'default'}>
                {record.publishRelayStatus}
              </Tag>
            ) : (
              <Text type="secondary">未发布</Text>
            )}
          </Space>
          <Tooltip title={record.publishRelayJobId || ''}>
            <Text type="secondary">job: {shortValue(record.publishRelayJobId)}</Text>
          </Tooltip>
        </Space>
      ),
    },
    {
      title: '交易',
      key: 'tx',
      width: 220,
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Tooltip title={record.claimTxHash || ''}>
            <Text type="secondary">claim: {shortValue(record.claimTxHash, 14)}</Text>
          </Tooltip>
          <Tooltip title={record.publishTxHash || ''}>
            <Text type="secondary">publish: {shortValue(record.publishTxHash, 14)}</Text>
          </Tooltip>
        </Space>
      ),
    },
    {
      title: '错误',
      key: 'error',
      width: 260,
      render: (_, record) => {
        const errorMessage =
          record.publishRelayErrorMessage ||
          record.relayErrorMessage ||
          record.errorMessage;

        return errorMessage ? (
          <Tooltip title={errorMessage}>
            <Text type="danger">{shortValue(errorMessage, 36)}</Text>
          </Tooltip>
        ) : (
          <Text type="secondary">-</Text>
        );
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 180,
      render: (value: string) => new Date(value).toLocaleString(),
    },
  ];

  return (
    <Card>
      <Select
        style={{ width: 220, marginBottom: 16 }}
        placeholder="筛选确权状态"
        allowClear
        value={statusFilter}
        onChange={(value) => {
          setStatusFilter(value);
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
      >
        <Select.Option value="claim_requested">已请求</Select.Option>
        <Select.Option value="processing">处理中</Select.Option>
        <Select.Option value="claimed">已确权</Select.Option>
        <Select.Option value="anchored">已锚定</Select.Option>
        <Select.Option value="failed">失败</Select.Option>
      </Select>

      <Table
        columns={columns}
        dataSource={jobs}
        rowKey="id"
        loading={loading}
        scroll={{ x: 1450 }}
        pagination={{
          current: pagination.page,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
          onChange: (page, pageSize) =>
            setPagination((prev) => ({
              ...prev,
              page,
              pageSize,
            })),
        }}
      />
    </Card>
  );
}
