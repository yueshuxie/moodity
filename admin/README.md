# Emotion Music Admin

管理后台前端，基于 React + TypeScript + Vite。

## 开发环境

推荐与 `backend` 分开启动：

```bash
# 1. 先启动后端开发栈
cd ../backend
docker compose up -d

# 2. 再启动管理后台
cd ../admin
docker compose up -d
```

默认访问地址：

- 管理后台：`http://localhost:3050`
- 后端 API：`http://localhost:3000/api`

当前 `admin/docker-compose.yml` 的运行方式是：

- 使用 `node:20-alpine` 启动 Vite dev server
- 对外暴露 `3050`
- 通过共享 Docker 网络 `emotion_music_dev_network` 访问后端
- 将浏览器发出的 `/api` 请求代理到 `emotion_music_api:3000`

## 本地直接运行

```bash
npm install
npm run dev
```

如果不是通过 Docker 共享网络运行，而是直接在宿主机启动后端，可在 `.env` 中设置：

```bash
VITE_DEV_PROXY_TARGET=http://127.0.0.1:3000
```

## 生产环境（静态构建）

```bash
cp .env.example .env.prod || cp .env.prod.example .env.prod
npm install
npm run build
```

默认产物：`admin/dist`，交由 `Nginx` 对应站点目录托管（例如 `~/nginx/sites/moodity.admin`）。

说明：

- `/api` 由 `VITE_API_URL` 注入到构建阶段，最终运行时直接请求 `https://api.moodity.xyz/api`（或你配置的地址）

## 相关文件

- [docker-compose.yml](/home/ubuntu/workshop3/admin/docker-compose.yml)
- [Dockerfile](/home/ubuntu/workshop3/admin/Dockerfile)
- [vite.config.ts](/home/ubuntu/workshop3/admin/vite.config.ts)
- [nginx.conf](/home/ubuntu/workshop3/admin/nginx.conf)

说明：

- 当前 `nginx.conf` 主要用于后续生产态静态分发
- 当前开发环境默认不依赖 Nginx
