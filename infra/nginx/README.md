# Nginx Entry Layer

该目录预留给生产环境统一入口层。

目标职责：

- 对外暴露 `80/443`
- 分发 `webapp` 与 `admin` 的静态 `dist`
- 反向代理 `/api` 到 `backend:3000`
- 在生产环境中为 `/share/:token` 提供统一入口层转发

当前开发环境默认不依赖这里的 Nginx：

- `backend`：`3000`
- `webapp`：`3080`
- `admin`：`3050`

后续切换生产部署时，再在此目录补充：

- `docker-compose.yml`
- `nginx.conf`
- 证书与 HTTPS 配置

当前仓库中的 `nginx.conf` 和 `docker-compose.yml` 只是生产预留骨架，不是当前开发环境的有效入口。

这份骨架主要服务于后续“单一公开分享链接”方案：

- 公开链接保持为 `/share/:token`
- 普通浏览器访问 `/share/:token` 时，转发到 `webapp`
- 社交爬虫访问 `/share/:token` 时，转发到 `backend /meta/share/:token`
- `og:image` 统一走 `/share/:token/og`，由入口层转发到 `backend`

这样可以避免再把真实用户页面和 OG 预览页面拆成两条公开链接。
