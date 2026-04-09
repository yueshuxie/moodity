import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';
import type { AdminPresetOption } from '../../types';

type PresetCategory =
  | 'emotion'
  | 'scene'
  | 'style'
  | 'instrument'
  | 'tempo'
  | 'weather'
  | 'time_of_day';

type CategoryFilter = 'all' | PresetCategory;

type PresetOptionFormValues = {
  category: PresetCategory;
  code: string;
  enabled: boolean;
  displayOrder: number;
  icon?: string;
  zhName: string;
  enName: string;
  zhDescription?: string;
  enDescription?: string;
  themeId?: string;
  themeVersion?: number;
  primaryColor?: string;
  secondaryColor?: string;
  gradientDirection?: string;
  particleType?: string;
  metadataJson: string;
};

const CATEGORY_OPTIONS: Array<{ label: string; value: PresetCategory }> = [
  { label: '情绪', value: 'emotion' },
  { label: '场景', value: 'scene' },
  { label: '风格', value: 'style' },
  { label: '乐器', value: 'instrument' },
  { label: '节奏', value: 'tempo' },
  { label: '天气', value: 'weather' },
  { label: '时段', value: 'time_of_day' },
];

function formatDate(value?: string) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleString();
}

function stringifyJson(value: unknown) {
  if (!value || (typeof value === 'object' && Object.keys(value as Record<string, unknown>).length === 0)) {
    return '{}';
  }

  return JSON.stringify(value, null, 2);
}

function parseJsonField(value: string, fieldName: string): Record<string, unknown> {
  const source = value.trim();
  if (!source) {
    return {};
  }

  try {
    const parsed = JSON.parse(source);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('必须是 JSON object');
    }

    return parsed as Record<string, unknown>;
  } catch {
    throw new Error(`${fieldName} 不是合法的 JSON object`);
  }
}

export default function PresetOptions() {
  const [form] = Form.useForm<PresetOptionFormValues>();
  const [items, setItems] = useState<AdminPresetOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [enabledFilter, setEnabledFilter] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadPresetOptions = async () => {
    setLoading(true);
    try {
      const data = await api.getPresetOptions({
        page: pagination.page,
        pageSize: pagination.pageSize,
        category: categoryFilter === 'all' ? undefined : categoryFilter,
        search: search || undefined,
        enabled:
          enabledFilter === 'all'
            ? undefined
            : enabledFilter === 'enabled',
      });

      setItems(data.items || []);
      setPagination((prev) => ({
        ...prev,
        total: data.pagination?.total || 0,
      }));
    } catch {
      message.error('获取基础预设失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPresetOptions();
  }, [pagination.page, pagination.pageSize, search, categoryFilter, enabledFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    form.setFieldsValue({
      category: categoryFilter === 'all' ? 'emotion' : categoryFilter,
      code: '',
      enabled: true,
      displayOrder: items.length + 1,
      icon: '',
      zhName: '',
      enName: '',
      zhDescription: '',
      enDescription: '',
      themeId: '',
      themeVersion: 1,
      primaryColor: '',
      secondaryColor: '',
      gradientDirection: '135deg',
      particleType: 'default',
      metadataJson: '{}',
    });
    setModalOpen(true);
  };

  const openEditModal = async (id: string) => {
    setSaving(true);
    try {
      const detail = await api.getPresetOptionDetail(id);
      setEditingId(id);
      form.setFieldsValue({
        category: detail.category,
        code: detail.code,
        enabled: detail.enabled,
        displayOrder: detail.displayOrder,
        icon: detail.icon || '',
        zhName: detail.names?.zh || '',
        enName: detail.names?.en || '',
        zhDescription: detail.descriptions?.zh || '',
        enDescription: detail.descriptions?.en || '',
        themeId: detail.themeId || '',
        themeVersion: detail.themeVersion || 1,
        primaryColor: detail.primaryColor || '',
        secondaryColor: detail.secondaryColor || '',
        gradientDirection: detail.gradientDirection || '',
        particleType: detail.particleType || '',
        metadataJson: stringifyJson(detail.metadata),
      });
      setModalOpen(true);
    } catch {
      message.error('获取基础预设详情失败');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const basePayload = {
        code: values.code,
        enabled: values.enabled,
        displayOrder: values.displayOrder,
        icon: values.icon?.trim() || undefined,
        names: {
          zh: values.zhName.trim(),
          en: values.enName.trim(),
        },
        descriptions: {
          zh: values.zhDescription?.trim() || '',
          en: values.enDescription?.trim() || '',
        },
        themeId: values.themeId?.trim() || undefined,
        themeVersion: values.themeVersion || undefined,
        primaryColor: values.primaryColor?.trim() || undefined,
        secondaryColor: values.secondaryColor?.trim() || undefined,
        gradientDirection: values.gradientDirection?.trim() || undefined,
        particleType: values.particleType?.trim() || undefined,
        metadata: parseJsonField(values.metadataJson, 'metadata'),
      };

      setSaving(true);
      if (editingId) {
        await api.updatePresetOption(editingId, basePayload);
        message.success('基础预设已更新');
      } else {
        await api.createPresetOption({
          category: values.category,
          ...basePayload,
        });
        message.success('基础预设已创建');
      }

      setModalOpen(false);
      form.resetFields();
      await loadPresetOptions();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnsType<AdminPresetOption> = useMemo(
    () => [
      {
        title: '分类',
        dataIndex: 'category',
        width: 110,
        render: (value: PresetCategory) =>
          CATEGORY_OPTIONS.find((item) => item.value === value)?.label || value,
      },
      {
        title: '顺序',
        dataIndex: 'displayOrder',
        width: 80,
      },
      {
        title: 'Code',
        dataIndex: 'code',
        width: 180,
      },
      {
        title: '中文名',
        dataIndex: ['names', 'zh'],
        width: 140,
      },
      {
        title: '英文名',
        dataIndex: ['names', 'en'],
        width: 180,
      },
      {
        title: '状态',
        dataIndex: 'enabled',
        width: 90,
        render: (value: boolean) =>
          value ? <Tag color="green">启用</Tag> : <Tag color="default">停用</Tag>,
      },
      {
        title: '图标',
        dataIndex: 'icon',
        width: 90,
        render: (value?: string | null) => value || '-',
      },
      {
        title: '主题',
        key: 'theme',
        width: 180,
        render: (_, record) =>
          record.primaryColor && record.secondaryColor ? (
            <Space size={8}>
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: record.primaryColor,
                  display: 'inline-block',
                  border: '1px solid #d9d9d9',
                }}
              />
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: record.secondaryColor,
                  display: 'inline-block',
                  border: '1px solid #d9d9d9',
                }}
              />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {record.gradientDirection || 'default'}
              </Typography.Text>
            </Space>
          ) : (
            '-'
          ),
      },
      {
        title: '更新时间',
        dataIndex: 'updatedAt',
        width: 180,
        render: (value?: string) => formatDate(value),
      },
      {
        title: '操作',
        key: 'action',
        width: 100,
        fixed: 'right',
        render: (_, record) => (
          <Button type="link" onClick={() => void openEditModal(record.id)}>
            编辑
          </Button>
        ),
      },
    ],
    [items],
  );

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card>
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space wrap>
            <Select
              value={categoryFilter}
              style={{ width: 180 }}
              onChange={(value) => {
                setPagination((prev) => ({ ...prev, page: 1 }));
                setCategoryFilter(value);
              }}
              options={[
                { label: '全部分类', value: 'all' },
                ...CATEGORY_OPTIONS,
              ]}
            />
            <Input.Search
              allowClear
              placeholder="搜索 code / 名称 / 描述"
              style={{ width: 260 }}
              onSearch={(value) => {
                setPagination((prev) => ({ ...prev, page: 1 }));
                setSearch(value.trim());
              }}
            />
            <Select
              value={enabledFilter}
              style={{ width: 140 }}
              onChange={(value) => {
                setPagination((prev) => ({ ...prev, page: 1 }));
                setEnabledFilter(value);
              }}
              options={[
                { label: '全部状态', value: 'all' },
                { label: '仅启用', value: 'enabled' },
                { label: '仅停用', value: 'disabled' },
              ]}
            />
          </Space>
          <Button type="primary" onClick={openCreateModal}>
            新建基础预设
          </Button>
        </Space>
      </Card>

      <Card>
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={items}
          scroll={{ x: 1400 }}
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

      <Modal
        title={editingId ? '编辑基础预设' : '新建基础预设'}
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          form.resetFields();
        }}
        onOk={() => void handleSubmit()}
        confirmLoading={saving}
        width={920}
        destroyOnClose
      >
        <Typography.Paragraph type="secondary">
          Layer 2 基础预设对应用户实际可选项。情绪类建议维护主题字段，其他分类可按需填写 `icon` 和 `metadata`。
        </Typography.Paragraph>

        <Form form={form} layout="vertical" initialValues={{ enabled: true, displayOrder: 1, category: 'emotion' }}>
          <Space size={16} style={{ width: '100%' }} align="start">
            <Form.Item
              label="分类"
              name="category"
              style={{ width: 180 }}
              rules={[{ required: true, message: '请选择分类' }]}
            >
              <Select
                disabled={Boolean(editingId)}
                options={CATEGORY_OPTIONS}
              />
            </Form.Item>
            <Form.Item
              label="Code"
              name="code"
              style={{ flex: 1 }}
              rules={[{ required: true, message: '请输入 code' }]}
            >
              <Input placeholder="melancholy" />
            </Form.Item>
            <Form.Item label="显示顺序" name="displayOrder" style={{ width: 140 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="启用" name="enabled" valuePropName="checked" style={{ width: 120 }}>
              <Switch />
            </Form.Item>
            <Form.Item label="图标 / Emoji" name="icon" style={{ width: 140 }}>
              <Input placeholder="🌙" maxLength={32} />
            </Form.Item>
          </Space>

          <Space size={16} style={{ width: '100%' }} align="start">
            <Form.Item
              label="中文名"
              name="zhName"
              style={{ flex: 1 }}
              rules={[{ required: true, message: '请输入中文名' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              label="英文名"
              name="enName"
              style={{ flex: 1 }}
              rules={[{ required: true, message: '请输入英文名' }]}
            >
              <Input />
            </Form.Item>
          </Space>

          <Space size={16} style={{ width: '100%' }} align="start">
            <Form.Item label="中文描述" name="zhDescription" style={{ flex: 1 }}>
              <Input.TextArea rows={3} />
            </Form.Item>
            <Form.Item label="英文描述" name="enDescription" style={{ flex: 1 }}>
              <Input.TextArea rows={3} />
            </Form.Item>
          </Space>

          <Space size={16} style={{ width: '100%' }} align="start">
            <Form.Item label="Theme ID" name="themeId" style={{ flex: 1 }}>
              <Input placeholder="emotion-melancholy" />
            </Form.Item>
            <Form.Item label="Theme Version" name="themeVersion" style={{ width: 160 }}>
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Particle Type" name="particleType" style={{ width: 180 }}>
              <Input placeholder="default" />
            </Form.Item>
          </Space>

          <Space size={16} style={{ width: '100%' }} align="start">
            <Form.Item label="Primary Color" name="primaryColor" style={{ flex: 1 }}>
              <Input placeholder="#4F46E5" />
            </Form.Item>
            <Form.Item label="Secondary Color" name="secondaryColor" style={{ flex: 1 }}>
              <Input placeholder="#9333EA" />
            </Form.Item>
            <Form.Item label="Gradient Direction" name="gradientDirection" style={{ width: 180 }}>
              <Input placeholder="135deg" />
            </Form.Item>
          </Space>

          <Form.Item
            label="Metadata JSON"
            name="metadataJson"
            rules={[{ required: true, message: '请输入 metadata JSON' }]}
          >
            <Input.TextArea rows={6} style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
