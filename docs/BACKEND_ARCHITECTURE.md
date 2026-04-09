# 情绪音乐 APP - 后端架构方案

## 概述

本文档用于将 `GM` 当前的原型级需求收敛为后端可实施基线，作为前后端联调、数据库建模、后台管理和大模型集成的统一参考。

**决策基线（2026-03-24）**：
- 作品状态允许 `Public → Shared → Private` 回退
- `Shared` 作品通过 `shareToken` 访问，`Public` 作品支持无 token 直链和带 token 来源统计
- 社交接口不使用 toggle 语义，统一为显式创建/取消
- `visibility` 与 `moderationStatus` 分离
- 实名信息默认本地保存，支持用户主动开启服务端加密备份
- 钱包私钥仅前端本地管理，后端只保留 relayer 与链上任务管理

## 推荐架构

推荐采用**模块化单体**，先不要拆微服务。

核心组件：
- API 服务：提供认证、音乐、社交、分享、版权、后台接口
- Worker 服务：处理 AI 音乐生成、音频上传、标签提取、版权确权
- PostgreSQL：业务数据主库
- Redis：登录态、限流、热门榜、分享 token 解析缓存、短期计数缓存、分布式锁
- Object Storage + CDN：音频文件、分享卡片、证书文件

媒体策略：
- 主文件存对象存储
- 对外访问走 CDN 或 signed URL
- 前端首次播放优先流式播放
- 不采用 IPFS 作为主存储或主播放链路

## 核心模块

### 1. Auth / User
- 登录、注册、登出、刷新登录态
- 当前用户信息
- 关注/粉丝关系
- 实名信息保存策略配置

### 2. Music Generation
- 创建生成任务
- 查询任务状态
- 存储生成结果和音频地址
- 记录 provider、耗时、失败原因、成本
- 转存媒体文件到对象存储并生成访问策略

### 3. Music Library / Visibility / Share
- 我的创作、发现列表、用户主页作品列表
- `Private / Shared / Public` 状态切换
- 分享链接生成、撤销、来源统计
- 状态变更日志

### 4. Social
- 共鸣
- 收藏
- 关注/取关
- 聚合计数

### 5. Copyright
- 钱包地址绑定
- 发起确权任务
- 查询确权状态
- 证书信息和哈希信息
- 前端签名校验与 Relayer 集成

### 6. Moderation / Admin
- 举报
- 作品下架
- 用户封禁/限制
- AI 任务监控
- 成本统计和审计日志

## 关键状态模型

### 作品状态

```typescript
type MusicVisibility = 'Private' | 'Shared' | 'Public';
type ModerationStatus = 'Normal' | 'PendingReview' | 'Blocked' | 'Removed';
```

规则：
- `visibility` 决定作品理论上的可见范围
- `moderationStatus` 决定作品能否对外展示
- `Public` 作品可撤回到 `Shared`
- `Shared` 作品可撤回到 `Private`
- 所有状态变化写入 `music_visibility_history`

### 实名信息保存策略

```typescript
type CreatorInfoStorageMode = 'local_only' | 'server_encrypted';
```

规则：
- `local_only` 为默认值
- `server_encrypted` 仅在用户明确开启后生效
- 钱包私钥不入服务端
- 删除账号时，`server_encrypted` 用户可选择彻底删除或匿名化保留必要凭证
- 当前阶段由前端负责身份字段规范化、字段顺序和 `identityHash` 生成
- 当前阶段后端只负责保险箱存储、恢复和生命周期管理，不定义统一身份 schema
- 详细对接说明见 `docs/CREATOR_IDENTITY_VAULT_MINIMAL_DESIGN.md`

## 关键任务流

### AI 音乐生成

1. 前端调用 `POST /api/music-generations`
2. 后端校验登录态、限流、文本安全
3. 创建 generation job，状态为 `queued`
4. Worker 调用模型 provider
5. 下载/转存音频到对象存储
6. 生成 `cdn_url` 或 signed URL 访问策略
7. 写入 `musics`，默认 `visibility=Private`，`moderationStatus=Normal`
8. 前端通过轮询或 SSE 获取结果并跳转播放页
9. generation job 更新为 `succeeded`

建议 job 状态：
- `queued`
- `generating`
- `uploading`
- `succeeded`
- `failed`

### 分享与发布

1. 作者点击"生成分享链接"
2. 后端生成新的 `shareToken`
3. 服务端只保存 token 哈希
4. 作品状态变为 `Shared`
5. 写入 `music_share_links` 和 `music_visibility_history`
6. 如果作者取消分享，则当前 token 失效，状态回到 `Private`

### 版权确权

1. 前端调用 `POST /api/musics/:id/copyright-claims/prepare`
2. 后端校验用户实名信息和保存策略
3. 后端生成授权 payload、nonce 和有效期
4. 前端使用本地钱包签名授权数据
5. 前端调用 `POST /api/musics/:id/copyright-claims`
6. 后端离线校验签名并调用 Relayer / 合约
7. 写入证书编号、交易哈希、确权状态

建议确权状态：
- `claim_requested`
- `processing`
- `claimed`
- `failed`

### 删除账号

1. 用户发起 `DELETE /api/auth/account`
2. 后端删除会话、关注、收藏、缓存
3. 若用户选择 `server_encrypted`：
   - 可彻底删除实名信息备份
   - 或匿名化账号并保留必要审计/确权凭证
4. 前端清空本地缓存和本地实名信息

## API 基线

### Auth
```text
POST   /api/auth/login
POST   /api/auth/register
POST   /api/auth/logout
POST   /api/auth/refresh
GET    /api/auth/me
DELETE /api/auth/account
GET    /api/users/me
PUT    /api/users/me
PATCH  /api/users/me
PUT    /api/users/me/profile
PATCH  /api/users/me/profile
PUT    /api/users/me/creator-info-storage
GET    /api/users/me/creator-identity-vault
PUT    /api/users/me/creator-identity-vault
POST   /api/users/me/creator-identity-vault/recover
DELETE /api/users/me/creator-identity-vault
```

说明：
- `PUT/PATCH /api/users/me` 与 `PUT/PATCH /api/users/me/profile` 均用于更新当前登录用户资料（昵称、头像、简介），`/profile` 为兼容旧前端保留。
- `PUT /api/users/me/creator-info-storage` 当前只负责切换实名信息保存策略
- 创作者身份保险箱当前已提供最小 CRUD，前后端职责说明见 `docs/CREATOR_IDENTITY_VAULT_MINIMAL_DESIGN.md`

### Music
```text
POST   /api/music-generations
GET    /api/music-generations/:jobId
GET    /api/musics
GET    /api/musics/:id
DELETE /api/musics/:id
```

### Visibility / Share
```text
POST   /api/musics/:id/share-links
GET    /api/musics/:id/share-links/current
POST   /api/musics/:id/publish
POST   /api/musics/:id/unpublish
POST   /api/musics/:id/unshare
GET    /api/share/:token
```

### Social
```text
POST   /api/musics/:id/resonances
DELETE /api/musics/:id/resonances
POST   /api/musics/:id/favorites
DELETE /api/musics/:id/favorites
POST   /api/users/:id/follow
DELETE /api/users/:id/follow
GET    /api/users/:id/followers
GET    /api/users/:id/following
```

### Copyright / Moderation / Admin
```text
POST   /api/wallet-bindings/prepare
POST   /api/wallet-bindings
GET    /api/me/wallet-binding
POST   /api/musics/:id/copyright-claims/prepare
POST   /api/musics/:id/copyright-claims
POST   /api/musics/:id/copyright-publishes/prepare
POST   /api/musics/:id/copyright-publishes
GET    /api/musics/:id/copyright
GET    /api/copyright-jobs/:jobId
POST   /api/reports
GET    /api/admin/reports
POST   /api/admin/musics/:id/takedown
GET    /api/admin/generation-jobs
```

## 数据库建议

推荐的核心表：
- `users`
- `refresh_tokens`
- `creator_identity_vault`
- `user_wallet_bindings`
- `musics`
- `music_generation_jobs`
- `music_visibility_history`
- `music_share_links`
- `music_resonances`
- `music_favorites`
- `user_follows`
- `copyright_claim_jobs`
- `reports`
- `admin_audit_logs`

设计原则：
- 关系表是事实源，计数字段是冗余字段
- 音频不入库，只存对象存储地址
- 分享 token 只存哈希
- 举报、下架、封禁都要有审计日志
- 钱包地址可入库，私钥不入库

## 缓存与队列

### Redis 适用场景
- access token / refresh token 黑名单
- 登录和接口限流
- 热门榜、分享来源短期统计
- 音乐详情热点缓存
- 媒体播放地址短期缓存
- 分布式锁：发布、取消发布、取消分享、重复共鸣

### 队列任务
- `music_generation`
- `audio_upload`
- `audio_transcode`
- `tag_enrichment`
- `copyright_claim`
- `share_stat_flush`

## 客户端播放与缓存策略

- 首次播放：流式播放
- 我的作品：积极缓存
- 我的收藏：中等积极缓存
- 公开发现流：只做短期缓存
- 用户显式下载：进入独立离线文件管理

## 后台管理最小范围

MVP 后台至少要支持：
- 用户查询、封禁、解封
- 作品查询、下架、恢复
- 举报查看和处理
- AI 任务监控和失败重试
- 版权状态查询
- 操作审计日志

## 实施优先级

P0：
- 冻结 OpenAPI 和错误码
- 建模 `visibility` / `moderationStatus`
- 建立 AI 生成异步任务流
- 实现分享 token 和状态日志
- 实现最小后台：举报、下架、任务监控

P1：
- 来源统计
- 推荐流缓存
- 版权确权完整链路
- 实名信息服务端加密备份

P2：
- 成本看板
- 更智能的推荐
- 运营位和活动分享策略
