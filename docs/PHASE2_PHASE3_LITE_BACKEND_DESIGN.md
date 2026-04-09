# 情绪配置 Phase 2 + Phase 3 Lite 后端设计

**目标文档**
- 参考来源: [web/ARCHITECTURE_DECISIONS.md](/home/ubuntu/workshop3/web/ARCHITECTURE_DECISIONS.md)
- 适用范围: 当前大项目后端 `backend/`
- 设计目标: 在不依赖前端进度的前提下，给出可实施的后端数据表、接口和最小实施顺序

## 当前状态判断

当前后端已经具备以下基础：

- 已有标准情绪枚举和场景枚举，见 [emotion.constants.ts](/home/ubuntu/workshop3/backend/src/common/constants/emotion.constants.ts)
- 已有公开元数据接口：
  - `GET /api/meta/emotions`
  - `GET /api/meta/scenes`
- 生成链路已经支持结构化输入：
  - `emotionTag`
  - `scenePreset`
  - `advancedConfig.style`
  - `advancedConfig.instruments`
  - `advancedConfig.tempo`
  - `advancedConfig.weather`
  - `advancedConfig.timeOfDay`
  - `advancedConfig.activity`
  - `advancedConfig.location`

当前后端尚未具备以下能力：

- 没有基础配置表，情绪/场景仍主要由常量驱动
- 没有 `styles / instruments / tempos` 的元数据 API
- 没有 `moodScene` 预设组合数据模型
- 没有配置版本、最小 App 版本、启用/排序管理
- 没有“解析后最终配置”的持久化字段

结论：

- **Phase 2 可以立即开始**
- **Phase 3 建议先做 Lite 版**
- **不建议直接上完整 Phase 3 的 AB 测试和运营统计**

---

## 设计原则

1. 后端成为“业务配置唯一数据源”
2. 前端只消费配置，不拥有业务真相
3. 继续保留当前常量作为 seed/fallback，不立刻删除
4. 不一次性重做现有 `EmotionType / ScenePreset` 枚举字段
5. 先实现“读取配置 + 解析配置 + 持久化选择结果”，再做运营后台

---

## Phase 2 数据表设计

Phase 2 负责“基础配置列表”，覆盖：

- emotions
- scenes
- styles
- instruments
- tempos
- 可选扩展: weather, time_of_day

### 1. `config_manifests`

用途：
- 提供 `version`
- 提供 `minAppVersion`
- 提供 `lastUpdated`

建议字段：

```sql
CREATE TABLE config_manifests (
  scope varchar(50) PRIMARY KEY,
  version varchar(50) NOT NULL,
  min_app_version varchar(20) NOT NULL DEFAULT '1.0.0',
  updated_at timestamp NOT NULL DEFAULT now()
);
```

建议 `scope` 取值：
- `presets`
- `mood_scenes`

说明：
- Phase 2 和 Phase 3 Lite 都可以共用这张表
- 先不做 draft/publish 多版本，只保留当前生效版本

### 2. `preset_options`

用途：
- 存储基础配置项
- 覆盖 emotion / scene / style / instrument / tempo

建议字段：

```sql
CREATE TABLE preset_options (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  category varchar(30) NOT NULL,
  code varchar(64) NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  icon varchar(32),
  theme_id varchar(64),
  theme_version integer,
  primary_color varchar(16),
  secondary_color varchar(16),
  gradient_direction varchar(16),
  particle_type varchar(32),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now(),
  UNIQUE(category, code)
);
```

建议 `category` 取值：
- `emotion`
- `scene`
- `style`
- `instrument`
- `tempo`
- `weather`
- `time_of_day`

说明：
- `emotion` 使用 `theme_*` 字段
- 其他 category 的视觉扩展可以放在 `metadata`
- `code` 必须是稳定英文 code

### 3. `preset_option_locales`

用途：
- 多语言 label
- 可扩展描述字段

建议字段：

```sql
CREATE TABLE preset_option_locales (
  preset_option_id uuid NOT NULL REFERENCES preset_options(id) ON DELETE CASCADE,
  locale varchar(10) NOT NULL,
  label varchar(100) NOT NULL,
  short_label varchar(50),
  description text,
  PRIMARY KEY (preset_option_id, locale)
);
```

建议先支持：
- `zh`
- `en`

### 4. Phase 2 对现有业务表的最小扩展

Phase 2 本身不强制修改 `musics` 和 `music_generation_jobs` 的主结构。  
现有字段可以继续沿用：

- `musics.emotionType`
- `musics.scenePreset`
- `musics.style`
- `music_generation_jobs.emotionTag`
- `music_generation_jobs.scenePreset`

原因：
- 先把“元数据来源”切到数据库和 API
- 暂时不做一次性大迁移

---

## Phase 3 Lite 数据表设计

Phase 3 Lite 负责“预设场景组合”，但不做 AB 测试和复杂统计。

### 5. `mood_scenes`

用途：
- 存储“深夜失眠 / 雨天忧郁 / 元气早晨”这类预设组合
- 由后端统一管理默认参数和隐藏音乐参数

建议字段：

```sql
CREATE TABLE mood_scenes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  code varchar(64) NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  emoji varchar(16),
  defaults jsonb NOT NULL DEFAULT '{}'::jsonb,
  music_params jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
```

`defaults` 建议结构：

```json
{
  "emotionType": "melancholy",
  "scenePreset": "sleep",
  "style": "ambient",
  "instruments": ["piano"],
  "tempo": "slow",
  "duration": 30,
  "weather": "rainy",
  "timeOfDay": "late_night",
  "activity": "trying_to_sleep",
  "location": "bedroom",
  "lyricLanguage": "zh"
}
```

`music_params` 建议结构：

```json
{
  "bpm": 72,
  "key": "D",
  "mode": "minor",
  "moodWeight": 0.9,
  "complexity": 2,
  "energy": 0.25
}
```

说明：
- `defaults` 是用户可见默认参数
- `music_params` 是后端隐藏参数，用于 prompt builder / provider 输入增强
- 这版先使用 JSONB，不拆过细表，降低改造成本

### 6. `mood_scene_locales`

用途：
- 场景名称和描述国际化

建议字段：

```sql
CREATE TABLE mood_scene_locales (
  mood_scene_id uuid NOT NULL REFERENCES mood_scenes(id) ON DELETE CASCADE,
  locale varchar(10) NOT NULL,
  name varchar(100) NOT NULL,
  description text,
  PRIMARY KEY (mood_scene_id, locale)
);
```

### 7. `music_generation_jobs` 扩展字段

建议新增：

```sql
ALTER TABLE music_generation_jobs
ADD COLUMN mood_scene_id uuid NULL REFERENCES mood_scenes(id),
ADD COLUMN resolved_config jsonb NULL;
```

用途：
- `mood_scene_id`: 记录用户选择了哪个预设组合
- `resolved_config`: 记录“预设默认值 + 用户覆盖值 + 后端补全值”合并后的最终配置

这张表是整个 Phase 2/3 Lite 的关键审计字段。

### 8. `musics` 扩展字段

建议新增：

```sql
ALTER TABLE musics
ADD COLUMN mood_scene_id uuid NULL REFERENCES mood_scenes(id),
ADD COLUMN resolved_config jsonb NULL;
```

用途：
- 保留作品最终生成上下文
- 后续推荐、分析、复刻生成时可直接使用

---

## 接口定义

## Phase 2 接口

### 1. `GET /api/meta/presets`

用途：
- 聚合返回基础配置
- 替代前端硬编码的 emotions/scenes/styles/instruments/tempos

请求：

```http
GET /api/meta/presets?lang=en
Accept-Language: en-US
```

响应：

```json
{
  "version": "1.0.0",
  "minAppVersion": "1.0.0",
  "lastUpdated": "2026-03-28T00:00:00.000Z",
  "locale": "en",
  "emotions": [
    {
      "id": "b7b6...",
      "code": "happy",
      "label": "Happy",
      "order": 1,
      "enabled": true,
      "themeConfig": {
        "themeId": "emotion-happy",
        "themeVersion": 1,
        "primaryColor": "#FBBF24",
        "secondaryColor": "#F97316",
        "gradientDirection": "135deg",
        "particleType": "default"
      }
    }
  ],
  "scenes": [
    {
      "id": "b3b1...",
      "code": "coffee_shop",
      "label": "Coffee Shop",
      "order": 1,
      "enabled": true,
      "icon": "☕"
    }
  ],
  "styles": [],
  "instruments": [],
  "tempos": []
}
```

规范：
- `code` 是前端提交给生成接口的唯一值
- `label` 是当前 locale 的展示文本
- `enabled=false` 的项目前端不展示

### 2. 兼容保留接口

现有接口保留，但内部改为从 `preset_options` 读取：

- `GET /api/meta/emotions`
- `GET /api/meta/scenes`

作用：
- 不打断现有移动端和后台依赖
- 新前端优先用 `/api/meta/presets`

## Phase 3 Lite 接口

### 3. `GET /api/meta/mood-scenes`

用途：
- 返回预设场景组合

请求：

```http
GET /api/meta/mood-scenes?lang=zh
```

响应：

```json
{
  "version": "1.0.0",
  "minAppVersion": "1.0.0",
  "lastUpdated": "2026-03-28T00:00:00.000Z",
  "locale": "zh",
  "items": [
    {
      "id": "0c1b...",
      "code": "midnight-insomnia",
      "name": "深夜失眠",
      "description": "寂静深夜，思绪很多",
      "emoji": "🌙",
      "order": 1,
      "enabled": true,
      "defaults": {
        "emotionType": "melancholy",
        "scenePreset": "sleep",
        "style": "ambient",
        "instruments": ["piano"],
        "tempo": "slow"
      }
    }
  ]
}
```

规范：
- Lite 版对前端只返回 `defaults`
- `music_params` 不对前端暴露，由后端内部使用

### 4. `POST /api/music-generations` 扩展

在现有请求体中新增：

```json
{
  "prompt": "今晚有点睡不着",
  "moodSceneId": "0c1b...",
  "emotionTag": "melancholy",
  "scenePreset": "sleep",
  "advancedConfig": {
    "style": "ambient"
  }
}
```

合并规则：

1. 先加载 `moodScene.defaults`
2. 再合并显式传入的 `emotionTag / scenePreset`
3. 再合并 `advancedConfig`
4. 后端自动补全 `music_params`
5. 将最终结果写入 `resolved_config`

优先级：

`explicit request > mood scene defaults > backend default values`

---

## 生成链路设计

建议在 `MusicService.createGenerationJob()` 或进入队列前增加一个解析步骤：

### `PresetResolverService`

职责：
- 读取 `moodScene`
- 校验 emotion/scene/style/instrument/tempo 是否为有效启用项
- 合并默认值和用户覆盖值
- 产出 `resolvedConfig`

输入：

```ts
{
  moodSceneId?: string;
  emotionTag?: string;
  scenePreset?: string;
  advancedConfig?: Record<string, unknown>;
}
```

输出：

```ts
{
  moodSceneId?: string;
  resolvedConfig: {
    emotionTag?: string;
    scenePreset?: string;
    style?: string;
    instruments?: string[];
    tempo?: string;
    weather?: string;
    timeOfDay?: string;
    activity?: string;
    location?: string;
    duration?: number;
    lyricLanguage?: 'zh' | 'en';
    key?: string;
    mode?: string;
    bpm?: number;
    moodWeight?: number;
    complexity?: number;
    energy?: number;
  };
}
```

然后：
- `resolvedConfig` 写入 `music_generation_jobs.resolved_config`
- 进入 processor 时直接消费 `resolvedConfig`
- 成功后再同步写入 `musics.resolved_config`

---

## 最小实施顺序

### Step 1. 引入配置数据表和 seed

先做：
- `config_manifests`
- `preset_options`
- `preset_option_locales`

同时把当前 [emotion.constants.ts](/home/ubuntu/workshop3/backend/src/common/constants/emotion.constants.ts) 的情绪/场景种子写入数据库。

目标：
- 不改现有接口行为
- 先把“常量”迁成“数据”

### Step 2. 实现 `GET /api/meta/presets`

先做只读接口，不做后台管理。

要求：
- 支持 `lang` / `Accept-Language`
- 返回 `version / minAppVersion / lastUpdated`
- 返回 `emotions / scenes / styles / instruments / tempos`

同时把旧接口：
- `/api/meta/emotions`
- `/api/meta/scenes`

改为走数据库查询。

### Step 3. 增加 `PresetResolverService`

要求：
- 统一校验配置项是否合法
- 不再信任前端任意传的 style/instruments/tempo
- 对不存在或 disabled 的配置项返回 400

这是 Phase 2 真正落地的关键。

### Step 4. 引入 `mood_scenes` 和 `mood_scene_locales`

只做 Lite 版：
- 可读取
- 可启用/禁用
- 可定义 defaults
- 可定义 hidden `music_params`

先不做：
- AB test
- usageCount
- successRate
- 动态排序

### Step 5. 扩展生成接口支持 `moodSceneId`

要求：
- `POST /api/music-generations` 新增 `moodSceneId`
- 后端解析后生成 `resolved_config`
- 当前 processor 和 provider 继续用解析后的字段，不直接依赖 `moodSceneId`

### Step 6. 扩展 `music_generation_jobs` / `musics`

新增：
- `mood_scene_id`
- `resolved_config`

这样作品可以追溯：
- 用户当时选了哪个预设
- 后端实际送给模型的最终参数是什么

### Step 7. 最后才做后台运营管理

等上述全部稳定后，再做：
- 配置管理后台
- 配置排序
- 启用/禁用
- 版本发布

---

## 不建议本轮做的内容

以下内容不要放进第一轮：

- AB test 分流
- 预设成功率统计表
- 自动重排推荐顺序
- 多版本 draft/publish 工作流
- 过度拆表的 `mood_scene_defaults` 子表

原因：
- 这些都不是 Phase 2 和 Phase 3 Lite 的阻塞项
- 先把“配置化 + API化 + 解析持久化”打通更重要

---

## 推荐的第一批交付范围

如果要按最小成本真正开始实施，我建议第一批只做这些：

1. 新建 `config_manifests / preset_options / preset_option_locales`
2. 落地 `GET /api/meta/presets`
3. 旧 `/api/meta/emotions`、`/api/meta/scenes` 改为读数据库
4. 增加 `PresetResolverService`
5. 新建 `mood_scenes / mood_scene_locales`
6. `POST /api/music-generations` 新增 `moodSceneId`
7. `music_generation_jobs / musics` 增加 `mood_scene_id + resolved_config`

做到这里，就已经完成：
- **Phase 2 完整版**
- **Phase 3 Lite 核心版**

后续再继续做后台管理和运营能力。
