import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PauseCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { Table, Card, Tag, Button, Modal, Input, message, Space, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';

interface Music {
  id: string;
  title: string;
  generationPrompt?: string | null;
  audioUrl?: string | null;
  author: { name: string };
  visibility: string;
  moodSceneId?: string | null;
  resonanceCount: number;
  createdAt: string;
}

export default function Musics() {
  const navigate = useNavigate();
  const [musics, setMusics] = useState<Music[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });
  const [modal, setModal] = useState<{ visible: boolean; music: Music | null; reason: string }>({ visible: false, music: null, reason: '' });
  const [activeMusic, setActiveMusic] = useState<Music | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setLoading(true);
    api.getMusics({ page: pagination.page, pageSize: pagination.pageSize })
      .then(data => { setMusics(data.items || []); setPagination(p => ({ ...p, total: data.pagination?.total || 0 })); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [pagination.page, pagination.pageSize]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const handleTakedown = async () => {
    if (!modal.music || !modal.reason.trim()) { message.error('请填写原因'); return; }
    try {
      await api.takedownMusic(modal.music.id, modal.reason);
      message.success('下架成功');
      setModal({ visible: false, music: null, reason: '' });
    } catch { message.error('操作失败'); }
  };

  const handlePlay = async (music: Music) => {
    if (!music.audioUrl) {
      message.error('该音乐暂无可播放音频');
      return;
    }

    if (activeMusic?.id === music.id) {
      if (!audioRef.current) {
        return;
      }

      if (audioRef.current.paused) {
        try {
          await audioRef.current.play();
          setPlayingId(music.id);
        } catch {
          setPlayingId(null);
          message.error('播放失败');
        }
        return;
      }

      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }

    audioRef.current?.pause();
    setActiveMusic(music);
    setPlayingId(music.id);
  };

  const columns: ColumnsType<Music> = [
    {
      title: 'ID',
      dataIndex: 'id',
      width: 140,
      render: (value: string) => (
        <Tooltip title={value}>
          <span>{value.slice(0, 10)}</span>
        </Tooltip>
      ),
    },
    {
      title: '标题',
      dataIndex: 'title',
      width: 220,
      ellipsis: true,
      render: (_, record) => (
        <Button type="link" style={{ padding: 0 }} onClick={() => navigate(`/musics/${record.id}`)}>
          {record.title}
        </Button>
      ),
    },
    {
      title: '生成提示词',
      dataIndex: 'generationPrompt',
      width: 180,
      render: (value?: string | null) => (
        value ? (
          <Tooltip title={value}>
            <span>{value.length > 24 ? `${value.slice(0, 24)}...` : value}</span>
          </Tooltip>
        ) : '-'
      ),
    },
    { title: '作者', dataIndex: ['author', 'name'], width: 120 },
    {
      title: 'Mood Scene',
      dataIndex: 'moodSceneId',
      width: 180,
      render: (value?: string | null) => (
        value ? (
          <Tooltip title={value}>
            <span>{value.slice(0, 8)}</span>
          </Tooltip>
        ) : '-'
      ),
    },
    { title: '可见性', dataIndex: 'visibility', width: 80, render: v => <Tag color={v === 'Public' ? 'green' : 'default'}>{v}</Tag> },
    { title: '共鸣数', dataIndex: 'resonanceCount', width: 80 },
    { title: '创建时间', dataIndex: 'createdAt', width: 180, render: d => new Date(d).toLocaleString() },
    {
      title: '操作',
      key: 'action',
      width: 190,
      render: (_, r) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => navigate(`/musics/${r.id}`)}>详情</Button>
          <Tooltip title={playingId === r.id ? '暂停' : '播放'}>
            <Button
              type={playingId === r.id ? 'primary' : 'default'}
              shape="circle"
              icon={playingId === r.id ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={() => handlePlay(r)}
              disabled={!r.audioUrl}
            />
          </Tooltip>
          <Button type="link" size="small" danger onClick={() => setModal({ visible: true, music: r, reason: '' })}>下架</Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <Card><Table columns={columns} dataSource={musics} rowKey="id" loading={loading}
          pagination={{ current: pagination.page, pageSize: pagination.pageSize, total: pagination.total, showSizeChanger: true, showTotal: t => `共 ${t} 条`, onChange: (p, ps) => setPagination({ ...pagination, page: p, pageSize: ps }) }} /></Card>
        {activeMusic?.audioUrl && (
          <Card size="small" title="当前播放">
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              <Typography.Text strong>{activeMusic.title}</Typography.Text>
              <audio
                ref={audioRef}
                controls
                autoPlay
                style={{ width: '100%' }}
                src={activeMusic.audioUrl}
                onPlay={() => setPlayingId(activeMusic.id)}
                onPause={() => setPlayingId((current) => current === activeMusic.id ? null : current)}
                onEnded={() => setPlayingId(null)}
                onError={() => {
                  setPlayingId(null);
                  message.error('播放失败');
                }}
              />
            </Space>
          </Card>
        )}
      </Space>
      <Modal title="下架音乐" open={modal.visible} onCancel={() => setModal({ visible: false, music: null, reason: '' })} onOk={handleTakedown}>
        <p>音乐: {modal.music?.title}</p>
        <Input.TextArea rows={4} placeholder="请填写下架原因" value={modal.reason} onChange={e => setModal({ ...modal, reason: e.target.value })} style={{ marginTop: 16 }} />
      </Modal>
    </>
  );
}
