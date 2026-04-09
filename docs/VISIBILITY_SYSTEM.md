# 作品可见性状态管理系统

## 概述

本系统实现了一个三状态的作品可见性管理机制，用于控制音乐作品在不同场景下的可见性。`visibility` 仅负责"谁能看到"，内容安全由独立的 `moderationStatus` 控制。

## 状态定义

### 1. Private（私密）
- **说明**：创作完成后的默认状态，仅创作者本人可见
- **可见范围**：
  - ✅ "我的"Tab（创作者自己）
  - ❌ 发现Tab
  - ❌ 用户主页（他人访问时）
- **操作**：
  - 可以"生成分享链接" → 变为 Shared
  - 可以"发布到发现" → 变为 Public

### 2. Shared（已分享）
- **说明**：已生成分享链接，可通过链接访问，但不在发现广场显示
- **可见范围**：
  - ✅ "我的"Tab（创作者自己）
  - ✅ 通过分享链接访问
  - ❌ 发现Tab
  - ❌ 用户主页（他人访问时）
- **操作**：
  - 可以"查看分享链接"
  - 可以"发布到发现" → 变为 Public

### 3. Public（公开）
- **说明**：已发布到发现广场，所有用户可见
- **可见范围**：
  - ✅ "我的"Tab（创作者自己）
  - ✅ 发现Tab（所有用户）
  - ✅ 用户主页（他人访问时）
  - ✅ 通过分享链接访问
- **操作**：
  - 可以"查看分享链接"
  - 可以"取消发布" → 变为 Shared

## 状态流转

```
创作完成 → Private（默认）
   ↓
生成分享链接 → Shared（可分享给朋友）
   ↓
发布到发现 → Public（公开到广场）
   ↓
取消发布 → Shared
   ↓
取消分享 → Private
```

## 数据结构

```typescript
interface Music {
  // ... 其他字段
  visibility: 'Private' | 'Shared' | 'Public'; // 可见性状态
  moderationStatus: 'Normal' | 'PendingReview' | 'Blocked' | 'Removed'; // 内容安全状态
  shareLink?: string; // 分享链接（仅当 visibility 为 'shared' 或 'public' 时有值）
}
```

## 核心规则

1. **创作者权限**：只有创作者本人可以首次将作品分享到发现广场
2. **支持撤回**：作品可以按 `Public → Shared → Private` 顺序回退
3. **状态分离**：`visibility` 与 `moderationStatus` 独立；被下架或移除的内容即使是 Public 也不能在发现页展示
4. **操作留痕**：所有状态变更都必须记录操作日志
5. **过滤逻辑**：
   - 发现Tab：`music.visibility === 'Public' && music.moderationStatus === 'Normal'`
   - 用户主页（他人访问）：`music.authorId === userId && music.visibility === 'Public'`
   - 我的Tab（自己）：显示所有状态

## UI 展示

### 状态标签
- **私密**：灰色标签 + 锁图标
- **已分享**：蓝色标签 + 链接图标
- **已公开**：绿色标签 + 地球图标

### 操作按钮（仅在"我的创作"中显示）

#### Private 状态
- "生成分享链接"（蓝色）
- "发布到发现"（绿色）

#### Shared 状态
- "查看分享链接"（蓝色）
- "发布到发现"（绿色）
- "取消分享"（灰色）

#### Public 状态
- "查看分享链接"（蓝色）
- "取消发布"（灰色）

## 实现文件

- `/src/app/data/mockData.ts` - 数据模型定义
- `/src/app/components/MusicCard.tsx` - 作品卡片组件（带状态显示）
- `/src/app/pages/MyMusicList.tsx` - 我的创作页面（带操作按钮）
- `/src/app/pages/Discover.tsx` - 发现页面（过滤 public）
- `/src/app/pages/UserProfile.tsx` - 用户主页（过滤 public）

## 用户体验

1. **简单直观**：通过颜色和图标快速识别作品状态
2. **渐进式公开**：Private → Shared → Public 的自然流程
3. **明确提示**：操作时有清晰的确认和提示信息
4. **保护隐私**：未公开的作品完全不会被其他用户看到
