# 🎵 情绪音乐 APP

一款"**轻社区 + 强情绪共鸣**"的AI音乐生成移动应用  
让每一个情绪瞬间都能被听见、被理解、被保护

---

## ✨ 核心特性

- 🎨 **一句话生成音乐** - 用文字描述心情，AI自动生成15-60秒短音乐
- 🎭 **情绪预设场景** - 10种典型情绪+场景组合（深夜失眠、雨天忧郁...）
- 💙 **情感共鸣社区** - 用"我也是"代替点赞，强调陪伴而非评价
- 🔒 **无感知版权保护** - 区块链版权认证，但用户完全无感知技术复杂性
- ⚡ **灵感值激励体系** - 推荐码、每日任务、版权登记等获取创作额度

---

## 🏗️ 技术栈

### 前端
- **React 18.3.1** + TypeScript
- **Vite** - 构建工具
- **Tailwind CSS v4** - 样式框架
- **Motion (Framer Motion)** - 动画库
- **React Router v7** - 路由管理
- **Jotai** - 状态管理
- **Sonner** - Toast通知

### 后端（计划）
- **Node.js** + Express / Nest.js
- **PostgreSQL** - 主数据库
- **Redis** - 缓存
- **区块链** - 版权存证（Gasless方案）

### AI服务
- **音乐生成模型** - 基于情绪和场景生成短音乐
- **内容审核** - 敏感内容检测

---

## 📁 项目结构

```
/
├── src/
│   ├── app/
│   │   ├── components/      # UI组件
│   │   ├── contexts/        # React Context（Auth、Player、Credits）
│   │   ├── pages/           # 页面组件
│   │   ├── data/            # 模拟数据
│   │   ├── config/          # 配置文件（未来）
│   │   └── routes.tsx       # 路由配置
│   └── styles/              # 样式文件
│
├── 📚 核心文档
│   ├── PRD_产品需求文档.md           # 产品需求（最核心）
│   ├── PROJECT_OVERVIEW.md           # 项目概览
│   └── ARCHITECTURE_DECISIONS.md     # 架构决策
│
├── 🔧 系统设计
│   ├── AUTH_SYSTEM.md                # 用户认证系统
│   ├── CREDITS_SYSTEM.md             # 灵感值&推荐码系统
│   └── VISIBILITY_SYSTEM.md          # 作品可见性系统
│
└── 📋 其他
    ├── DOCS_CLEANUP_PLAN.md          # 文档整理计划
    └── ATTRIBUTIONS.md               # 开源协议归属
```

---

## 🚀 快速开始

### 安装依赖
```bash
pnpm install
```

### 启动开发服务器
```bash
pnpm dev
```

### 使用 Docker 启动开发环境
```bash
cd ../backend
docker compose up -d

cd ../webapp
docker compose up -d
```

### 生产环境（静态构建）
```bash
cd webapp
cp .env .env.prod || cp .env.prod.example .env.prod
pnpm install
pnpm build
```

默认产物：`webapp/dist`，按正式环境的 `./dist` 上传到 `Nginx` 对应站点目录。

### 说明

- 当前推荐不直接运行 `docker-compose.prod.yml` 对外服务（便于与 `Nginx` 统一入口分发）。
- `webapp/docker-compose.yml` 仅用于开发环境，当前通过共享网络代理到 `backend:3000`。

---

## 📱 功能模块

### 1️⃣ 创作页（首页）
- 快速创作入口（10种预设场景）
- 文字输入 + 情绪/场景选择
- 简易模式 vs 自定义模式
- 灵感值状态显示

### 2️⃣ 播放页
- 当前播放音乐信息
- 音波可视化
- 播放列表

### 3️⃣ 发现页
- **共鸣Tab** - 推荐相似情绪内容
- **热门Tab** - 按共鸣数排序
- **标签Tab** - 按情绪分类浏览
- 瀑布流卡片展示

### 4️⃣ 我的页
- 个人统计（创作数、认证数、收藏数）
- 我的创作 / 我的收藏
- 创作者信息设置
- 版权管理（已认证作品）
- 灵感值任务中心
- 推荐码分享

### 5️⃣ 音乐详情页
- 沉浸式播放界面（情绪渐变背景）
- 粒子动画效果
- 互动功能（共鸣、收藏、分享、下载）
- 版权认证入口

### 6️⃣ 版权认证流程
- 引导介绍 → 填写信息 → 处理中 → 认证成功
- 无感知区块链，3-5秒完成
- 奖励10个灵感值

---

## 🎯 当前开发状态

**✅ Phase 1 已完成**:
- [x] 完整的四Tab架构
- [x] 创作音乐功能（简易+高级模式）
- [x] 10种预设情绪场景
- [x] 音乐详情沉浸式体验
- [x] 用户认证系统（登录/注册）
- [x] 作品状态管理（Private/Shared/Public）
- [x] 灵感值&推荐码系统
- [x] 分享功能（链接+卡片）
- [x] 版权认证流程UI
- [x] 关注功能

**🔄 Phase 2 计划中**:
- [ ] 后端API开发
- [ ] 真实的AI音乐生成集成
- [ ] 区块链版权存证实现
- [ ] 配置数据API化（见架构决策文档）
- [ ] 内容审核系统
- [ ] 用户数据分析

**🚀 Phase 3 未来规划**:
- [ ] 音乐混合功能
- [ ] 协作创作
- [ ] NFT铸造（可选）
- [ ] 多语言国际化
- [ ] 个性化推荐算法

---

## 📚 文档导航

### 必读文档 ⭐
- [产品需求文档 (PRD)](./PRD_产品需求文档.md) - **最核心**，了解产品完整设计
- [项目概览](./PROJECT_OVERVIEW.md) - 快速了解项目定位和功能
- [架构决策记录](./ARCHITECTURE_DECISIONS.md) - 重要技术决策说明

### 系统设计
- [用户认证系统](./AUTH_SYSTEM.md) - 登录、注册、权限控制
- [灵感值系统](./CREDITS_SYSTEM.md) - 创作限流和激励机制
- [可见性系统](./VISIBILITY_SYSTEM.md) - 作品的三状态管理
- [表单安全校验增强清单](./docs/FORM_SECURITY_ENHANCEMENT_CHECKLIST.md) - 表单校验规则与落地优先级

### 其他文档
- [文档整理计划](./DOCS_CLEANUP_PLAN.md) - 文档维护指南
- [开源归属](./ATTRIBUTIONS.md) - 使用的开源库和协议

---

## 🤝 贡献指南

### 开发规范
- 遵循 [Guidelines](./guidelines/Guidelines.md)
- 使用 TypeScript 严格模式
- 组件命名使用 PascalCase
- 文件命名使用 kebab-case

### 提交规范
```
feat: 新增功能
fix: 修复bug
docs: 文档更新
style: 代码格式调整
refactor: 重构
perf: 性能优化
test: 测试相关
chore: 构建/工具相关
```

---

## 📄 许可证

[待定]

---

## 📞 联系方式

- 产品负责人: [待填写]
- 技术负责人: [待填写]
- 项目仓库: [待填写]

---

**最后更新**: 2026年3月28日
