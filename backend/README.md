# 情绪音乐 APP 后端

基于 NestJS 的情绪型 AI 音乐生成应用后端服务。

## 技术栈

- **语言**: TypeScript
- **框架**: NestJS
- **数据库**: PostgreSQL
- **缓存**: Redis
- **队列**: BullMQ
- **对象存储**: S3 兼容（阿里云 OSS / AWS S3）

## 项目结构

```
backend/
├── docs/
│   └── openapi.yaml          # OpenAPI 规范文档
├── src/
│   ├── common/
│   │   ├── decorators/       # 自定义装饰器
│   │   ├── filters/          # 异常过滤器
│   │   ├── guards/           # 守卫（JWT、角色）
│   │   └── interceptors/     # 拦截器
│   ├── modules/
│   │   ├── auth/             # 认证模块
│   │   ├── user/             # 用户模块
│   │   ├── music/            # 音乐模块
│   │   ├── social/           # 社交模块
│   │   ├── copyright/        # 版权认证模块
│   │   ├── admin/            # 后台管���模块
│   │   └── storage/          # 存储模块
│   ├── jobs/                 # 队列任务
│   ├── app.module.ts
│   └── main.ts
├── .env.example
├── package.json
├── tsconfig.json
└── nest-cli.json
```

## 快速开始

### 1. 安装依赖

```bash
cd backend
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 文件，配置数据库、Redis 等
```

### 3. 启动后端开发栈

```bash
# 使用 Docker 启动 backend + PostgreSQL + Redis
docker compose up -d
```

### 生产容器启动

```bash
# 方案1（推荐）：与当前 .env 保持一致的配置直接作为生产配置
cp .env .env.prod
# 或者从历史模板生成
cp .env.prod.example .env.prod
# 按正式环境改掉数据库、密钥和域名配置
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

建议 `SHARE_BASE_URL` 与 `api.moodity.xyz` 对齐，`FRONTEND_URL` 使用 `https://app.moodity.xyz`。

### 邮箱验证码发送（Resend）

当前后端支持两种模式：

- `EMAIL_PROVIDER=mock`
  开发联调用，不真实发邮件；当 `NODE_ENV=development` 且 `EMAIL_DEV_RETURN_CODE=true` 时，接口会直接返回验证码。
- `EMAIL_PROVIDER=resend`
  通过 Resend 真实发送验证码邮件。

推荐生产配置：

```bash
EMAIL_PROVIDER=resend
EMAIL_DEV_RETURN_CODE=false
RESEND_API_KEY=re_xxx
RESEND_FROM="Moodity <noreply@mail.moodity.xyz>"
RESEND_REPLY_TO=support@moodity.xyz
RESEND_API_URL=https://api.resend.com
RESEND_SEND_TIMEOUT_MS=10000
```

接入步骤：

1. 在 Resend 控制台创建 API Key
2. 验证发信域名（推荐单独使用 `mail.moodity.xyz`）
3. 按 Resend 要求配置 SPF / DKIM / 可选 DMARC
4. 将上述变量写入 `.env` / `.env.prod`
5. 重启后端服务

注意：

- 如果 `EMAIL_PROVIDER=resend` 但未正确配置 `RESEND_API_KEY` 或 `RESEND_FROM`，发送验证码接口会直接失败，不会假成功。
- 生产环境务必关闭 `EMAIL_DEV_RETURN_CODE`。

### 4. 访问 API 文档

```bash
打开浏览器访问: http://localhost:3000/api/docs
```

### 5. 本地直接运行（可选）

如果你不想通过 Docker 跑后端 API，也可以在宿主机直接运行：

```bash
npm run start:dev
```

## 开发环境职责说明

当前 `backend/docker-compose.yml` 只负责后端开发栈，并且 `api` 容器会直接以 watch 模式运行：

- `api`：NestJS API，默认对外 `3000`
- `postgres`：数据库
- `redis`：缓存

前端不再由 `backend` compose 一起带起：

- `webapp` 请使用 [webapp/docker-compose.yml](/home/ubuntu/workshop3/webapp/docker-compose.yml)
- `admin` 请使用 [admin/docker-compose.yml](/home/ubuntu/workshop3/admin/docker-compose.yml)

三个模块通过共享 Docker 网络 `emotion_music_dev_network` 联通。

推荐开发环境启动顺序：

```bash
# 1. 启动后端
cd backend
docker compose up -d

# 2. 启动用户前台
cd ../webapp
docker compose up -d

# 3. 启动管理后台
cd ../admin
docker compose up -d
```

## 核心 API 端点

### 认证
- `POST /api/auth/send-verification-code` - 发送邮箱验证码
- `POST /api/auth/verify-code` - 验证邮箱验证码
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/refresh` - 刷新令牌
- `GET /api/auth/me` - 获取当前用户
- `GET /api/users/me` - 获取当前用户详细资料
- `PUT /api/users/me` - 更新当前用户资料（昵称、头像、简介）
- `PATCH /api/users/me` - 更新当前用户资料（PATCH 兼容）
- `PUT /api/users/me/profile` - 更新当前用户资料（兼容端点）
- `PATCH /api/users/me/profile` - 更新当前用户资料（兼容端点）
- `PUT /api/users/me/creator-info-storage` - 配置实名信息保存策略

### 音乐
- `POST /api/music-generations` - 创建音乐生成任务
- `GET /api/music-generations/:jobId` - 查询任务状态
- `GET /api/musics` - 获取音乐列表
- `GET /api/musics/:id` - 获取音乐详情
- `POST /api/musics/:id/share-links` - 生成分享链接
- `GET /s/:token` - 兼容旧链路的分享预览页
- `GET /s/:token/og` - 兼容旧链路的分享卡片图（当前为 SVG）
- `GET /meta/share/:token` - 内部分享元数据页（供统一入口层转发）
- `GET /meta/share/:token/og` - 内部分享元数据图（供统一入口层转发）
- `POST /api/musics/:id/publish` - 发布到发现页
- `GET /api/meta/weather?lat=<纬度>&lon=<经度>&lang=zh|en&provider=auto|weatherapi|openweather` - 获取实时天气上下文（含天气、时段、定位）

### 存储
- `POST /api/storage/upload` - 上传文件
- `POST /api/storage/presigned-url` - 获取上传预签名 URL
- `GET /api/storage/view?url=<完整文件URL>|?key=<对象Key>` - 文件可访问视图（私有对象返回签名 URL）

### 社交
- `POST /api/musics/:id/resonances` - 创建共鸣
- `POST /api/musics/:id/favorites` - 收藏音乐
- `POST /api/users/:id/follow` - 关注用户

### 版权
- `POST /api/wallet-bindings` - 绑定钱包
- `POST /api/musics/:id/copyright-claims/prepare` - 准备版权声明
- `POST /api/musics/:id/copyright-claims` - 提交版权声明
- `GET /api/musics/:id/copyright` - 获取版权信息

## 版权认证流程

```
1. 用户绑定钱包
   POST /api/wallet-bindings

2. 准备版权声明（获取 EIP-712 待签名数据）
   POST /api/musics/:id/copyright-claims/prepare

3. 前端使用本地钱包签名

4. 提交版权声明
   POST /api/musics/:id/copyright-claims

5. 后端 Relayer 代付 Gas，调用智能合约

6. 等待 OTS 锚定完成（约 1 小时）

7. 获取证书
   GET /api/musics/:id/copyright
```

## 数据库迁移

```bash
# 生成迁移文件
npm run migration:generate -- -n MigrationName

# 执行迁移
npm run migration:run

# 回滚迁移
npm run migration:revert
```

## 测试

```bash
# 单元测试
npm run test

# 测试覆盖率
npm run test:cov
```

## Docker 部署

```bash
# 构建镜像
docker build -t emotion-music-backend .

# 运行容器
docker run -p 3000:3000 --env-file .env emotion-music-backend
```

## 环境变量说明

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| NODE_ENV | 运行环境 | development |
| PORT | 服务端口 | 3000 |
| DATABASE_HOST | 数据库地址 | localhost |
| DATABASE_PORT | 数据库端口 | 5432 |
| REDIS_HOST | Redis 地址 | localhost |
| FRONTEND_URL | 公网前端或统一入口地址；生成给用户的分享链接会指向 `https://<frontend>/share/:token` | - |
| SHARE_BASE_URL | 后端分享预览基地址；用于兼容 `/s/:token` 和内部元数据渲染 | - |
| JWT_SECRET | JWT 密钥 | - |
| RMC_RPC_URL | RMC 节点 RPC 地址 | http://localhost:8545 |
| STORAGE_ENDPOINT | 对象存储 Endpoint | - |
| WEATHER_PROVIDER | 天气源策略（auto / weatherapi / openweather） | auto |
| WEATHERAPI_API_KEY | WeatherAPI API Key | - |
| WEATHERAPI_API_URL | WeatherAPI 接口地址（可选） | https://api.weatherapi.com/v1/current.json |
| OPENWEATHERMAP_API_KEY | OpenWeatherMap API Key | - |
| OPENWEATHERMAP_API_URL | OpenWeatherMap 接口地址（可选） | https://api.openweathermap.org/data/2.5/weather |
| WEATHER_PROXY_TIMEOUT_MS | 天气代理超时（ms） | 8000 |
| WEATHER_CACHE_TTL_MS | 天气缓存 TTL（ms） | 600000 |
| WEATHER_FALLBACK_TO_MOCK | 失败时是否回退到本地模拟天气 | true |

## 分享预览页说明

- 开发环境当前仍以 `FRONTEND_URL/share/:token` 为主，不依赖统一入口层。
- `/s/:token` 仍可用，但更适合作为兼容旧链路的预览页，而不是继续对用户直接暴露。
- 生产环境如果部署了统一入口层，建议让社交爬虫访问 `/share/:token` 时由入口层转发到后端 `/meta/share/:token`。
- `og:image` 也建议通过统一入口层把 `/share/:token/og` 转发到后端，而不是继续向用户暴露 `/s/:token/og`。
- `SHARE_BASE_URL` 主要用于后端自身的预览页输出和兼容链路；对用户侧分享链接，优先使用 `FRONTEND_URL`。
