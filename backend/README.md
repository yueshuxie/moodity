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

### 3. 启动数据库

```bash
# 使用 Docker 启动 PostgreSQL 和 Redis
docker-compose up -d
```

### 4. 运行开发服务器

```bash
npm run start:dev
```

### 5. 访问 API 文档

打开浏览器访问: http://localhost:3000/api/docs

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
- `POST /api/musics/:id/publish` - 发布到发现页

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
| JWT_SECRET | JWT 密钥 | - |
| RMC_RPC_URL | RMC 节点 RPC 地址 | http://localhost:8545 |
| STORAGE_ENDPOINT | 对象存储 Endpoint | - |
