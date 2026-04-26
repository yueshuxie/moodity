import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, PauseCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { Button, Card, Descriptions, Empty, message, Skeleton, Space, Tag, Typography } from 'antd';
import api from '../../services/api';
import type { AdminMusicDetail } from '../../types';

function formatDate(value?: string | null) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleString();
}

function formatDuration(value?: number | null) {
  if (!value || value <= 0) {
    return '-';
  }

  const minutes = Math.floor(value / 60);
  const seconds = value % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function MusicDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [music, setMusic] = useState<AdminMusicDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    api.getMusicDetail(id)
      .then((data) => setMusic(data))
      .catch(() => {
        message.error('获取音乐详情失败');
        setMusic(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const lyricDisplay = useMemo(() => {
    if (!music?.lyrics) {
      return '暂无歌词';
    }

    return music.lyrics === '[instrumental]' ? '纯音乐 / Instrumental' : music.lyrics;
  }, [music?.lyrics]);

  const resolvedConfigDisplay = useMemo(() => {
    if (!music?.resolvedConfig || Object.keys(music.resolvedConfig).length === 0) {
      return null;
    }

    return JSON.stringify(music.resolvedConfig, null, 2);
  }, [music?.resolvedConfig]);

  const llmPackageInputDisplay = useMemo(() => {
    const aiInputs = music?.aiInputs;
    if (!aiInputs) {
      return null;
    }

    const packageInput = aiInputs.llmPackageInput || aiInputs.promptOptimizationLlmInput;
    return packageInput ? JSON.stringify(packageInput, null, 2) : null;
  }, [music?.aiInputs]);

  const llmPackageOutputDisplay = useMemo(() => {
    const aiInputs = music?.aiInputs;
    if (!aiInputs) {
      return null;
    }

    return aiInputs.llmPackageOutput
      ? JSON.stringify(aiInputs.llmPackageOutput, null, 2)
      : null;
  }, [music?.aiInputs]);

  const minimaxFinalInputDisplay = useMemo(() => {
    if (!music?.aiInputs?.minimaxFinalInput) {
      return null;
    }

    return JSON.stringify(music.aiInputs.minimaxFinalInput, null, 2);
  }, [music?.aiInputs?.minimaxFinalInput]);

  const handleTogglePlay = async () => {
    if (!audioRef.current || !music?.audioUrl) {
      message.error('该音乐暂无可播放音频');
      return;
    }

    if (audioRef.current.paused) {
      try {
        await audioRef.current.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
        message.error('播放失败');
      }
      return;
    }

    audioRef.current.pause();
    setPlaying(false);
  };

  if (loading) {
    return <Skeleton active paragraph={{ rows: 12 }} />;
  }

  if (!music) {
    return (
      <Card>
        <Empty description="未找到音乐详情" />
      </Card>
    );
  }

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Space>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/musics')}>
          返回列表
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          音乐详情
        </Typography.Title>
      </Space>

      <Card
        title={music.title}
        extra={
          <Space>
            <Tag color={music.visibility === 'Public' ? 'green' : 'default'}>{music.visibility}</Tag>
            <Tag color={music.moderationStatus === 'Normal' ? 'blue' : 'orange'}>{music.moderationStatus}</Tag>
          </Space>
        }
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="ID" span={2}>{music.id}</Descriptions.Item>
            <Descriptions.Item label="作者">{music.author?.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="作者邮箱">{music.author?.email || '-'}</Descriptions.Item>
            <Descriptions.Item label="Provider">{music.provider || '-'}</Descriptions.Item>
            <Descriptions.Item label="时长">{formatDuration(music.duration)}</Descriptions.Item>
            <Descriptions.Item label="情绪">{music.emotionType || '-'}</Descriptions.Item>
            <Descriptions.Item label="场景">{music.scenePreset || '-'}</Descriptions.Item>
            <Descriptions.Item label="风格">{music.style || '-'}</Descriptions.Item>
            <Descriptions.Item label="Mood Scene ID" span={2}>{music.moodSceneId || '-'}</Descriptions.Item>
            <Descriptions.Item label="生成任务">{music.generationJobId || '-'}</Descriptions.Item>
            <Descriptions.Item label="生成成本">{music.generationCost ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="播放数">{music.playCount ?? 0}</Descriptions.Item>
            <Descriptions.Item label="共鸣数">{music.resonanceCount ?? 0}</Descriptions.Item>
            <Descriptions.Item label="收藏数">{music.favoriteCount ?? 0}</Descriptions.Item>
            <Descriptions.Item label="发布时间">{formatDate(music.publishedAt)}</Descriptions.Item>
            <Descriptions.Item label="创建时间">{formatDate(music.createdAt)}</Descriptions.Item>
            <Descriptions.Item label="更新时间">{formatDate(music.updatedAt)}</Descriptions.Item>
            <Descriptions.Item label="版权状态">{music.isCertified ? '已确权' : '未确权'}</Descriptions.Item>
            <Descriptions.Item label="证书 ID">{music.certificateId || '-'}</Descriptions.Item>
            <Descriptions.Item label="主题">{music.themeId || '-'}</Descriptions.Item>
            <Descriptions.Item label="主题版本">{music.themeVersion ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="视觉种子">{music.visualSeed ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="粒子类型">{music.particleType || '-'}</Descriptions.Item>
          </Descriptions>

          <div>
            <Card size="small" title="描述" style={{ marginTop: 8 }}>
              <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                {music.description || '暂无描述'}
              </Typography.Paragraph>
            </Card>
          </div>

          <div>
            <Card size="small" title="歌词" style={{ marginTop: 8 }}>
              <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                {lyricDisplay}
              </Typography.Paragraph>
            </Card>
          </div>

          <div>
            <Card size="small" title="Prompt" style={{ marginTop: 8 }}>
              <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                {music.generationPrompt || '暂无 Prompt'}
              </Typography.Paragraph>
            </Card>
          </div>

          <div>
            <Typography.Text strong>标签</Typography.Text>
            <Card size="small" style={{ marginTop: 8 }}>
              <Space wrap>
                {(music.tags || []).length > 0
                  ? music.tags!.map((tag) => <Tag key={tag}>{tag}</Tag>)
                  : <Typography.Text type="secondary">暂无标签</Typography.Text>}
              </Space>
            </Card>
          </div>

          <div>
            <Typography.Text strong>Resolved Config</Typography.Text>
            <Card size="small" style={{ marginTop: 8 }}>
              {resolvedConfigDisplay ? (
                <Typography.Paragraph
                  style={{ whiteSpace: 'pre-wrap', marginBottom: 0, fontFamily: 'monospace' }}
                >
                  {resolvedConfigDisplay}
                </Typography.Paragraph>
              ) : (
                <Typography.Text type="secondary">暂无 resolved config</Typography.Text>
              )}
            </Card>
          </div>

          <div>
            <Typography.Text strong>LLM Package Input</Typography.Text>
            <Card size="small" style={{ marginTop: 8 }}>
              {llmPackageInputDisplay ? (
                <Typography.Paragraph
                  style={{ whiteSpace: 'pre-wrap', marginBottom: 0, fontFamily: 'monospace' }}
                >
                  {llmPackageInputDisplay}
                </Typography.Paragraph>
              ) : (
                <Typography.Text type="secondary">暂无 LLM package 输入</Typography.Text>
              )}
            </Card>
          </div>

          <div>
            <Typography.Text strong>LLM Package Output</Typography.Text>
            <Card size="small" style={{ marginTop: 8 }}>
              {llmPackageOutputDisplay ? (
                <Typography.Paragraph
                  style={{ whiteSpace: 'pre-wrap', marginBottom: 0, fontFamily: 'monospace' }}
                >
                  {llmPackageOutputDisplay}
                </Typography.Paragraph>
              ) : (
                <Typography.Text type="secondary">暂无 LLM package 输出</Typography.Text>
              )}
            </Card>
          </div>

          <div>
            <Typography.Text strong>MiniMax Final Input</Typography.Text>
            <Card size="small" style={{ marginTop: 8 }}>
              {minimaxFinalInputDisplay ? (
                <Typography.Paragraph
                  style={{ whiteSpace: 'pre-wrap', marginBottom: 0, fontFamily: 'monospace' }}
                >
                  {minimaxFinalInputDisplay}
                </Typography.Paragraph>
              ) : (
                <Typography.Text type="secondary">暂无 MiniMax 最终输入</Typography.Text>
              )}
            </Card>
          </div>

          <div>
            <Space style={{ marginBottom: 8 }}>
              <Typography.Text strong>音频播放</Typography.Text>
              <Button
                type={playing ? 'primary' : 'default'}
                shape="circle"
                icon={playing ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={handleTogglePlay}
                disabled={!music.audioUrl}
              />
            </Space>
            {music.audioUrl ? (
              <audio
                ref={audioRef}
                controls
                style={{ width: '100%' }}
                src={music.audioUrl}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onError={() => {
                  setPlaying(false);
                  message.error('播放失败');
                }}
              />
            ) : (
              <Typography.Text type="secondary">暂无可播放音频</Typography.Text>
            )}
          </div>
        </Space>
      </Card>
    </Space>
  );
}
