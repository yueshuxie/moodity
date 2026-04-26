# Deployment Split Recommendation

## 目标

当前项目包含 3 个主要模块：

- `backend`：后端 API 与分享预览服务
- `webapp`：用户前台
- `admin`：管理后台

建议将这 3 个模块在职责和部署方式上进一步解耦：

- 开发环境：各自独立运行，优先使用 Vite dev server，不强依赖 Nginx
- 生产环境：由独立 Nginx 统一承接 `80/443`，前端使用 `dist` 静态分发，后端继续提供 API 和分享服务

---

## 当前结构的主要问题

- `admin` 虽然在独立目录中，但目前可被 `backend/docker-compose.yml` 一起拉起，边界不够清晰
- `webapp` 当前是开发态容器，`admin` 当前更像生产态静态托管，两个前端运行模式不一致
- 后续如果 `backend`、`webapp`、`admin` 部署到不同服务器，当前结构会增加迁移成本
- 分享预览、API、前端静态站点的对外入口尚未彻底按环境拆开

---

## 推荐架构

### 开发环境

开发环境的目标是提高联调效率，保留热更新能力，不先引入 Nginx。

建议端口分配如下：

- `backend`
  - 对外端口：`3000`
  - 职责：业务 API、分享预览页、分享图
- `webapp`
  - 对外端口：`3080`
  - 运行方式：`npm run dev`
  - `/api` 代理到 `backend:3000`
- `admin`
  - 对外端口：`3050`
  - 运行方式：`npm run dev`
  - `/api` 代理到 `backend:3000`

开发环境访问关系：

- 用户前台：`http://localhost:3080`
- 管理后台：`http://localhost:3050`
- 后端 API：`http://localhost:3000/api`
- 用户主分享页：`http://localhost:3080/share/:token`
- 兼容预览页：`http://localhost:3000/s/:token`

结论：

- 开发环境下，`webapp` 和 `admin` 都不必强依赖 Nginx
- 仅保留 `backend`、`webapp`、`admin` 三个独立服务即可

### 生产环境

生产环境的目标是统一公网入口、启用 HTTPS、支持静态分发与反向代理。

建议结构如下：

- `backend`
  - 独立部署
  - 内部监听端口：`3000`
  - 提供 `/api/...`
  - 提供 `/s/:token`、`/s/:token/og` 兼容预览链路
  - 提供 `/meta/share/:token`、`/meta/share/:token/og` 给统一入口层内部转发
- `webapp`
  - 先构建 `dist`
  - 不再使用 `vite dev`
- `admin`
  - 先构建 `dist`
  - 不再使用 `vite dev`
- `nginx`
  - 独立部署
  - 对外仅开放 `80/443`
  - 负责静态分发与反向代理

Nginx 在生产环境中的职责：

- 分发 `webapp dist`
- 分发 `admin dist`
- 反向代理 `/api` 到 `backend:3000`
- 对真人访问，将 `/share/:token` 转发到 `webapp`
- 对社交爬虫访问，将 `/share/:token` 转发到 `backend /meta/share/:token`
- 将 `/share/:token/og` 转发到 `backend`
- 统一处理 HTTPS、压缩、缓存、跨域和安全响应头

---

## 路由与域名建议

推荐优先采用子域名方案：

- `app.example.com` -> `webapp`
- `admin.example.com` -> `admin`
- `api.example.com` -> `backend`
- `share.example.com` 或 `app.example.com/share/...` -> 用户分享页

备选方案是同域路径：

- `/` -> `webapp`
- `/admin/` -> `admin`
- `/api/` -> `backend`
- `/share/` -> `webapp`，由入口层按 User-Agent 决定是否转发到后端元数据页

建议优先子域名方案，原因：

- 路由边界更清晰
- 前端 `base` 配置更简单
- 更适合将来分服务器部署
- 更利于分享链接、缓存和证书管理

---

## Docker Compose 拆分建议

建议将服务拆成独立 Compose：

- `backend/docker-compose.yml`
  - 只负责 `backend`、数据库、Redis 等后端依赖
- `webapp/docker-compose.dev.yml`
  - 只负责 `webapp` 开发态运行
- `admin/docker-compose.dev.yml`
  - 只负责 `admin` 开发态运行
- `infra/nginx/docker-compose.yml`
  - 只负责生产环境的 Nginx 统一入口

同时建议补充：

- `webapp/Dockerfile.prod`
- `admin/Dockerfile.prod`

用于生成生产环境的静态站点镜像或构建产物。

---

## 服务职责边界

建议明确以下职责：

### backend

- 用户认证、音乐生成、版权、天气、社交等业务 API
- 分享链接生成
- 分享预览页和分享图生成
- 不负责前端开发服务器
- 生产环境中不负责托管前端静态文件

### webapp

- 普通用户前台页面
- 开发态使用 Vite
- 生产态输出 `dist`

### admin

- 管理后台页面
- 开发态使用 Vite
- 生产态输出 `dist`

### nginx

- 仅作为生产入口层
- 不应成为开发环境的强依赖

---

## 关键环境变量建议

建议统一以下变量命名：

- `BACKEND_BASE_URL`
- `FRONTEND_URL`
- `ADMIN_URL`
- `SHARE_BASE_URL`
- `CORS_ORIGINS`

说明：

- `BACKEND_BASE_URL`：前端访问后端 API 的基础地址
- `FRONTEND_URL`：后端拼接前台跳转地址时使用
- `ADMIN_URL`：后台地址，便于后续通知或管理链接拼装
- `SHARE_BASE_URL`：后端兼容预览页或内部元数据服务的对外地址
- `CORS_ORIGINS`：后端允许访问的前端域名列表

生产环境中，`SHARE_BASE_URL` 不应长期使用 `:3000` 这类开发端口，而应切换为正式 HTTPS 域名。

---

## 推荐实施顺序

建议按下面顺序执行：

1. 先把 `admin` 从 `backend/docker-compose.yml` 的耦合关系中拆出来
2. 保持 `backend` 独立提供 `3000` 服务
3. 为 `webapp` 和 `admin` 各自补齐独立开发态 compose
4. 为 `webapp` 和 `admin` 增加生产构建路径和 `Dockerfile.prod`
5. 新建 `infra/nginx`，只承担生产环境统一入口
6. 最后再切换正式域名、HTTPS 和分享预览地址

---

## 最终建议

可以将当前项目的目标状态概括为：

- 开发环境：`backend:3000`、`webapp:3080`、`admin:3050`
- 生产环境：`nginx:80/443` 统一对外，后端内部仍为 `3000`
- `webapp` 与 `admin` 在开发态走 Vite，在生产态走 `dist`
- 分享链接由 `backend` 负责，但对外地址应通过正式域名暴露，而不是长期直接使用开发端口

这套结构比当前更清晰，也更适合后续多服务器部署、独立发布和统一网关治理。
