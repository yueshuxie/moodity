# 情绪主题渲染策略

**文档版本**: V1.0  
**最后更新**: 2026-04-02  
**适用范围**: `webapp`、Flutter App、`workshop3/backend` 情绪/场景/主题联动  
**目标**: 最大还原原型阶段的高保真情绪视觉，同时保持前后端职责清晰，并为跨端统一提供可落地方案

---

## 1. 问题背景

当前系统已经具备：
- 后端输出情绪/场景/主题基础信息
- 前端按 `themeId / themeConfig` 渲染页面
- `mood-scene -> emotion -> theme` 的基础联动

但实际视觉效果和原型阶段相比，存在明显落差：

1. 原型阶段的情绪视觉是**手工设计的高保真三段渐变**  
2. 当前后端返回的是**标准化主题 token**，例如：
   - `themeId`
   - `themeVersion`
   - `primaryColor`
   - `secondaryColor`
   - `particleType`
3. `webapp` 当前把后端 hex 颜色进一步简化成 Tailwind 近似类名，导致：
   - 深浅层次丢失
   - 情绪氛围被“标准色板化”
   - 不同端的视觉表现可能继续漂移

结论：

**问题不在于后端给错了颜色，而在于前端把主题信息过度简化了。**

---

## 2. 核心决策

### 决策结论

采用以下分工：

- **后端负责业务主题归属**
  - `emotionType`
  - `scenePreset`
  - `moodSceneId`
  - `themeId`
  - `themeVersion`
  - `primaryColor / secondaryColor / particleType`

- **前端负责高保真视觉渲染**
  - 背景渐变
  - 卡片底色
  - 边框/高光
  - 文本层级颜色
  - 波形颜色
  - 按钮玻璃态/阴影
  - 粒子样式
  - 选中态动效

### 一句话原则

**业务主题后端驱动，视觉主题前端主导。**

这意味着：

- 后端决定“是什么情绪主题”
- 前端决定“这个主题长什么样”

---

## 3. 为什么这是当前最优方案

### 3.1 可以最大还原原型效果

原型的优秀之处，不只是颜色值，而是：

- 深色氛围控制
- 三段渐变层次
- 文本和背景的对比关系
- 卡片和播放器的统一质感
- 高光/阴影/玻璃态的整体语言

这些信息不适合只靠 `primaryColor + secondaryColor` 临时推导。

### 3.2 保持前后端低耦合

如果把完整视觉交给后端：

- Web 和 Flutter 都会被迫吃同一套像素级参数
- 后端要维护视觉细节，职责过重
- 一旦 UI 调整，后端也要频繁变更

当前更适合的是：

- 后端提供稳定主题标识
- 各端按统一 `themeId` 渲染本端最合适的视觉

### 3.3 更利于跨端统一

跨端统一的关键不是“完全一样的 CSS”，而是：

- 统一主题身份
- 统一主题版本
- 统一关键视觉 token

因此统一的核心应当是：

- `themeId`
- `themeVersion`
- 主题 manifest

而不是直接共享 Tailwind 类名。

---

## 4. 当前系统中的真实数据来源

当前真实链路是：

1. 后端 `/api/meta/presets` 返回 `emotions[].themeConfig`
2. 后端 `/api/meta/mood-scenes` 返回 `defaults.emotionType`
3. 前端根据 `emotionType` 找到对应 emotion theme
4. 前端目前在 `adapters.ts` 中把 hex 转成 Tailwind 近似类

当前差异的关键点在于第 4 步。

### 当前后端示例

例如：

- `melancholy`
  - `themeId = emotion-melancholy`
  - `primaryColor = #4F46E5`
  - `secondaryColor = #2563EB`

- `romantic`
  - `themeId = emotion-romantic`
  - `primaryColor = #EC4899`
  - `secondaryColor = #F43F5E`

这些值是正确的“主题身份信息”，但不足以直接还原原型视觉。

---

## 5. 原型阶段颜色效果与当前服务端主题的差异

### 5.1 原型阶段（mock）特点

原型中的情绪卡和播放器背景更像下面这种手工设计：

- 深夜失眠：
  - `from-indigo-900 via-purple-900 to-blue-900`
- 雨天/平静：
  - `from-gray-600 via-slate-700 to-blue-800`
- 思念：
  - `from-purple-900 via-pink-900 to-rose-900`
- 快乐/周末：
  - `from-yellow-400 via-orange-400 to-pink-400`

特点：
- 更深的暗部
- 更明显的中间色
- 更强的氛围感
- 更适合全屏沉浸式音乐页面

### 5.2 当前服务端主题特点

后端主题更标准化，例如：

- `melancholy`: `#4F46E5 + #2563EB`
- `calm`: `#2563EB + #0891B2`
- `happy`: `#FBBF24 + #F97316`
- `romantic`: `#EC4899 + #F43F5E`

特点：
- 适合做统一主题标识
- 适合给不同端做 fallback
- 但直接渲染会显得不够“音乐化”

### 5.3 当前前端适配的主要问题

当前 `webapp/src/app/config/adapters.ts` 存在两个问题：

1. 用 `hex -> Tailwind color` 近似映射  
2. 用 `from-${primary} via-${secondary} to-${primary}` 拼动态类

这会导致：

- 颜色精度损失
- 原型中的层次感丢失
- Tailwind 动态类可能在构建后不稳定

---

## 6. 推荐实现方案

## Phase 1：本地高保真主题表（立即可做）

### 方案说明

在 `webapp` 内维护一份**高保真主题 manifest**，按 `themeId` 映射视觉。

后端继续返回：

- `themeId`
- `themeVersion`
- `primaryColor`
- `secondaryColor`
- `particleType`

前端渲染时：

1. 先用 `themeId` 查本地 manifest
2. 命中则使用高保真视觉方案
3. 未命中则回退到后端 `primaryColor / secondaryColor`

### 推荐存放位置

建议新增：

`/src/app/config/theme-manifest.ts`

同时补一份跨端共享参考文件：

`/docs/theme-manifest.v1.json`

用途：

- Web 继续直接消费 TypeScript 版本
- Flutter/其他客户端直接消费 JSON 版本
- 后续如果需要统一源文件，可再把 JSON 提升成仓库级 shared asset

### 推荐接口结构

```ts
export interface VisualThemeManifest {
  version: string;
  themes: Record<string, VisualTheme>;
}

export interface VisualTheme {
  themeId: string;
  themeVersion: number;
  emotionCode?: string;
  particleType?: string;

  gradients: {
    page: string;
    card: string;
    player: string;
    chip: string;
  };

  surfaces: {
    primary: string;
    secondary: string;
    glass: string;
    border: string;
  };

  text: {
    primary: string;
    secondary: string;
    muted: string;
    onAccent: string;
  };

  effects: {
    shadow: string;
    hoverShadow: string;
    glow?: string;
  };

  waveform: {
    bar: string;
    glow?: string;
  };

  fallback: {
    primaryColor: string;
    secondaryColor: string;
  };
}
```

### 推荐示例

```ts
export const THEME_MANIFEST: VisualThemeManifest = {
  version: "1.0.0",
  themes: {
    "emotion-melancholy": {
      themeId: "emotion-melancholy",
      themeVersion: 1,
      emotionCode: "melancholy",
      particleType: "default",
      gradients: {
        page: "linear-gradient(135deg, #1E1B4B 0%, #581C87 52%, #1D4ED8 100%)",
        card: "linear-gradient(135deg, #4338CA 0%, #6D28D9 52%, #2563EB 100%)",
        player: "linear-gradient(180deg, #312E81 0%, #4C1D95 45%, #1D4ED8 100%)",
        chip: "linear-gradient(135deg, rgba(255,255,255,0.18), rgba(255,255,255,0.08))",
      },
      surfaces: {
        primary: "rgba(255,255,255,0.08)",
        secondary: "rgba(255,255,255,0.12)",
        glass: "rgba(255,255,255,0.16)",
        border: "rgba(255,255,255,0.14)",
      },
      text: {
        primary: "#FFFFFF",
        secondary: "rgba(255,255,255,0.84)",
        muted: "rgba(255,255,255,0.64)",
        onAccent: "#FFFFFF",
      },
      effects: {
        shadow: "0 18px 40px rgba(49,46,129,0.22)",
        hoverShadow: "0 24px 48px rgba(49,46,129,0.28)",
      },
      waveform: {
        bar: "rgba(255,255,255,0.88)",
        glow: "rgba(99,102,241,0.35)",
      },
      fallback: {
        primaryColor: "#4F46E5",
        secondaryColor: "#2563EB",
      },
    },
  },
};
```

---

## Phase 2：抽成跨端共享 manifest（下一阶段）

### 目标

让 Web 和 Flutter 读同一份主题定义，而不是各写各的。

### 推荐方式

维护一份平台无关的主题描述文件，例如：

`theme-manifest.json`

内容只保留跨端可复用 token：

- `themeId`
- `themeVersion`
- `gradientStops`
- `surface`
- `border`
- `text`
- `shadow`
- `particleType`

Web 负责把它转成：

- CSS variables
- inline style
- className 组合

Flutter 负责把它转成：

- `LinearGradient`
- `Color`
- `BoxShadow`

### 推荐位置

短期可以放在 `webapp` 仓库中：

`/src/app/config/theme-manifest.json`

中期可抽到共享配置仓库或 CDN。

---

## Phase 3：后端只做主题版本协商（后续）

当主题 manifest 稳定后，后端只负责：

- 返回 `themeId`
- 返回 `themeVersion`
- 必要时返回 `themeManifestVersion`

这样前端可以：

- 判断本地 manifest 是否过期
- 决定是否更新主题资源

此阶段依然不建议让后端直接控制像素级 UI。

---

## 7. 推荐的前后端职责

### 后端职责

后端应继续负责：

- 情绪/场景/预设的数据源
- `themeId`
- `themeVersion`
- `primaryColor`
- `secondaryColor`
- `particleType`
- `moodSceneId`

后端不应负责：

- 具体渐变层次
- 卡片玻璃态
- 阴影细节
- 文本层级颜色
- 按钮 hover / pressed 动效

### 前端职责

前端应负责：

- 主题 manifest
- 主题渲染还原
- 各页面组件的视觉落地
- Web 端的动效、毛玻璃、边框、阴影

---

## 8. 当前实现上的明确建议

### 8.1 不再把 theme 主要渲染依赖在 Tailwind 动态类上

当前类似：

```ts
return `from-${primary} via-${secondary} to-${primary}`;
```

不建议继续作为主路径。

推荐改为：

- inline style
- CSS variables
- 预定义 class + style token 结合

示例：

```tsx
<div
  style={{ background: visualTheme.gradients.card }}
  className="rounded-3xl shadow-lg"
/>
```

### 8.2 `themeConfig` 仅作为 fallback

当前页面主视觉应该优先使用：

- `themeId + themeVersion`

如果本地找不到对应主题，再回退：

- `primaryColor + secondaryColor`

### 8.3 情绪卡、播放页、分享卡应复用同一主题

一个主题至少要统一这些模块：

- 创作预设卡片
- 发现页音乐卡片
- 播放页背景
- 分享卡
- 波形颜色
- 主题色按钮

否则同一种情绪在不同页面会像不同产品。

---

## 9. 推荐的初始主题映射

以下是建议首先定义高保真视觉的 8 组情绪主题：

| themeId | emotionCode | 建议视觉方向 |
|---|---|---|
| `emotion-melancholy` | `melancholy` | 深靛蓝 + 紫色夜色氛围 |
| `emotion-calm` | `calm` | 蓝青冷静、雨后清晨 |
| `emotion-happy` | `happy` | 琥珀橙金、晨光感 |
| `emotion-energetic` | `energetic` | 橙红高饱和、运动与舞台感 |
| `emotion-romantic` | `romantic` | 洋红玫瑰、柔焦夜色 |
| `emotion-hopeful` | `hopeful` | 绿色治愈、轻盈恢复感 |
| `emotion-anxious` | `anxious` | 焦橙偏红、张力与呼吸感 |
| `emotion-sad` | `sad` | 深紫灰蓝、低饱和孤独感 |

---

## 10. MVP 期最小实施顺序

### Step 1

新增本地高保真主题表：

- `theme-manifest.ts`

### Step 2

把 `adaptMoodScene()`、`adaptMusic()` 从：

- `hex -> Tailwind class`

改成：

- `themeId -> visualTheme`

### Step 3

让这些页面优先使用统一主题：

- 创作页
- 音乐卡片
- 播放页
- 分享卡

### Step 4

Flutter 侧复用同一份 manifest 结构，按平台重新渲染。

---

## 11. 最终结论

如果目标是：

- 最大还原原型阶段的高级情绪氛围
- 保持前后端职责边界合理
- 让 Web 和 Flutter 尽量统一

那么最优方案不是“继续用后端 hex 直接渲染”，而是：

**后端输出稳定的 `themeId/themeVersion`，前端维护高保真主题 manifest；hex 只作为 fallback，不作为主渲染依据。**

这是当前阶段最稳、效果最好、扩展性也最强的方案。
