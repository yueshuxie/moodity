# 🚀 快速启动指南

## 1️⃣ 安装依赖（首次运行）

```bash
cd website
npm install
```

⏱️ 预计耗时：1-2分钟

---

## 2️⃣ 启动开发服务器

```bash
npm run dev
```

✅ 成功后会看到：
```
VITE v6.0.11  ready in 500 ms

➜  Local:   http://localhost:3070/
➜  Network: use --host to expose
➜  press h + enter to show help
```

🌐 打开浏览器访问：http://localhost:3070

---

## 3️⃣ 修改内容（可选）

### 修改产品名称
编辑 `src/App.tsx`，搜索 "情绪音乐"，全局替换为你的产品名称。

### 修改下载链接
在 `src/App.tsx` 中搜索 `#download`，找到下载按钮部分：
```typescript
<motion.button
  className="..."
  onClick={() => window.open('YOUR_APP_STORE_URL', '_blank')}
>
  iOS 下载
</motion.button>
```

### 修改联系方式
在 Footer 部分修改社交媒体链接。

---

## 4️⃣ 构建生产版本

```bash
npm run build
```

✅ 构建产物在 `dist/` 目录

预览构建结果：
```bash
npm run preview
```

---

## 5️⃣ 部署到线上

### 最简单的方式（Vercel）

```bash
# 安装 Vercel CLI（只需一次）
npm i -g vercel

# 部署
vercel
```

按照提示操作，1分钟内完成部署！

### 其他部署方式
详见 [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)

---

## 📁 项目结构

```
website/
├── src/
│   ├── App.tsx              # 主页面（所有内容）
│   ├── main.tsx             # 应用入口
│   └── styles/
│       └── index.css        # 全局样式
├── public/
│   └── favicon.svg          # 网站图标
├── index.html               # HTML 模板
├── package.json             # 依赖配置
├── vite.config.ts           # Vite 配置
└── README.md                # 项目说明
```

---

## 🎨 技术栈

- **React 18** - UI框架
- **TypeScript** - 类型安全
- **Tailwind CSS v4** - 样式
- **Motion** (Framer Motion) - 动画
- **Lucide React** - 图标
- **Vite** - 构建工具

---

## 🛠️ 常用命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 构建生产版本 |
| `npm run preview` | 预览构建结果 |

---

## ❓ 常见问题

### Q: 端口被占用怎么办？

修改 `vite.config.ts`:
```typescript
export default defineConfig({
  server: {
    port: 3070, // 改为其他端口
  },
})
```

### Q: 如何修改颜色主题？

编辑 `src/styles/index.css`:
```css
:root {
  --color-primary: #6366f1;   /* 主色调 */
  --color-secondary: #8b5cf6; /* 次要色 */
  --color-accent: #ec4899;    /* 强调色 */
}
```

### Q: 如何添加新的section？

在 `src/App.tsx` 中复制任意 `<section>` 块，修改内容即可。

---

## 📞 获取帮助

- 查看 [README.md](./README.md) - 完整文档
- 查看 [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) - 部署指南

---

**祝开发愉快！** 🎉
