import { Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Menu, Avatar, Dropdown, theme } from 'antd';
import {
  DashboardOutlined,
  UserOutlined,
  CustomerServiceOutlined,
  FlagOutlined,
  CloudServerOutlined,
  DollarOutlined,
  SettingOutlined,
  FileTextOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../../stores/auth';
import type { MenuProps } from 'antd';

const { Header, Sider, Content } = Layout;

const emotionPresetIcon = (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 22,
      height: 22,
      borderRadius: 8,
      background: 'linear-gradient(135deg, #ff8a00 0%, #ff2d55 55%, #8b5cf6 100%)',
      boxShadow: '0 6px 14px rgba(255, 45, 85, 0.28)',
      fontSize: 14,
    }}
  >
    🎛️
  </span>
);

const moodSceneIcon = (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 22,
      height: 22,
      borderRadius: 8,
      background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 40%, #ec4899 100%)',
      boxShadow: '0 6px 14px rgba(59, 130, 246, 0.28)',
      fontSize: 14,
    }}
  >
    ✨
  </span>
);

const menuItems: MenuProps['items'] = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/users', icon: <UserOutlined />, label: '用户管理' },
  { key: '/musics', icon: <CustomerServiceOutlined />, label: '音乐管理' },
  { key: '/reports', icon: <FlagOutlined />, label: '举报管理' },
  { key: '/jobs/generation', icon: <CloudServerOutlined />, label: 'AI 生成任务' },
  { key: '/jobs/copyright', icon: <CloudServerOutlined />, label: '版权确权任务' },
  { key: '/costs', icon: <DollarOutlined />, label: '成本统计' },
  { key: '/preset-options', icon: emotionPresetIcon, label: '基础预设' },
  { key: '/mood-scenes', icon: moodSceneIcon, label: '情绪场景' },
  { key: '/rules', icon: <SettingOutlined />, label: '规则配置' },
  { key: '/audit-logs', icon: <FileTextOutlined />, label: '审计日志' },
];

export default function AdminLayout() {
  const { isAuthenticated, user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: () => {
        logout();
        navigate('/login');
      },
    },
  ];

  const getCurrentPageTitle = () => {
    const item = (menuItems ?? []).find((m) => m && 'key' in m && m.key === location.pathname);
    return (item && 'label' in item ? item.label : null) || '管理后台';
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        theme="light"
        style={{
          overflow: 'auto',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          borderRight: '1px solid #f0f0f0',
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            fontSize: 18,
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          🎵 管理后台
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout style={{ marginLeft: 200 }}>
        <Header
          style={{
            padding: '0 24px',
            background: colorBgContainer,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 500 }}>{getCurrentPageTitle()}</div>
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar icon={<UserOutlined />} />
              <span>{user?.name || '管理员'}</span>
            </div>
          </Dropdown>
        </Header>
        <Content
          style={{
            margin: 24,
            padding: 24,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
            minHeight: 'calc(100vh - 112px)',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
