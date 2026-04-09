# 架构决策记录 (Architecture Decision Records)

**文档版本**: V1.0  
**最后更新**: 2026年3月28日  
**维护人员**: 技术团队  

---

## 📋 文档说明

本文档记录项目中重要的架构决策，包括技术选型、数据管理策略、系统设计等关键决策的背景、分析过程和最终方案。

**更新原则**：
- ✅ 记录已确定的架构决策
- ✅ 说明决策背景和考虑因素
- ✅ 提供实施指南和参考
- ❌ 不记录临时修复或小的代码调整
- ❌ 不记录产品功能需求（见PRD文档）

---

## 目录

1. [ADR-001: 创作配置数据管理策略](#adr-001-创作配置数据管理策略)

---

## ADR-001: 创作配置数据管理策略

### 📅 基本信息

- **决策日期**: 2026年3月28日
- **决策状态**: ✅ 已确定
- **影响范围**: 创作页面、音乐生成服务、国际化、运营管理
- **相关人员**: 产品团队、前端团队、后端团队、算法团队

---

### 🎯 决策背景

创作音乐功能包含大量配置数据：
- **情绪标签** (8种): 失眠、孤独、快乐、平静等
- **场景选项** (9种): 深夜、下雨、通勤、工作等
- **音乐风格** (10种): 氛围、电子、古典、爵士等
- **乐器选择** (10种): 钢琴、吉他、小提琴等
- **节奏快慢** (3种): 缓慢、中等、快速
- **预设组合** (10种): 深夜失眠、雨天忧郁、元气早晨等

**需要解决的问题**：
1. 这些配置应该**前端写死**还是**后端API提供**？
2. 如何平衡**用户体验**（加载速度）和**运营灵活性**（动态调整）？
3. 如何支持**国际化**和**AB测试**？
4. 如何确保前端展示与后端音乐生成模型的**参数一致性**？

---

### 🔍 方案分析

#### 方案A：纯前端写死

**优势**：
- ✅ 响应速度极快，无网络延迟
- ✅ 离线可用
- ✅ 开发简单，前端完全控制
- ✅ 无API依赖，稳定性高

**劣势**：
- ❌ 更新配置需要发版
- ❌ 无法进行AB测试
- ❌ 国际化需要前端硬编码
- ❌ 前后端配置可能不一致
- ❌ 无法根据数据动态调整

**适用场景**: MVP阶段、配置固定不变、单一市场

---

#### 方案B：纯后端API

**优势**：
- ✅ 动态更新配置，无需发版
- ✅ 支持AB测试和灰度发布
- ✅ 国际化灵活（根据语言返回）
- ✅ 前后端数据源统一
- ✅ 可基于数据分析优化配置

**劣势**：
- ❌ 首次加载依赖网络
- ❌ 需要缓存策略，增加复杂度
- ❌ API故障影响用户体验
- ❌ 开发和维护成本高

**适用场景**: 成熟产品、需要频繁调整、多语言/多地区

---

#### 方案C：混合架构（推荐）⭐

**优势**：
- ✅ 兼具速度与灵活性
- ✅ 前端内置降级方案，保障体验
- ✅ 支持渐进式演进（从简单到复杂）
- ✅ 数据分层管理，各司其职

**劣势**：
- ⚠️ 架构稍复杂，需要版本管理
- ⚠️ 需要设计缓存和降级策略

**适用场景**: **推荐方案** - 平衡用户体验与运营灵活性

---

### ✅ 最终决策：混合架构（三层数据策略）

采用**数据分层管理**，根据数据的**变化频率**和**特性**分别处理：

---

#### 📊 Layer 1: UI展示配置（前端维护）

**存储位置**: `/src/app/config/ui-presets.ts`

**管理内容**:
- 颜色配置（情绪标签的背景色、文字色）
- 图标/Emoji
- 渐变色方案
- UI布局参数

**数据示例**:
```typescript
// ✅ 前端维护：视觉展示相关，变化频率低
export const UI_CONFIG = {
  emotions: {
    失眠: { 
      color: "bg-indigo-600", 
      textColor: "text-white",
      gradient: "from-indigo-500 to-purple-600"
    },
    孤独: { 
      color: "bg-purple-600", 
      textColor: "text-white",
      gradient: "from-purple-500 to-pink-600"
    },
    // ...
  },
  
  scenarios: {
    深夜: { 
      icon: "🌙", 
      bgGradient: "from-indigo-900 via-purple-900 to-blue-900",
      cardGradient: "from-indigo-500 to-blue-500"
    },
    下雨: { 
      icon: "🌧️", 
      bgGradient: "from-slate-700 via-gray-700 to-blue-700",
      cardGradient: "from-slate-500 to-blue-500"
    },
    // ...
  },
  
  styles: {
    氛围: { icon: "🌫️" },
    电子: { icon: "🎹" },
    // ...
  },
};
```

**理由**:
- UI样式和品牌色**变化频率极低**（通常随设计改版才变）
- 直接影响**首屏渲染速度**
- 由**设计师和前端主导**，与后端业务逻辑无关
- 前端维护更灵活，可快速调整视觉效果

---

#### 🎵 Layer 2: 基础配置列表（后端API + 前端降级）

**存储位置**: API `/api/music/presets` + 前端 `/src/app/config/fallback-presets.ts`

**管理内容**:
- 情绪列表（id, label, 多语言标签）
- 场景列表
- 风格列表
- 乐器列表
- 节奏列表
- 各配置项的启用/禁用状态
- 显示顺序

**API响应格式**:
```typescript
interface PresetConfigResponse {
  version: string;              // "1.2.0" - 配置版本号
  minAppVersion: string;        // "1.0.0" - 最低支持的APP版本
  lastUpdated: string;          // "2026-03-28T10:00:00Z"
  
  emotions: Array<{
    id: string;                 // "insomnia" - 唯一标识
    label: string;              // "失眠" - 中文显示
    labelEn?: string;           // "Insomnia" - 英文显示
    order: number;              // 显示顺序
    enabled: boolean;           // 是否启用
  }>;
  
  scenarios: Array<{
    id: string;                 // "midnight"
    label: string;              // "深夜"
    labelEn?: string;           // "Midnight"
    order: number;
    enabled: boolean;
  }>;
  
  styles: Array<{
    id: string;                 // "ambient"
    label: string;              // "氛围"
    labelEn?: string;           // "Ambient"
    order: number;
    enabled: boolean;
  }>;
  
  instruments: Array<{
    id: string;                 // "piano"
    label: string;              // "钢琴"
    labelEn?: string;           // "Piano"
    order: number;
    enabled: boolean;
  }>;
  
  tempos: Array<{
    id: string;                 // "slow"
    label: string;              // "缓慢"
    labelEn?: string;           // "Slow"
    order: number;
    enabled: boolean;
  }>;
}
```

**前端实现策略**:
```typescript
// /src/app/hooks/usePresetConfig.ts
import { useState, useEffect } from 'react';
import { FALLBACK_PRESET_CONFIG } from '../config/fallback-presets';

export function usePresetConfig() {
  const [config, setConfig] = useState(FALLBACK_PRESET_CONFIG);
  const [isLoading, setIsLoading] = useState(true);
  const [source, setSource] = useState<'fallback' | 'cache' | 'api'>('fallback');
  
  useEffect(() => {
    async function loadConfig() {
      // Step 1: 优先使用本地缓存（快速首屏）
      const cached = localStorage.getItem('preset_config_v1');
      const cacheTime = localStorage.getItem('preset_config_timestamp');
      
      if (cached && cacheTime) {
        const age = Date.now() - parseInt(cacheTime);
        if (age < 24 * 60 * 60 * 1000) { // 24小时内有效
          setConfig(JSON.parse(cached));
          setSource('cache');
        }
      }
      
      setIsLoading(false);
      
      // Step 2: 异步从API更新（静默更新）
      try {
        const response = await fetch('/api/music/presets', {
          headers: {
            'Accept-Language': navigator.language, // 支持国际化
          }
        });
        
        const data = await response.json();
        
        // Step 3: 版本检查
        const appVersion = import.meta.env.VITE_APP_VERSION;
        if (semverGte(appVersion, data.minAppVersion)) {
          setConfig(data);
          setSource('api');
          
          // 更新本地缓存
          localStorage.setItem('preset_config_v1', JSON.stringify(data));
          localStorage.setItem('preset_config_timestamp', Date.now().toString());
        } else {
          console.warn('App version too old, using fallback config');
        }
      } catch (error) {
        console.error('Failed to load preset config:', error);
        // 保持使用缓存或fallback，不影响用户体验
      }
    }
    
    loadConfig();
  }, []);
  
  return { config, isLoading, source };
}
```

**降级保障**:
```typescript
// /src/app/config/fallback-presets.ts
// ✅ 必须内置完整的降级配置，确保离线可用
export const FALLBACK_PRESET_CONFIG: PresetConfigResponse = {
  version: "1.0.0",
  minAppVersion: "1.0.0",
  lastUpdated: "2026-03-28T00:00:00Z",
  
  emotions: [
    { id: "insomnia", label: "失眠", labelEn: "Insomnia", order: 1, enabled: true },
    { id: "lonely", label: "孤独", labelEn: "Lonely", order: 2, enabled: true },
    // ... 完整的8种情绪
  ],
  
  scenarios: [
    { id: "midnight", label: "深夜", labelEn: "Midnight", order: 1, enabled: true },
    { id: "rainy", label: "下雨", labelEn: "Rainy", order: 2, enabled: true },
    // ... 完整的9种场景
  ],
  
  // ... 其他配置
};
```

**理由**:
- 支持**运营动态调整**（新增/隐藏选项、调整顺序）
- 支持**国际化**（后端根据语言返回不同label）
- 有**降级保障**，API故障不影响核心功能
- 缓存策略保证**加载速度**
- 可以收集数据分析各配置的使用情况

---

#### 🎼 Layer 3: 预设场景组合（纯后端API）

**存储位置**: API `/api/music/mood-scenes`

**管理内容**:
- 10种预设场景（深夜失眠、雨天忧郁等）
- 每个场景的默认参数组合
- 音乐生成的高级参数（BPM、调性等）
- 场景的使用数据和成功率

**API响应格式**:
```typescript
interface MoodSceneResponse {
  version: string;
  scenes: Array<{
    id: string;                 // "midnight-insomnia"
    name: string;               // "深夜失眠"
    nameEn?: string;            // "Midnight Insomnia"
    emoji: string;              // "🌙"
    description: string;        // "寂静深夜，思绪万千"
    descriptionEn?: string;
    order: number;              // 显示顺序
    enabled: boolean;           // 是否启用
    
    // 用户可见的默认参数（引用Layer 2的id）
    defaults: {
      emotion: string;          // "insomnia"
      scenario: string;         // "midnight"
      style: string;            // "ambient"
      instrument: string;       // "piano"
      tempo: string;            // "slow"
    };
    
    // 音乐生成的高级参数（对用户隐藏）
    musicParams: {
      bpm: number;              // 实际BPM值 60-180
      key: string;              // 音乐调性 "C" | "D" | ...
      mood_weight: number;      // 情绪权重 0-1
      complexity: number;       // 复杂度 1-5
      energy: number;           // 能量级别 0-1
    };
    
    // 运营数据（用于优化）
    stats?: {
      usageCount: number;       // 使用次数
      successRate: number;      // 生成成功率
      avgRating: number;        // 平均评分
      avgResonance: number;     // 平均共鸣数
    };
  }>;
}
```

**前端使用方式**:
```typescript
// /src/app/hooks/useMoodScenes.ts
export function useMoodScenes() {
  const [scenes, setScenes] = useState<MoodScene[]>([]);
  
  useEffect(() => {
    // 与Layer 2类似的缓存策略，但TTL更短（1小时）
    // 因为预设组合可能需要频繁AB测试
    loadMoodScenes();
  }, []);
  
  return { scenes };
}
```

**理由**:
- 预设组合直接影响**音乐生成质量**
- 需要**算法团队不断优化**参数组合
- 支持**AB测试**不同参数对生成效果的影响
- 可根据**数据分析**调整推荐顺序
- **高级参数**（BPM、调性等）对用户隐藏，由后端控制

---

### 🔄 数据流向设计

```
┌──────────────────────────────────────────────────────────────┐
│                        前端展示层                              │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  用户选择：情绪 "失眠" + 场景 "深夜"                           │
│  或点击：预设场景 "深夜失眠"                                   │
│                                                               │
│  渲染数据来源：                                               │
│  - UI样式 ← Layer 1 (前端UI_CONFIG)                          │
│  - 配置列表 ← Layer 2 (API + Cache + Fallback)               │
│  - 预设组合 ← Layer 3 (API)                                   │
│                                                               │
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                       本地缓存层                               │
├──────────────────────────────────────────────────────────────┤
│  localStorage:                                                │
│  - preset_config_v1 (24h TTL)                                │
│  - mood_scenes_v1 (1h TTL)                                   │
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                        后端API层                              │
├──────────────────────────────────────────────────────────────┤
│  GET  /api/music/presets          基础配置（Layer 2）         │
│  GET  /api/music/mood-scenes      预设场景（Layer 3）         │
│  POST /api/music/generate         音乐生成                    │
│       Request Body: {                                         │
│         emotion: "insomnia",                                  │
│         scenario: "midnight",                                 │
│         style: "ambient",                                     │
│         // 或直接使用 moodSceneId: "midnight-insomnia"        │
│       }                                                       │
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                      后端业务层                                │
├──────────────────────────────────────────────────────────────┤
│  • 配置管理服务（运营后台可修改Layer 2/3）                      │
│  • AB测试引擎（不同用户看到不同配置）                          │
│  • 音乐生成服务（将用户选择转换为AI模型参数）                  │
│  • 数据分析服务（统计各配置使用情况和成功率）                  │
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                      AI音乐生成模型                            │
├──────────────────────────────────────────────────────────────┤
│  输入参数：                                                    │
│  - 用户文本描述（可选）                                       │
│  - 情绪标签、场景、风格等                                     │
│  - 高级参数（BPM、调性、情绪权重等）                          │
│                                                               │
│  输出：15-60秒音频文件                                        │
└──────────────────────────────────────────────────────────────┘
```

---

### 📋 实施计划

#### Phase 1: 保持现状（✅ 当前MVP状态）
**时间**: 已完成  
**内容**:
- ✅ 所有配置前端写死在 `/src/app/data/mockData.ts`
- ✅ 快速迭代验证产品方向
- ✅ 无需后端支持，专注产品体验

**适用场景**: 内测阶段、快速验证MVP

---

#### Phase 2: 引入配置API（⭐ 推荐尽快实施）
**时间**: 建议2周内完成  
**优先级**: 高

**前端任务**:
1. 创建配置文件结构：
   - `/src/app/config/ui-presets.ts` (Layer 1)
   - `/src/app/config/fallback-presets.ts` (Layer 2降级)
   
2. 实现数据分层：
   - 将现有 `mockData.ts` 中的配置拆分到Layer 1和Layer 2
   - UI相关（颜色、图标）→ Layer 1
   - 业务配置（列表、启用状态）→ Layer 2 fallback
   
3. 实现 Hooks：
   - `usePresetConfig()` - 加载基础配置
   - `useMoodScenes()` - 加载预设场景
   - 实现缓存和降级策略
   
4. 更新创作页面：
   - `CreateForm.tsx` 和 `CreateFormAdvanced.tsx`
   - 从 Hooks 获取配置数据
   - 合并UI配置和API配置进行渲染

**后端任务**:
1. 实现配置API：
   - `GET /api/music/presets` - 返回基础配置
   - `GET /api/music/mood-scenes` - 返回预设场景
   
2. 数据库设计：
   - `preset_configs` 表（存储情绪、场景、风格等）
   - `mood_scenes` 表（存储预设组合）
   - 支持多语言字段
   
3. 运营后台（简单版）：
   - 配置列表页面
   - 启用/禁用开关
   - 顺序调整功能

**验收标准**:
- ✅ 前端离线状态下仍可正常使用（使用fallback）
- ✅ API返回后静默更新，用户无感知
- ✅ 配置缓存24小时，减少请求
- ✅ 支持中英文切换（根据系统语言）

---

#### Phase 3: 智能优化（数据驱动）
**时间**: 产品稳定后（3-6个月）  
**优先级**: 中

**功能点**:
1. **数据分析**：
   - 统计各配置项的使用频率
   - 分析生成成功率和用户满意度
   - 识别最受欢迎的组合
   
2. **AB测试**：
   - 测试不同参数组合对生成质量的影响
   - 测试不同顺序对用户选择的影响
   - 测试新增配置的接受度
   
3. **个性化推荐**：
   - 根据用户历史偏好推荐配置
   - 智能调整预设场景顺序
   - 动态生成"为你推荐"的组合
   
4. **算法优化**：
   - 基于数据反馈优化音乐生成参数
   - 自动调整高级参数（BPM、调性等）
   - 持续提升生成质量

**验收标准**:
- ✅ 可通过后台快速调整配置，无需发版
- ✅ AB测试可按用户分组展示不同配置
- ✅ 数据看板展示各配置的关键指标
- ✅ 个性化推荐提升用户满意度10%以上

---

### 💡 最佳实践

#### 1. 版本管理策略

**API响应必须包含版本号**:
```typescript
{
  version: "1.2.0",           // 配置版本
  minAppVersion: "1.0.0",     // 最低支持的APP版本
  data: {...}
}
```

**前端版本检查**:
```typescript
import semver from 'semver';

const appVersion = import.meta.env.VITE_APP_VERSION; // "1.1.5"

if (semver.lt(appVersion, response.minAppVersion)) {
  // APP版本过低，使用内置 fallback
  return FALLBACK_CONFIG;
}
```

**版本升级策略**:
- **补丁版本** (1.0.0 → 1.0.1): 修复bug、文案调整，向下兼容
- **次要版本** (1.0.0 → 1.1.0): 新增配置项，向下兼容
- **主要版本** (1.0.0 → 2.0.0): 破坏性变更，需要检查minAppVersion

---

#### 2. 缓存策略

**多层缓存保障性能**:

```typescript
// 优先级：Memory > LocalStorage > API

// Level 1: 内存缓存（最快，但刷新丢失）
let memoryCache: PresetConfig | null = null;

// Level 2: LocalStorage（持久化，24小时）
const CACHE_KEY = 'preset_config_v1';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24小时

// Level 3: Fallback（内置在代码中，永远可用）
import { FALLBACK_PRESET_CONFIG } from './fallback';
```

**缓存更新策略**:
- **首次加载**: 优先用缓存，异步更新
- **定期刷新**: 每24小时静默更新
- **强制刷新**: 用户手动刷新或版本变更时

---

#### 3. 国际化支持

**后端根据请求头返回对应语言**:
```typescript
// 前端请求
fetch('/api/music/presets', {
  headers: {
    'Accept-Language': navigator.language, // "zh-CN" | "en-US"
  }
});

// 后端响应（自动选择语言）
{
  emotions: [
    {
      id: "insomnia",
      label: "失眠",        // 中文用户看到
      labelEn: "Insomnia"  // 英文用户看到（或作为fallback）
    }
  ]
}
```

**前端多语言处理**:
```typescript
function getLabel(item: PresetItem, locale: string): string {
  if (locale.startsWith('zh')) {
    return item.label;
  }
  return item.labelEn || item.label; // fallback到中文
}
```

---

#### 4. 运营后台设计

**必备功能**:
1. **配置管理页面**:
   - 列表展示所有配置项
   - 启用/禁用开关（实时生效）
   - 顺序调整（拖拽排序）
   - 新增/编辑/删除配置

2. **预设场景管理**:
   - 场景列表
   - 参数编辑器（emotion, scenario, style等）
   - 高级参数调整（BPM, key, mood_weight等）
   - 启用/禁用开关

3. **数据看板**:
   - 各配置的使用次数
   - 生成成功率
   - 用户评分
   - 趋势图表

4. **AB测试管理**:
   - 创建测试组
   - 分配用户比例
   - 查看测试结果
   - 一键应用获胜方案

**界面示例**:
```
┌─────────────────────────────────────────┐
│  配置管理 - 情绪标签                      │
├─────────────────────────────────────────┤
│  [+ 新增情绪]  [批量导入]  [导出配置]     │
├──────┬──────┬──────┬─────┬──────┬───────┤
│ 顺序 │ 标签 │ 英文 │启用 │ 使用量│ 操作  │
├──────┼���─────┼──────┼─────┼──────┼───────┤
│  1   │ 失眠 │Inso..│ ✅  │15234 │[编辑] │
│  2   │ 孤独 │Lone..│ ✅  │12456 │[编辑] │
│  3   │ 快乐 │Happ..│ ✅  │18923 │[编辑] │
│  4   │ 兴奋 │Exci..│ ❌  │ 234  │[编辑] │ ← 已禁用
└──────┴──────┴──────┴─────┴──────┴───────┘
```

---

#### 5. 前后端协作规范

**配置ID命名规范**:
- 使用英文小写 + 下划线
- 保持语义清晰
- 避免缩写

```typescript
// ✅ 推荐
{ id: "midnight", label: "深夜" }
{ id: "rainy_day", label: "下雨天" }
{ id: "work_focus", label: "工作专注" }

// ❌ 避免
{ id: "s1", label: "深夜" }          // 语义不清
{ id: "midnight_insomnia_scene", ... } // 过于冗长
{ id: "深夜", label: "深夜" }        // 中文ID不利于国际化
```

**参数传递规范**:
```typescript
// 音乐生成API
POST /api/music/generate

// 方式1：传递配置ID（推荐）
{
  "emotion": "insomnia",
  "scenario": "midnight",
  "style": "ambient",
  "instrument": "piano",
  "tempo": "slow",
  "userInput": "睡不着的夜晚" // 可选
}

// 方式2：直接使用预设场景ID
{
  "moodSceneId": "midnight-insomnia",
  "userInput": "睡不着的夜晚" // 可选
}

// 后端根据ID查找对应的完整参数（包括高级参数）
```

---

### 📊 关键指标监控

后端应该记录并分析以下数据：

#### 1. 配置使用分析
```typescript
{
  configType: "emotion",        // "emotion" | "scenario" | "style" | ...
  configId: "insomnia",
  usageCount: 15234,            // 使用次数
  generateSuccessRate: 0.92,    // 生成成功率
  avgUserRating: 4.3,           // 平均评分（1-5星）
  avgResonanceCount: 23,        // 平均共鸣数
  shareRate: 0.15,              // 分享率
  copyrightRate: 0.08           // 版权登记率
}
```

#### 2. 预设场景分析
```typescript
{
  sceneId: "midnight-insomnia",
  usageCount: 8932,
  completionRate: 0.88,         // ��户是否完成生成
  avgGenerateTime: 3.2,         // 平均生成耗时（秒）
  errorRate: 0.05,              // 生成失败率
  avgQualityScore: 4.2,         // 质量评分
  repeatUsageRate: 0.32         // 重复使用率
}
```

#### 3. 组合分析（发现最佳组合）
```typescript
{
  combination: {
    emotion: "insomnia",
    scenario: "midnight",
    style: "ambient"
  },
  usageCount: 2345,
  successRate: 0.95,            // 该组合的成功率
  avgRating: 4.5,
  // 可以基于此数据优化预设场景
}
```

---

### 🎯 成功标准

**短期指标** (Phase 2完成后):
- ✅ 配置加载时间 < 100ms（使用缓存）
- ✅ API故障时降级成功率 = 100%
- ✅ 配置更新无需发版
- ✅ 支持中英文切换

**中期指标** (Phase 3完成后):
- ✅ 可通过运营后台动态调整配置
- ✅ AB测试成功率 > 90%
- ✅ 基于数据优化后的生成成功率提升 > 10%
- ✅ 用户满意度提升 > 15%

**长期指标** (产品成熟期):
- ✅ 个性化推荐命中率 > 60%
- ✅ 配置优化带来的留存提升 > 5%
- ✅ 支持 5+ 语言
- ✅ 新配置上线周期 < 1天

---

### 📝 相关文档

- [产品需求文档 PRD](/PRD_产品需求文档.md) - 产品功能需求
- [项目概览 PROJECT_OVERVIEW](/PROJECT_OVERVIEW.md) - 整体架构
- [创作页面升级文档](/CREATE_PAGE_IMMERSIVE_UPGRADE.md) - 创作页面设计

---

### 🔄 更新日志

| 日期 | 版本 | 更新内容 | 更新人 |
|------|------|---------|--------|
| 2026-03-28 | V1.0 | 初始版本，确定混合架构方案 | 技术团队 |

---

**文档维护**: 本文档应随着架构演进持续更新，每次重大架构调整都应记录在此。

