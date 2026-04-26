# Moodity 开发与部署指南

## 目录结构

```
workshop3/
├── webapp/          # 前端 PWA（React + Vite + Tailwind）
├── admin/           # 管理后台（React + Vite + Ant Design）
├── backend/         # 后端 API（NestJS + TypeORM + PostgreSQL）
├── website/         # 官网（纯静态，无后端调用）
└── docs/            # 文档
```

---

## 一、开发环境

### 1.1 主机信息

| 环境 | IP | SSH |
|------|-----|-----|
| 开发机 | 52.192.15.189 | 直接访问 |
| 正式服务器 | 172.31.9.67 | `ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67` |

### 1.2 Backend 开发环境

**技术栈：** NestJS + TypeORM + PostgreSQL + Redis + BullMQ

**启动方式（Docker Compose）：**
```bash
cd ~/workshop3/backend
docker compose up -d          # 启动 postgres + redis + api
docker compose logs -f api    # 查看日志
docker compose down           # 停止
```

**配置文件：** `backend/.env`
- 数据库/Redis 在 Docker 内通过服务名访问（`postgres` / `redis`）
- API 端口：`3000`
- `MUSIC_PROVIDER=minimax`（通过 Replicate 调用）
- `LLM_PROVIDER=zhipu`（智谱 GLM-4-Flash）

**Docker Compose 文件：** `docker-compose.yml`
- 使用 `Dockerfile.dev`（bind mount `.:/app`，热重载）
- 容器名：`emotion_music_api` / `emotion_music_db` / `emotion_music_redis`
- 网络：`emotion_music_dev_network`

**开发环境数据库连接：**
```
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=emotion_music
DATABASE_PASSWORD=emotion_music_password
DATABASE_NAME=emotion_music
```
> 开发机直接用 localhost 是因为 postgres 端口未暴露到宿主机，API 容器通过 Docker 网络访问。

### 1.3 Webapp 开发环境

**技术栈：** React 18 + Vite 6 + Tailwind CSS 4 + Motion

**启动方式：**
```bash
cd ~/workshop3/webapp
npm run dev          # 启动 dev server，默认端口 5173
```

**配置文件：** `webapp/.env`（可选，开发时不必须）
```env
VITE_DEV_PROXY_TARGET=http://emotion_music_api:3000  # API 代理目标
```

**Vite 代理：** `vite.config.ts` 中配置了 `/api` 请求代理到后端。
- 开发机直接访问后端时设 `VITE_DEV_PROXY_TARGET=http://localhost:3000`
- Docker 内通过服务名访问时设 `http://emotion_music_api:3000`

**构建：**
```bash
npm run build        # 输出到 dist/
```

### 1.4 Admin 开发环境

**技术栈：** React + Vite + Ant Design + TanStack Query

**启动方式：**
```bash
cd ~/workshop3/admin
npm run dev          # 默认端口 3050
```

**Docker 启动（开发）：**
```bash
cd ~/workshop3/admin
docker compose up -d
# 容器名：emotion_music_admin_dev，端口 3050
```

**构建：**
```bash
npm run build        # 需要 tsc + vite build
```

### 1.5 Website

纯静态站，直接打包 `dist/` 放到 nginx 即可。

---

## 二、生产环境架构

### 2.1 服务器布局

正式服务器 `172.31.9.67`（域名 `moodity.xyz`）：

| 域名 | 服务 | 部署方式 | nginx 路径 |
|------|------|---------|-----------|
| `www.moodity.xyz` | 官网 | 静态文件 | `/usr/share/nginx/html/moodity.website` |
| `app.moodity.xyz` | PWA 前端 | 静态文件 | `/usr/share/nginx/html/moodity.webapp` |
| `admin.moodity.xyz` | 管理后台 | 静态文件 | `/usr/share/nginx/html/moodity.admin` |
| `api.moodity.xyz` | 后端 API | Docker 容器 | proxy_pass → `172.17.0.1:3000` |

**nginx 容器：** `nginx-multi-domain`，配置文件 `~/nginx/conf.d/moodity.conf`
- 所有前端应用通过 nginx 直接提供静态文件
- API 通过反向代理到后端 Docker 容器端口 3000
- 所有域名已配置 SSL（Let's Encrypt）
- SPA 路由：`try_files $uri $uri/ /index.html`

### 2.2 Backend 生产容器

**使用 `docker-compose.prod.yml` + `Dockerfile.prod`：**

```bash
# 生产容器名
emotion_music_api_prod    # API 服务，端口 3000
emotion_music_db_prod     # PostgreSQL，端口 5432（未暴露）
emotion_music_redis_prod  # Redis，端口 6379（未暴露）
```

**网络：** `emotion_music_prod_network`
- API 通过 Docker 内部网络访问 DB/Redis（服务名 `postgres` / `redis`）
- DB/Redis 端口不暴露到宿主机

**配置文件：** `~/moodity/.env.prod`
- `DATABASE_HOST=postgres`（Docker 服务名）
- `REDIS_HOST=redis`（Docker 服务名）
- `FRONTEND_URL=https://app.moodity.xyz`
- `SHARE_BASE_URL=https://api.moodity.xyz`
- `CORS_ORIGINS=https://app.moodity.xyz,https://admin.moodity.xyz,https://www.moodity.xyz`
- 所有密钥（JWT、AWS、API Key 等）

**关键：** Dockerfile.prod 使用多阶段构建（builder → runtime），最终运行 `node dist/main.js`。

### 4.3 环境变量文件命名规范

各模块命名统一，不再混用 `.env.prod` 和 `.env.production`：

| 模块 | 开发配置 | 生产配置 | 加载方式 |
|------|---------|---------|---------|
| **webapp** | `.env` | `.env.production` | Vite 自动按 mode 加载（`npm run build` = production） |
| **backend** | `.env` | `.env.prod` | `docker-compose.prod.yml` 中 `env_file: .env.prod` 显式引用 |
| **admin** | `.env`（按需创建） | `.env.prod`（按需创建） | 构建时通过 `ARG` 注入，参考 `Dockerfile.prod` |

**模板文件：**
- `webapp/` → `.env.example`（开发模板）、`.env.production.example`（生产模板）
- `backend/` → `.env.example`（开发模板）、`.env.prod.example`（生产模板）
- `admin/` → `.env.example`（开发模板）、`.env.prod.example`（生产模板）

---

## 三、部署流程

### 3.1 Webapp 部署

```bash
# 1. 本地构建
cd ~/workshop3/webapp && npm run build

# 2. 同步到本地 nginx 目录（可选，用于本地预览）
rsync -avz --delete dist/ ~/nginx/sites/moodity.webapp/

# 3. 推送到正式服务器
rsync -avz --delete \
  -e "ssh -i ~/work4/FinRead.pem" \
  ~/nginx/sites/moodity.webapp/ ubuntu@172.31.9.67:~/nginx/sites/moodity.webapp/
```

### 3.2 Admin 部署

```bash
# 1. 本地构建
cd ~/workshop3/admin && npm run build

# 2. 同步到本地 nginx 目录
rsync -avz --delete dist/ ~/nginx/sites/moodity.admin/

# 3. 推送到正式服务器
rsync -avz --delete \
  -e "ssh -i ~/work4/FinRead.pem" \
  ~/nginx/sites/moodity.admin/ ubuntu@172.31.9.67:~/nginx/sites/moodity.admin/
```

### 3.3 Backend 部署

```bash
# 1. 推送源码到正式服务器（排除敏感和构建目录）
rsync -avz --delete \
  --exclude='.env' \
  --exclude='.env.prod' \
  --exclude='node_modules' \
  --exclude='dist' \
  -e "ssh -i ~/work4/FinRead.pem" \
  ~/workshop3/backend/ ubuntu@172.31.9.67:~/moodity/

# 2. 在正式服务器构建并启动 API 容器
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "cd ~/moodity && docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build --no-deps api"
```

**重要说明：**
- 必须使用 `--env-file .env.prod`，否则环境变量不会被加载
- `--no-deps` 表示不重建 postgres/redis 容器（使用已有的 prod 容器和数据）
- `.env.prod` 已在 `.gitignore` / rsync 排除中，不会覆盖正式配置

**查看日志：**
```bash
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker logs emotion_music_api_prod --tail 50 -f"
```

**重启（不重建）：**
```bash
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker restart emotion_music_api_prod"
```

### 3.4 Website 部署

```bash
# 纯静态，构建后直接推送
cd ~/workshop3/website && npm run build
rsync -avz --delete \
  -e "ssh -i ~/work4/FinRead.pem" \
  ~/nginx/sites/moodity.website/ ubuntu@172.31.9.67:~/nginx/sites/moodity.website/
```

### 3.5 Nginx 重载

当 nginx 配置变更后：
```bash
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker exec nginx-multi-domain nginx -s reload"
```

---

## 四、关键配置对照

### 4.1 Backend 环境变量对比

| 变量 | 开发环境 | 生产环境 |
|------|---------|---------|
| `NODE_ENV` | `development` | `production` |
| `DATABASE_HOST` | `localhost` | `postgres`（Docker 服务名） |
| `REDIS_HOST` | `localhost` | `redis`（Docker 服务名） |
| `FRONTEND_URL` | `http://52.192.15.189:3080` | `https://app.moodity.xyz` |
| `SHARE_BASE_URL` | `http://52.192.15.189:3000` | `https://api.moodity.xyz` |
| `CORS_ORIGINS` | `http://...:3080,...:3050` | `https://app/admin/www.moodity.xyz` |

### 4.2 Webapp 环境变量

| 变量 | 开发 | 生产 |
|------|------|------|
| `VITE_API_BASE_URL` | `/api`（Vite 代理） | `/api`（nginx 代理） |
| `VITE_PUBLIC_APP_URL` | - | `https://app.moodity.xyz` |

### 4.3 Docker Compose 文件对照

| 用途 | 文件 | Dockerfile | 容器名后缀 | 网络 |
|------|------|-----------|-----------|------|
| 后端开发 | `docker-compose.yml` | `Dockerfile.dev` | (无后缀) | `emotion_music_dev_network` |
| 后端生产 | `docker-compose.prod.yml` | `Dockerfile.prod` | `_prod` | `emotion_music_prod_network` |
| Admin 开发 | `admin/docker-compose.yml` | `Dockerfile` | `_dev` | `emotion_music_dev_network` |
| Admin 生产 | `admin/docker-compose.prod.yml` | `Dockerfile.prod` | `_prod` | standalone |

---

## 五、常用运维命令

### 5.1 正式服务器状态检查

```bash
# 查看所有 Moodity 相关容器
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker ps --format '{{.Names}} {{.Status}} {{.Ports}}' | grep emotion"

# 检查 API 健康状态
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "curl -s http://localhost:3000/api/credits/rules | head -c 100"

# 查看 API 日志
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker logs emotion_music_api_prod --tail 50"

# 检查 nginx 状态
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker ps --format '{{.Names}} {{.Status}}' | grep nginx"
```

### 5.2 数据库操作

```bash
# 进入生产数据库容器
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker exec -it emotion_music_db_prod psql -U emotion_music -d emotion_music"

# 备份数据库
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker exec emotion_music_db_prod pg_dump -U emotion_music emotion_music > ~/backup_$(date +%Y%m%d).sql"
```

### 5.3 完整重建（谨慎使用）

```bash
# 停止并删除 API 容器（不影响数据库）
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "docker stop emotion_music_api_prod && docker rm emotion_music_api_prod"

# 重新构建并启动
ssh -i ~/work4/FinRead.pem ubuntu@172.31.9.67 \
  "cd ~/moodity && docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build --no-deps api"
```

---

## 六、注意事项

1. **后端 `.env.prod` 不要覆盖** — rsync 已排除 `.env` 和 `.env.prod`，正式配置不会被本地覆盖
2. **后端 `--env-file .env.prod` 必须指定** — docker compose 默认只读 `.env`，生产环境必须显式指定 `.env.prod`
3. **前端生产构建自动加载 `.env.production`** — 不需要额外参数，`npm run build` 自动读取
3. **`--no-deps` 保护数据库** — 重建 API 时不要连带重建 postgres/redis，否则数据会丢失
4. **前端构建无需环境变量** — webapp 和 admin 的生产构建不依赖构建时环境变量，`/api` 路径通过 nginx 统一代理
5. **Admin 构建需要 tsc** — `npm run build` 会先执行 `tsc -b` 类型检查再 vite build，类型错误会导致构建失败
6. **SPA 路由** — nginx 已配置 `try_files $uri $uri/ /index.html`，前端路由刷新不会 404
7. **S3 存储代理** — 后端提供 `/api/storage/proxy` 端点，用于前端 html-to-image 等场景避免 CORS 问题
