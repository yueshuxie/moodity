# 情绪音乐官网 - 独立项目

这是**情绪音乐APP**的官方网站，完全独立于主应用，可单独部署。

---

## 🚀 快速开始

### 1. 安装依赖

```bash
cd website
npm install
```

### 2. 本地开发

```bash
npm run dev
```

访问：http://localhost:5173

### 3. 构建生产版本

```bash
npm run build
```

构建产物在 `dist/` 目录。

---

## 📦 部署方式

### 方案1：Vercel（推荐，最简单）

1. 安装 Vercel CLI：
   ```bash
   npm i -g vercel
   ```

2. 部署：
   ```bash
   vercel
   ```

3. 首次部署会询问配置，选择：
   - Framework: Vite
   - Build Command: npm run build
   - Output Directory: dist
   - Root Directory: website

### 方案2：Netlify

1. 拖拽 `dist/` 文件夹到 https://app.netlify.com/drop

2. 或使用 Netlify CLI：
   ```bash
   npm i -g netlify-cli
   netlify deploy --prod --dir=dist
   ```

### 方案3：GitHub Pages

1. 修改 `vite.config.ts`，添加：
   ```typescript
   export default defineConfig({
     base: '/your-repo-name/',
     // ...
   })
   ```

2. 构建并推送到 gh-pages 分支：
   ```bash
   npm run build
   git subtree push --prefix website/dist origin gh-pages
   ```

### 方案4：自托管服务器

1. 构建项目：
   ```bash
   npm run build
   ```

2. 将 `dist/` 目录上传到服务器

3. Nginx 配置示例：
   ```nginx
   server {
       listen 80;
       server_name moodity.xyz;
       root /path/to/dist;
       index index.html;
       
       location / {
           try_files $uri $uri/ /index.html;
       }
   }
   ```

---

## 🎨 技术栈

- **框架**: React 18 + TypeScript
- **构建工具**: Vite
- **样式**: Tailwind CSS v4
- **动画**: Motion (Framer Motion)
- **图标**: Lucide React

---

## 🔧 自定义配置

### 修改产品名称

编辑 `src/App.tsx`：
```typescript
const productName = "情绪音乐"; // 修改这里
```

### 修改下载链接

编辑 `src/App.tsx`：
```typescript
const appDownloadUrl = "YOUR_APP_STORE_URL"; // iOS
const androidDownloadUrl = "YOUR_PLAY_STORE_URL"; // Android
```

### 修改联系方式

编辑 `src/App.tsx` 的 Footer 部分。

---

## 📁 项目结构

```
website/
├── src/
│   ├── App.tsx              # 主页面组件
│   ├── main.tsx             # 应用入口
│   ├── components/          # 可复用组件
│   └── styles/              # 样式文件
├── public/                  # 静态资源
├── index.html               # HTML模板
├── package.json             # 依赖配置
├── vite.config.ts           # Vite配置
└── tsconfig.json            # TypeScript配置
```

---

## 🔗 与主应用的关系

- **完全独立**：此项目不依赖主应用代码
- **可单独部署**：可部署到不同域名或子域名
- **共享设计语言**：复用了主应用的颜色和动画风格

---

## 📊 SEO优化

已内置SEO优化：
- ✅ Meta标签完整
- ✅ Open Graph支持（社交分享卡片）
- ✅ 语义化HTML
- ✅ 移动端适配

如需进一步优化，可添加：
- Google Analytics
- sitemap.xml
- robots.txt

---

## 🆘 故障排除

### 构建失败

```bash
rm -rf node_modules package-lock.json
npm install
npm run build
```

### 端口冲突

修改 `vite.config.ts`：
```typescript
export default defineConfig({
  server: {
    port: 3000, // 改为其他端口
  },
})
```

---

## 📞 支持

如有问题，请联系技术团队。

---

**版本**: 1.0.0  
**最后更新**: 2026年3月31日
