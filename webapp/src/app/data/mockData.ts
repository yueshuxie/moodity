import { buildPublicUrl } from "../services/share";

export interface Music {
  id: string;
  title: string;
  description: string;
  tags: string[];
  author: string;
  authorAvatar: string;
  authorId?: string; // 作者ID，用于判断是否是自己的音乐
  createdAt: string;
  duration: number; // in seconds
  resonanceCount: number;
  isCertified: boolean;
  hasCopyright?: boolean; // 是否已申请版权
  isResonated: boolean;
  isFavorited: boolean;
  emotionColor: string; // gradient color for background
  visibility: 'private' | 'shared' | 'public'; // 可见性状态
  shareLink?: string; // 分享链接（仅当 visibility 为 'shared' 或 'public' 时有值）
}

export interface User {
  id?: string; // 用户ID
  name: string;
  avatar: string;
  bio?: string; // 个人简介
  musicCount: number;
  certifiedCount: number;
  favoriteCount: number;
  followersCount: number; // 粉丝数
  followingCount: number; // 关注数
  hasSetupCreatorInfo: boolean;
  isFollowing?: boolean; // 当前用户是否已关注该用户
}

// Mock user data (当前登录用户)
export const mockUser: User = {
  id: "user123",
  name: "张三",
  avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop",
  bio: "用音乐记录每一个情绪瞬间 🎵",
  musicCount: 15, // 更新：现在有15首创作
  certifiedCount: 6, // 更新：6首已确权 (m1, m3, m6, m8, m11, m14)
  favoriteCount: 5,
  followersCount: 156,
  followingCount: 89,
  hasSetupCreatorInfo: true,
};

// Mock other users data
export const mockUsers: Record<string, User> = {
  userA: {
    id: "userA",
    name: "用户A",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop",
    bio: "失眠患者，深夜音乐创作者 🌙",
    musicCount: 45,
    certifiedCount: 12,
    favoriteCount: 23,
    followersCount: 892,
    followingCount: 234,
    hasSetupCreatorInfo: true,
    isFollowing: false,
  },
  userB: {
    id: "userB",
    name: "用户B",
    avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop",
    bio: "雨天、咖啡、音乐 ☕🎶",
    musicCount: 28,
    certifiedCount: 8,
    favoriteCount: 15,
    followersCount: 445,
    followingCount: 178,
    hasSetupCreatorInfo: true,
    isFollowing: true,
  },
  userC: {
    id: "userC",
    name: "用户C",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop",
    bio: "打工人的情绪出口 💼",
    musicCount: 67,
    certifiedCount: 34,
    favoriteCount: 45,
    followersCount: 1234,
    followingCount: 567,
    hasSetupCreatorInfo: true,
    isFollowing: false,
  },
  userD: {
    id: "userD",
    name: "用户D",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop",
    bio: "周末音乐家 🎉",
    musicCount: 34,
    certifiedCount: 15,
    favoriteCount: 28,
    followersCount: 678,
    followingCount: 321,
    hasSetupCreatorInfo: true,
    isFollowing: true,
  },
  userE: {
    id: "userE",
    name: "用户E",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop",
    bio: "怀旧情绪收集者 📻",
    musicCount: 52,
    certifiedCount: 28,
    favoriteCount: 36,
    followersCount: 956,
    followingCount: 412,
    hasSetupCreatorInfo: true,
    isFollowing: false,
  },
};

// 关注列表（当前用户关注的人）
export const mockFollowingList: User[] = [
  mockUsers.userB,
  mockUsers.userD,
];

// 粉丝列表（关注当前用户的人）
export const mockFollowersList: User[] = [
  mockUsers.userA,
  mockUsers.userC,
  mockUsers.userE,
  {
    id: "userF",
    name: "用户F",
    avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop",
    bio: "音乐爱好者",
    musicCount: 12,
    certifiedCount: 3,
    favoriteCount: 8,
    followersCount: 234,
    followingCount: 145,
    hasSetupCreatorInfo: true,
    isFollowing: false,
  },
];

// Mock music data
export const mockMusicList: Music[] = [
  {
    id: "1",
    title: "失眠的夜晚",
    description: "又是一个睡不着的凌晨三点...",
    tags: ["失眠", "孤独", "深夜"],
    author: "用户A",
    authorAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop",
    authorId: "userA",
    createdAt: "2026-03-21T03:00:00",
    duration: 30,
    resonanceCount: 328,
    isCertified: true,
    hasCopyright: true, // 已确权
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-indigo-900 via-purple-900 to-blue-900",
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-1'),
  },
  {
    id: "2",
    title: "下雨的午后",
    description: "窗外的雨声，像是在诉说什么",
    tags: ["平静", "治愈", "雨天"],
    author: "用户B",
    authorAvatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop",
    authorId: "userB",
    createdAt: "2026-03-21T14:30:00",
    duration: 45,
    resonanceCount: 156,
    isCertified: false,
    hasCopyright: false, // 未确权
    isResonated: true,
    isFavorited: false,
    emotionColor: "from-gray-600 via-slate-700 to-blue-800",
    visibility: 'shared',
    shareLink: buildPublicUrl('/share/mock-2'),
  },
  {
    id: "3",
    title: "终于下班了",
    description: "今天真的好累，但还是撑过来了",
    tags: ["疲惫", "释放", "治愈"],
    author: "用户C",
    authorAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop",
    authorId: "userC",
    createdAt: "2026-03-21T18:00:00",
    duration: 20,
    resonanceCount: 892,
    isCertified: true,
    hasCopyright: true, // 已确权
    isResonated: false,
    isFavorited: true,
    emotionColor: "from-orange-800 via-red-800 to-pink-900",
    visibility: 'private',
  },
  {
    id: "4",
    title: "周末的早晨",
    description: "不用设闹钟的感觉真好",
    tags: ["放松", "快乐", "周末"],
    author: "用户D",
    authorAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop",
    authorId: "userD",
    createdAt: "2026-03-22T09:30:00",
    duration: 35,
    resonanceCount: 445,
    isCertified: false,
    hasCopyright: false, // 未确权
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-yellow-400 via-orange-400 to-pink-400",
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-4'),
  },
  {
    id: "5",
    title: "想念你的时刻",
    description: "如果时光能倒流...",
    tags: ["思念", "伤感", "回忆"],
    author: "用户E",
    authorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop",
    authorId: "userE",
    createdAt: "2026-03-21T22:15:00",
    duration: 50,
    resonanceCount: 621,
    isCertified: true,
    hasCopyright: true, // 已确权
    isResonated: true,
    isFavorited: true,
    emotionColor: "from-purple-900 via-pink-900 to-rose-900",
    visibility: 'shared',
    shareLink: buildPublicUrl('/share/mock-5'),
  },
];

// My music list (user's own creations)
export const myMusicList: Music[] = [
  // === 深夜失眠系列 ===
  {
    id: "m1",
    title: "失眠的夜晚",
    description: "又是一个睡不着的凌晨三点...",
    tags: ["失眠", "孤独", "深夜"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-21T03:00:00",
    duration: 30,
    resonanceCount: 328,
    isCertified: true,
    hasCopyright: true,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-indigo-900 via-purple-900 to-blue-900", // 深夜失眠
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-m1'),
  },
  
  // === 雨天忧郁系列 ===
  {
    id: "m2",
    title: "雨天的思绪",
    description: "窗外的雨声，让人陷入回忆",
    tags: ["孤独", "平静", "雨天"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-20T14:30:00",
    duration: 42,
    resonanceCount: 156,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-slate-700 via-gray-700 to-blue-700", // 雨天忧郁
    visibility: 'private',
  },
  
  // === 元气早晨系列 ===
  {
    id: "m3",
    title: "周末的早晨",
    description: "阳光洒进房间，美好的一天开始了",
    tags: ["快乐", "周末", "温暖"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-19T09:00:00",
    duration: 35,
    resonanceCount: 445,
    isCertified: true,
    hasCopyright: true,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-orange-400 via-yellow-400 to-amber-400", // 元气早晨
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-m3'),
  },
  
  // === 通勤时光系列 ===
  {
    id: "m4",
    title: "地铁上的我",
    description: "戴上耳机，隔离喧嚣的世界",
    tags: ["平静", "通勤", "日常"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-18T08:30:00",
    duration: 28,
    resonanceCount: 234,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-teal-600 via-cyan-600 to-blue-600", // 通勤时光
    visibility: 'shared',
    shareLink: buildPublicUrl('/share/mock-m4'),
  },
  
  // === 工作专注系列 ===
  {
    id: "m5",
    title: "deadline前的专注",
    description: "咖啡配代码，效率拉满",
    tags: ["平静", "工作", "专注"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-17T15:00:00",
    duration: 55,
    resonanceCount: 89,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-gray-600 via-slate-600 to-zinc-600", // 工作专注
    visibility: 'private',
  },
  
  // === 周末狂欢系列 ===
  {
    id: "m6",
    title: "释放的周五夜",
    description: "终于可以放飞自我了！",
    tags: ["兴奋", "快乐", "周末"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-14T20:30:00",
    duration: 38,
    resonanceCount: 567,
    isCertified: true,
    hasCopyright: true,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-pink-600 via-rose-600 to-red-600", // 周末狂欢
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-m6'),
  },
  
  // === 咖啡时光系列 ===
  {
    id: "m7",
    title: "慵懒的下午茶",
    description: "在咖啡馆的角落，享受这片刻宁静",
    tags: ["平静", "治愈", "咖啡馆"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-13T16:00:00",
    duration: 48,
    resonanceCount: 198,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-amber-700 via-orange-700 to-yellow-700", // 咖啡时光
    visibility: 'shared',
    shareLink: buildPublicUrl('/share/mock-m7'),
  },
  
  // === 思念时刻系列 ===
  {
    id: "m8",
    title: "想念你的夜晚",
    description: "如果时光能够倒流...",
    tags: ["思念", "伤感", "孤独"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-12T22:00:00",
    duration: 52,
    resonanceCount: 621,
    isCertified: true,
    hasCopyright: true,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-pink-800 via-purple-800 to-fuchsia-800", // 思念时刻
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-m8'),
  },
  
  // === 治愈时刻系列 ===
  {
    id: "m9",
    title: "静心的时光",
    description: "深呼吸，一切都会好起来的",
    tags: ["治愈", "平静", "独处"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-11T17:30:00",
    duration: 45,
    resonanceCount: 312,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-emerald-600 via-green-600 to-teal-600", // 治愈时刻
    visibility: 'private',
  },
  
  // === 运动能量系列 ===
  {
    id: "m10",
    title: "晨跑的节奏",
    description: "汗水挥洒，活力满满",
    tags: ["兴奋", "快乐", "运动"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-10T07:00:00",
    duration: 33,
    resonanceCount: 278,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-red-600 via-orange-600 to-yellow-600", // 运动能量
    visibility: 'shared',
    shareLink: buildPublicUrl('/share/mock-m10'),
  },
  
  // === 焦虑系列 ===
  {
    id: "m11",
    title: "焦虑的深夜",
    description: "担心明天会不会又出岔子...",
    tags: ["焦虑", "失眠", "压力"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-09T01:30:00",
    duration: 40,
    resonanceCount: 445,
    isCertified: true,
    hasCopyright: true,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-orange-900 via-red-900 to-amber-900", // 焦虑橙红
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-m11'),
  },
  
  // === 混合情绪 - 疲惫但释放 ===
  {
    id: "m12",
    title: "终于下班了",
    description: "累但是开心，今天辛苦了自己",
    tags: ["疲惫", "释放", "治愈"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-08T18:30:00",
    duration: 25,
    resonanceCount: 892,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-orange-500 via-pink-400 to-purple-300", // 下班时分
    visibility: 'private',
  },
  
  // === 混合情绪 - 宁静黎明 ===
  {
    id: "m13",
    title: "清晨的希望",
    description: "太阳升起，新的开始",
    tags: ["平静", "希望", "治愈"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-07T05:30:00",
    duration: 38,
    resonanceCount: 156,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-orange-300 via-pink-200 to-yellow-100", // 宁静黎明
    visibility: 'shared',
    shareLink: buildPublicUrl('/share/mock-m13'),
  },
  
  // === 极端情绪 - 深度孤独 ===
  {
    id: "m14",
    title: "一个人的世界",
    description: "有时候，孤独也是一种力量",
    tags: ["孤独", "深夜", "独处"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-06T23:00:00",
    duration: 58,
    resonanceCount: 234,
    isCertified: true,
    hasCopyright: true,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-blue-900 via-indigo-800 to-purple-900", // 孤单夜晚
    visibility: 'public',
    shareLink: buildPublicUrl('/share/mock-m14'),
  },
  
  // === 极端情绪 - 超级快乐 ===
  {
    id: "m15",
    title: "中奖的心情",
    description: "今天运气爆棚，开心到飞起！",
    tags: ["快乐", "兴奋", "激动"],
    author: "张三",
    authorAvatar: mockUser.avatar,
    authorId: "user123",
    createdAt: "2026-03-05T12:00:00",
    duration: 22,
    resonanceCount: 789,
    isCertified: false,
    hasCopyright: false,
    isResonated: false,
    isFavorited: false,
    emotionColor: "from-yellow-300 via-amber-300 to-orange-300", // 超级明亮
    visibility: 'private',
  },
];

// 当前登录用户的ID（用于判断是否是自己的音乐）
export const currentUserId = "user123";

// Preset emotion tags
export const presetEmotions = [
  { label: "失眠", color: "bg-indigo-600" },
  { label: "孤独", color: "bg-purple-600" },
  { label: "快乐", color: "bg-yellow-500" },
  { label: "平静", color: "bg-blue-500" },
  { label: "兴奋", color: "bg-red-500" },
  { label: "思念", color: "bg-pink-600" },
  { label: "治愈", color: "bg-green-500" },
  { label: "焦虑", color: "bg-orange-600" },
  { label: "愤怒", color: "bg-red-800" },
  { label: "自信", color: "bg-amber-500" },
  { label: "热血", color: "bg-orange-600" },
  { label: "伤心", color: "bg-rose-700" },
  { label: "释然", color: "bg-teal-500" },
  { label: "怀旧", color: "bg-amber-700" },
  { label: "甜蜜", color: "bg-pink-400" },
  { label: "暗黑", color: "bg-zinc-900" },
  { label: "破碎感", color: "bg-slate-700" },
];

// Preset scenarios
export const presetScenarios = [
  { code: "self_listening", label: "自己听听", icon: "🎧" },
  { code: "social_post", label: "发朋友圈", icon: "📱" },
  { code: "send_to_someone", label: "发给某个人", icon: "💌" },
  { code: "short_video", label: "短视频配乐", icon: "🎬" },
  { code: "live_voiceover", label: "直播/口播垫乐", icon: "🎙️" },
  { code: "cafe_restaurant", label: "咖啡厅/餐厅", icon: "☕" },
  { code: "store_bgm", label: "店铺/商场背景", icon: "🛍️" },
  { code: "fitness_running", label: "运动/健身", icon: "🏃" },
  { code: "bar_dj", label: "派对/DJ/现场", icon: "🪩" },
  { code: "brand_event", label: "品牌/活动宣传", icon: "📣" },
  { code: "street_square", label: "街头/广场", icon: "📢" },
];

// Preset music styles
export const presetMusicStyles = [
  { label: "氛围", icon: "🌫️" },
  { label: "电子", icon: "🎹" },
  { label: "古典", icon: "🎻" },
  { label: "爵士", icon: "🎺" },
  { label: "民谣", icon: "🎸" },
  { label: "流行", icon: "🎤" },
  { label: "摇滚", icon: "🤘" },
  { label: "嘻哈/说唱", icon: "🎧" },
  { label: "R&B", icon: "🎵" },
  { label: "蓝调", icon: "🎸" },
  { label: "实验", icon: "🔬" },
  { label: "EDM", icon: "🪩" },
  { label: "House/浩室", icon: "🏠" },
  { label: "Techno", icon: "⚙️" },
  { label: "Trap 电子", icon: "🔊" },
  { label: "Rap/说唱", icon: "🎙️" },
  { label: "Trap Rap", icon: "💥" },
  { label: "Drill", icon: "🧊" },
  { label: "Lo-fi", icon: "📻" },
  { label: "影视配乐", icon: "🎬" },
  { label: "Soul/灵魂", icon: "✨" },
  { label: "Funk/放克", icon: "🕺" },
  { label: "金属", icon: "⛓️" },
  { label: "朋克", icon: "⚡" },
  { label: "国风", icon: "🏮" },
  { label: "拉丁", icon: "💃" },
  { label: "雷鬼", icon: "🌴" },
];

// Preset instruments
export const presetInstruments = [
  { label: "钢琴", icon: "🎹" },
  { label: "吉他", icon: "🎸" },
  { label: "小提琴", icon: "🎻" },
  { label: "萨克斯", icon: ".sax" },
  { label: "鼓", icon: "🥁" },
  { label: "贝斯", icon: "🎸" },
  { label: "长笛", icon: "🪈" },
  { label: "合成器", icon: "🎛️" },
  { label: "人声", icon: "🎤" },
  { label: "弦乐", icon: "🎼" },
  { label: "大提琴", icon: "🎻" },
  { label: "口琴", icon: "🎶" },
  { label: "手风琴", icon: "🪗" },
  { label: "爱尔兰风笛", icon: "☘️" },
  { label: "锡笛", icon: "🪈" },
  { label: "班卓琴", icon: "🪕" },
];

// 节奏快慢选项
export const presetTempos = [
  { label: "缓慢", icon: "🐢" },
  { label: "中等", icon: "🚶" },
  { label: "快速", icon: "🏃" },
];

// 创作模板（用途型组合）
export interface PresetMoodScene {
  id: string;
  name: string;
  emoji: string;
  gradient: string; // 用于卡片和页面背景的渐变色
  cardGradient: string; // 用于卡片的渐变色
  description: string; // 模板描述
  defaults: {
    emotion: string;
    scenario: string;
    style: string;
    instrument: string;
    tempo: string;
  };
}

export const presetMoodScenes: PresetMoodScene[] = [
  {
    id: "fight-for-dream",
    name: "为梦想拼到底",
    emoji: "🚀",
    gradient: "from-amber-700 via-orange-600 to-red-600",
    cardGradient: "from-amber-500 via-orange-500 to-red-500",
    description: "高考、考研、冲刺、逆袭，适合给自己打气",
    defaults: {
      emotion: "passionate",
      scenario: "self_listening",
      style: "rock",
      instrument: "guitar",
      tempo: "fast",
    },
  },
  {
    id: "global-football-carnival",
    name: "绿茵全球狂欢",
    emoji: "⚽",
    gradient: "from-emerald-700 via-lime-600 to-yellow-500",
    cardGradient: "from-emerald-600 via-lime-500 to-yellow-500",
    description: "体育赛事、夺冠庆祝、全民欢呼",
    defaults: {
      emotion: "passionate",
      scenario: "bar_dj",
      style: "latin",
      instrument: "drums",
      tempo: "fast",
    },
  },
  {
    id: "antiwar-peace-anthem",
    name: "反战和平宣言",
    emoji: "🕊️",
    gradient: "from-stone-900 via-red-900 to-amber-700",
    cardGradient: "from-stone-800 via-red-800 to-amber-600",
    description: "反对战争机器，呼吁和平与尊严",
    defaults: {
      emotion: "angry",
      scenario: "street_square",
      style: "punk",
      instrument: "guitar",
      tempo: "medium",
    },
  },
  {
    id: "square-dance-together",
    name: "广场舞动起来",
    emoji: "💃",
    gradient: "from-orange-600 via-amber-500 to-lime-500",
    cardGradient: "from-orange-500 via-amber-400 to-lime-500",
    description: "群体同步、旋律上口，适合广场舞",
    defaults: {
      emotion: "happy",
      scenario: "fitness_running",
      style: "pop",
      instrument: "drums",
      tempo: "fast",
    },
  },
  {
    id: "breakup-letting-go",
    name: "分手后放不下",
    emoji: "💔",
    gradient: "from-rose-900 via-slate-800 to-violet-900",
    cardGradient: "from-rose-700 via-slate-700 to-violet-700",
    description: "伤心、舍不得，适合自己听或发给某个人",
    defaults: {
      emotion: "heartbroken",
      scenario: "send_to_someone",
      style: "folk",
      instrument: "guitar",
      tempo: "slow",
    },
  },
  {
    id: "social-mood-post",
    name: "开心想发朋友圈",
    emoji: "📱",
    gradient: "from-sky-600 via-cyan-500 to-emerald-500",
    cardGradient: "from-sky-500 via-cyan-500 to-emerald-500",
    description: "快乐更抓人，适合分享",
    defaults: {
      emotion: "happy",
      scenario: "social_post",
      style: "pop",
      instrument: "guitar",
      tempo: "fast",
    },
  },
  {
    id: "short-video-hook",
    name: "短视频开场炸一下",
    emoji: "🎬",
    gradient: "from-violet-700 via-fuchsia-600 to-orange-500",
    cardGradient: "from-violet-600 via-fuchsia-500 to-orange-500",
    description: "开头抓耳，适合剪辑",
    defaults: {
      emotion: "passionate",
      scenario: "short_video",
      style: "edm",
      instrument: "drums",
      tempo: "fast",
    },
  },
  {
    id: "anger-outburst-shout",
    name: "愤怒爆发你就喊",
    emoji: "🔥",
    gradient: "from-red-950 via-orange-900 to-zinc-950",
    cardGradient: "from-red-900 via-orange-800 to-zinc-900",
    description: "不服、压抑、委屈，直接喊出来",
    defaults: {
      emotion: "angry",
      scenario: "street_square",
      style: "punk",
      instrument: "guitar",
      tempo: "fast",
    },
  },
  {
    id: "urban-anxiety-release",
    name: "城市焦虑出口",
    emoji: "🏙️",
    gradient: "from-zinc-950 via-slate-800 to-orange-900",
    cardGradient: "from-zinc-900 via-slate-700 to-orange-800",
    description: "宣泄压力、烦闷和社会焦虑",
    defaults: {
      emotion: "anxious",
      scenario: "self_listening",
      style: "rap",
      instrument: "drums",
      tempo: "medium",
    },
  },
  {
    id: "sing-my-love-to-you",
    name: "我把表白唱给你",
    emoji: "💘",
    gradient: "from-pink-600 via-rose-500 to-orange-400",
    cardGradient: "from-pink-500 via-rose-500 to-orange-400",
    description: "喜欢、暗恋、表白、感谢",
    defaults: {
      emotion: "sweet",
      scenario: "send_to_someone",
      style: "rnb",
      instrument: "piano",
      tempo: "medium",
    },
  },
  {
    id: "chinese-style-passion-love",
    name: "国风热血表白",
    emoji: "🏮",
    gradient: "from-red-900 via-amber-700 to-stone-900",
    cardGradient: "from-red-800 via-amber-600 to-stone-800",
    description: "国风表达喜欢、誓言和心动",
    defaults: {
      emotion: "passionate",
      scenario: "send_to_someone",
      style: "chinese_style",
      instrument: "strings",
      tempo: "medium",
    },
  },
  {
    id: "live-voiceover-bed",
    name: "直播口播垫乐",
    emoji: "🎙️",
    gradient: "from-slate-700 via-cyan-700 to-blue-700",
    cardGradient: "from-slate-600 via-cyan-600 to-blue-600",
    description: "不抢人声，铺底耐听",
    defaults: {
      emotion: "calm",
      scenario: "live_voiceover",
      style: "lofi",
      instrument: "piano",
      tempo: "medium",
    },
  },
  {
    id: "cafe-restaurant-bgm",
    name: "咖啡馆暖场",
    emoji: "☕",
    gradient: "from-amber-800 via-orange-700 to-yellow-700",
    cardGradient: "from-amber-600 via-orange-600 to-yellow-600",
    description: "温暖松弛，适合空间播放",
    defaults: {
      emotion: "calm",
      scenario: "cafe_restaurant",
      style: "jazz",
      instrument: "piano",
      tempo: "medium",
    },
  },
  {
    id: "fitness-running",
    name: "健身跑步燃脂",
    emoji: "🏃",
    gradient: "from-red-700 via-orange-600 to-yellow-500",
    cardGradient: "from-red-600 via-orange-500 to-yellow-500",
    description: "节奏稳定，推动身体向前",
    defaults: {
      emotion: "passionate",
      scenario: "fitness_running",
      style: "edm",
      instrument: "drums",
      tempo: "fast",
    },
  },
  {
    id: "dj-live-party",
    name: "派对DJ现场",
    emoji: "🪩",
    gradient: "from-fuchsia-800 via-rose-700 to-orange-600",
    cardGradient: "from-fuchsia-600 via-rose-500 to-orange-500",
    description: "低频强烈，点燃现场",
    defaults: {
      emotion: "energetic",
      scenario: "bar_dj",
      style: "house",
      instrument: "synth",
      tempo: "fast",
    },
  },
  {
    id: "brand-event-promo",
    name: "品牌活动宣传",
    emoji: "📣",
    gradient: "from-blue-800 via-indigo-700 to-violet-700",
    cardGradient: "from-blue-600 via-indigo-500 to-violet-500",
    description: "开阔有记忆点，适合宣传",
    defaults: {
      emotion: "confident",
      scenario: "brand_event",
      style: "cinematic",
      instrument: "strings",
      tempo: "medium",
    },
  },
  {
    id: "personal-listening",
    name: "深夜自己听听",
    emoji: "🎧",
    gradient: "from-slate-800 via-blue-800 to-indigo-800",
    cardGradient: "from-slate-600 via-blue-600 to-indigo-600",
    description: "夜深时，戴上耳机整理心情",
    defaults: {
      emotion: "melancholy",
      scenario: "self_listening",
      style: "ambient",
      instrument: "piano",
      tempo: "slow",
    },
  },
  {
    id: "send-to-someone",
    name: "想念某个人",
    emoji: "💌",
    gradient: "from-rose-700 via-pink-600 to-fuchsia-600",
    cardGradient: "from-rose-500 via-pink-500 to-fuchsia-500",
    description: "思念、甜蜜或伤心，歌词更私人",
    defaults: {
      emotion: "romantic",
      scenario: "send_to_someone",
      style: "folk",
      instrument: "guitar",
      tempo: "slow",
    },
  },
];
