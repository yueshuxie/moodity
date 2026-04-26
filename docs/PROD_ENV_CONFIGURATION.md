# 生产环境配置（仓库内完成，不改 nginx）

当前仓库的正式发布策略是：
- `backend`：独立运行 API 与分享元数据服务（通过 `docker compose -f docker-compose.prod.yml`）
- `webapp`：先构建 `dist`，再交给 Nginx 分发
- `admin`：先构建 `dist`，再交给 Nginx 分发
- `website`：先构建 `dist`，再交给 Nginx 分发

域名映射建议：
- `app.moodity.xyz` -> 用户前台 `webapp`
- `admin.moodity.xyz` -> 后台 `admin`
- `www.moodity.xyz` -> 官网 `website`
- `api.moodity.xyz` -> 后端 `backend`

## 一、环境变量文件统一命名

项目内生产变量文件统一使用 `.env.prod`，`.env.production` 仅保留历史兼容不再作为主线文档。

### backend（`backend/.env.prod`）

建议值：

- `FRONTEND_URL=https://app.moodity.xyz`
- `SHARE_BASE_URL=https://api.moodity.xyz`
- `CORS_ORIGINS=https://app.moodity.xyz,https://admin.moodity.xyz,https://www.moodity.xyz`

### webapp（`webapp/.env.prod`）

建议值：

- `VITE_API_BASE_URL=https://api.moodity.xyz/api`
- `VITE_PUBLIC_APP_URL=https://app.moodity.xyz`
- `VITE_SHARE_BASE_URL=https://app.moodity.xyz`

### admin（`admin/.env.prod`）

建议值：

- `VITE_API_URL=https://api.moodity.xyz/api`
- `VITE_API_BASE_URL=https://api.moodity.xyz/api`

## 二、启动顺序（仓库内）

### 1) backend（必须）

```bash
cd backend
cp .env .env.prod
# 按实际生产密钥、数据库、RPC、S3 等值补齐 .env.prod
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

### 2) webapp（静态构建产物）

```bash
cd ../webapp
cp .env .env.prod || cp .env.prod.example .env.prod
npm ci
npm run build
```

### 3) admin（静态构建产物）

```bash
cd ../admin
cp .env .env.prod || cp .env.example .env.prod || cp .env.prod.example .env.prod
npm ci
npm run build
```

`dist` 输出后交给对应的 Nginx 站点目录：
- `webapp/dist` -> `~/nginx/sites/moodity.webapp`
- `admin/dist` -> `~/nginx/sites/moodity.admin`
- `website/dist` -> `~/nginx/sites/moodity.website`

## 三、运行模型说明

- 先起 `backend`，确认 `:3000` 正常后再部署前端 `dist`。
- `webapp/admin` 不再默认依赖 `docker compose -f docker-compose.prod.yml` 运行（仅在单独需要镜像化时可选）。
- Nginx 负责 `80/443` 对外端口映射和子域名路由。

## 四、上线前核对项

- `backend` 健康检查：`GET https://api.moodity.xyz/api/health`（或内网网关地址）
- 前端分享链接是 `https://app.moodity.xyz/share/<token>`（由 Nginx 或网关统一转发）
- `CORS_ORIGINS` 已包含 `admin` 与 `www` 两个前端域名
- `webapp`、`admin` 的 API 地址均指向 `https://api.moodity.xyz/api`
