# 情绪音乐官网 - 部署指南

## 📦 快速部署（3分钟）

### 方案1: Vercel（推荐，最简单）

**步骤1**: 安装 Vercel CLI
```bash
npm i -g vercel
```

**步骤2**: 进入项目目录
```bash
cd website
```

**步骤3**: 登录并部署
```bash
vercel
```

按照提示选择：
- **Set up and deploy**: Yes
- **Which scope**: 选择你的账号
- **Link to existing project**: No
- **Project name**: moodmusic-landing（或自定义）
- **In which directory**: ./ （当前目录）
- **Override settings**: No

**完成！** 🎉

你会得到一个类似的URL：
```
https://moodmusic-landing-xxx.vercel.app
```

**绑定自定义域名**（可选）：
```bash
vercel domains add moodity.xyz
```

---

### 方案2: Netlify（拖拽部署）

**步骤1**: 构建项目
```bash
cd website
npm install
npm run build
```

**步骤2**: 访问 Netlify
打开 https://app.netlify.com/drop

**步骤3**: 拖拽部署
将 `dist/` 文件夹直接拖拽到网页上

**完成！** 你会得到一个URL：
```
https://random-name-123.netlify.app
```

**绑定域名**：
在 Netlify Dashboard → Domain Settings 中添加自定义域名

---

### 方案3: GitHub Pages（免费）

**步骤1**: 修改 `vite.config.ts`
```typescript
export default defineConfig({
  base: '/your-repo-name/', // 替换为你的仓库名
  // ...
})
```

**步骤2**: 添加部署脚本
在 `package.json` 中添加：
```json
{
  "scripts": {
    "deploy": "npm run build && gh-pages -d dist"
  },
  "devDependencies": {
    "gh-pages": "^6.0.0"
  }
}
```

**步骤3**: 安装并部署
```bash
npm install
npm run deploy
```

**步骤4**: 启用 GitHub Pages
- 进入仓库 Settings → Pages
- Source 选择 `gh-pages` 分支
- 保存

访问：`https://yourusername.github.io/your-repo-name/`

---

### 方案4: Cloudflare Pages

**步骤1**: 登录 Cloudflare Pages
访问 https://pages.cloudflare.com/

**步骤2**: 连接 Git 仓库
- 点击 "Create a project"
- 选择你的 GitHub/GitLab 仓库

**步骤3**: 配置构建
- **Framework preset**: Vite
- **Build command**: `cd website && npm run build`
- **Build output directory**: `website/dist`

**步骤4**: 部署
点击 "Save and Deploy"

---

## 🛠️ 高级配置

### 环境变量

如果需要配置环境变量（如API密钥），创建 `.env` 文件：

```bash
# website/.env
VITE_APP_DOWNLOAD_URL=https://apps.apple.com/...
VITE_ANDROID_DOWNLOAD_URL=https://play.google.com/...
VITE_API_ENDPOINT=https://api.moodity.xyz
```

在代码中使用：
```typescript
const downloadUrl = import.meta.env.VITE_APP_DOWNLOAD_URL;
```

**Vercel 环境变量**：
```bash
vercel env add VITE_APP_DOWNLOAD_URL
```

**Netlify 环境变量**：
在 Netlify Dashboard → Site Settings → Environment Variables

---

### 自定义域名（完整流程）

**1. 购买域名**
- Namecheap: https://www.namecheap.com/
- Cloudflare Registrar: https://www.cloudflare.com/products/registrar/
- 阿里云: https://wanwang.aliyun.com/

**2. 配置DNS（以Vercel为例）**

在域名注册商的DNS设置中添加：
```
Type: CNAME
Name: www
Value: cname.vercel-dns.com
```

或使用A记录：
```
Type: A
Name: @
Value: 76.76.21.21
```

**3. 在Vercel添加域名**
```bash
vercel domains add moodity.xyz
vercel domains add www.moodity.xyz
```

**4. 等待DNS生效**（通常5分钟-24小时）

**验证**：
```bash
dig moodity.xyz
```

---

### HTTPS证书

**所有推荐的部署平台都自动配置免费HTTPS证书（Let's Encrypt）**

- Vercel: 自动配置 ✅
- Netlify: 自动配置 ✅
- Cloudflare Pages: 自动配置 ✅
- GitHub Pages: 在仓库设置中勾选 "Enforce HTTPS"

---

## 🚀 性能优化

### 1. 启用Gzip/Brotli压缩

**Vercel/Netlify**: 默认启用 ✅

**Nginx**（自托管）:
```nginx
gzip on;
gzip_types text/css application/javascript application/json image/svg+xml;
gzip_min_length 1000;
```

### 2. 配置缓存策略

创建 `website/public/_headers`（Netlify）:
```
/*
  Cache-Control: public, max-age=31536000, immutable

/
  Cache-Control: public, max-age=0, must-revalidate

/index.html
  Cache-Control: public, max-age=0, must-revalidate
```

Vercel 自动优化 ✅

### 3. 图片优化

建议使用 WebP 格式，或使用图片CDN：
- Cloudinary: https://cloudinary.com/
- Imgix: https://imgix.com/

### 4. 分析包大小

```bash
npm run build

# 分析
npx vite-bundle-visualizer
```

---

## 📊 SEO优化

### 1. 提交网站到搜索引擎

**Google Search Console**:
1. 访问 https://search.google.com/search-console/
2. 添加网站
3. 验证所有权
4. 提交 sitemap

**百度站长平台**:
1. 访问 https://ziyuan.baidu.com/
2. 添加网站
3. 验证
4. 提交链接

### 2. 生成 sitemap.xml

创建 `website/public/sitemap.xml`:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://moodity.xyz/</loc>
    <lastmod>2026-03-31</lastmod>
    <priority>1.0</priority>
  </url>
</urlset>
```

### 3. 配置 robots.txt

创建 `website/public/robots.txt`:
```
User-agent: *
Allow: /

Sitemap: https://moodity.xyz/sitemap.xml
```

### 4. 添加 Google Analytics

在 `website/index.html` 的 `<head>` 中添加：
```html
<!-- Google Analytics -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

---

## 🔧 故障排除

### 问题1: 构建失败

**错误**: `Module not found`

**解决**:
```bash
rm -rf node_modules package-lock.json
npm install
npm run build
```

### 问题2: 白屏

**原因**: 路径配置错误

**检查**:
1. `vite.config.ts` 中的 `base` 是否正确
2. 部署平台的输出目录是否为 `dist`

### 问题3: 404错误

**原因**: 单页应用路由未配置

**Netlify 解决**:
创建 `website/public/_redirects`:
```
/*  /index.html  200
```

**Vercel 解决**:
创建 `website/vercel.json`:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/" }
  ]
}
```

### 问题4: 样式丢失

**原因**: Tailwind CSS未正确配置

**检查**:
1. `src/styles/index.css` 中是否导入了 `@import "tailwindcss";`
2. `vite.config.ts` 中是否添加了 `tailwindcss()` 插件

---

## 📞 获取帮助

- **Vercel文档**: https://vercel.com/docs
- **Netlify文档**: https://docs.netlify.com/
- **Vite文档**: https://vitejs.dev/

---

## ✅ 部署清单

部署前确认：

- [ ] 所有下载链接已更新（iOS/Android）
- [ ] 社交媒体链接已更新
- [ ] Meta标签和SEO信息已填写
- [ ] favicon已添加
- [ ] 测试所有功能正常
- [ ] 移动端适配检查
- [ ] 性能测试（Lighthouse > 90分）
- [ ] 准备好自定义域名
- [ ] 配置好环境变量（如有）

---

**祝部署顺利！** 🚀

如有问题，请查看各平台的官方文档或联系技术团队。
