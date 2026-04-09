# 🎨 官网自定义指南

快速指南，教你如何自定义官网的各个部分。

---

## 📝 基础信息修改

### 1. 产品名称

**文件**: `/website/src/App.tsx`

**查找**: 搜索 `"情绪音乐"`

**替换**: 替换为你的产品名称

**涉及位置**:
- Logo旁边的文字
- Hero标题
- Footer品牌信息

### 2. 网站标题和描述（SEO）

**文件**: `/website/index.html`

```html
<!-- 修改这些 -->
<title>你的产品名 - Slogan</title>
<meta name="description" content="产品描述，50-160字符" />
<meta name="keywords" content="关键词1, 关键词2, 关键词3" />
```

### 3. 主标题和Slogan

**文件**: `/website/src/App.tsx`

**位置**: Hero Section

```tsx
<h1 className="...">
  你的主标题
  <br />
  第二行
</h1>

<p className="...">
  你的副标题/Slogan
  <br />
  <span className="text-indigo-400">核心卖点</span>
</p>
```

---

## 🎨 颜色主题修改

### 方法1: CSS变量（全局）

**文件**: `/website/src/styles/index.css`

```css
:root {
  --color-primary: #6366f1;   /* 主色 - Indigo */
  --color-secondary: #8b5cf6; /* 次要色 - Purple */
  --color-accent: #ec4899;    /* 强调色 - Pink */
}
```

**效果**: 会影响所有使用这些变量的地方

### 方法2: Tailwind类名（局部）

**文件**: `/website/src/App.tsx`

**查找并替换**:
```tsx
// 从
from-indigo-600 to-purple-600

// 改为
from-blue-600 to-cyan-600
```

**Tailwind颜色参考**:
- `slate`, `gray`, `zinc`, `neutral`, `stone`
- `red`, `orange`, `amber`, `yellow`, `lime`, `green`
- `emerald`, `teal`, `cyan`, `sky`, `blue`, `indigo`
- `violet`, `purple`, `fuchsia`, `pink`, `rose`

**示例**:
```tsx
// 蓝绿主题
from-blue-600 to-teal-600

// 日落主题
from-orange-500 to-pink-500

// 森林主题
from-green-600 to-emerald-600
```

---

## 🔗 链接修改

### 1. 下载按钮

**文件**: `/website/src/App.tsx`

**位置**: 搜索 `"iOS 下载"` 和 `"Android 下载"`

```tsx
// 方式1: 添加点击事件
<motion.button
  onClick={() => window.open('https://apps.apple.com/...', '_blank')}
  // ...
>
  iOS 下载
</motion.button>

// 方式2: 使用链接
<motion.a
  href="https://apps.apple.com/..."
  target="_blank"
  rel="noopener noreferrer"
  // ...
>
  iOS 下载
</motion.a>
```

### 2. 社交媒体链接

**文件**: `/website/src/App.tsx`

**位置**: Footer部分

```tsx
<a href="https://twitter.com/yourproduct" className="...">
  <Twitter className="w-5 h-5" />
</a>
<a href="https://github.com/yourorg" className="...">
  <Github className="w-5 h-5" />
</a>
<a href="mailto:hello@yourproduct.com" className="...">
  <Mail className="w-5 h-5" />
</a>
```

### 3. 其他链接

**Footer导航**:
```tsx
<ul className="...">
  <li><a href="/features">功能介绍</a></li>
  <li><a href="/guide">使用指南</a></li>
  <li><a href="/privacy">隐私政策</a></li>
</ul>
```

---

## 📊 数据修改

### 1. Hero数据亮点

**文件**: `/website/src/App.tsx`

**位置**: Hero Section底部

```tsx
const stats = [
  { number: '15-60s', label: '快速生成' },
  { number: '3-5s', label: '版权确认' },
  { number: '10+', label: '情绪场景' },
];
```

**自定义示例**:
```tsx
const stats = [
  { number: '100K+', label: '活跃用户' },
  { number: '500K+', label: '作品数量' },
  { number: '4.9⭐', label: 'App评分' },
];
```

### 2. Demo案例

**文件**: `/website/src/App.tsx`

**位置**: 搜索 `demoExamples`

```tsx
const demoExamples = [
  {
    input: "你的示例输入1",
    emotion: "情绪标签1",
    color: "from-blue-900 to-purple-900",
  },
  {
    input: "你的示例输入2",
    emotion: "情绪标签2",
    color: "from-orange-400 to-yellow-400",
  },
  // 添加更多...
];
```

### 3. 产品特性

**文件**: `/website/src/App.tsx`

**位置**: Features Section

```tsx
const features = [
  {
    icon: <Sparkles className="w-8 h-8" />,
    title: '特性标题1',
    description: '特性描述1...',
    color: 'from-indigo-500 to-purple-500',
  },
  // 修改或添加更多特性...
];
```

### 4. 社区案例

**文件**: `/website/src/App.tsx`

**位置**: Community Showcase

```tsx
const communityExamples = [
  {
    title: '案例标题1',
    description: '案例描述1...',
    author: '用户名1',
    resonance: 2847, // 共鸣数
    color: 'from-indigo-900 to-purple-900',
  },
  // 修改或添加更多案例...
];
```

---

## 🖼️ 图片和图标

### 1. Favicon（网站图标）

**文件**: `/website/public/favicon.svg`

**替换方法**:
1. 准备你的图标（SVG、PNG、ICO）
2. 替换 `public/favicon.svg`
3. 或在 `index.html` 中修改引用：
   ```html
   <link rel="icon" type="image/png" href="/favicon.png" />
   ```

### 2. Logo

**方法1: 使用图片**

```tsx
// 在 App.tsx 中
<img src="/logo.png" alt="Logo" className="w-12 h-12" />
```

**方法2: 使用图标（当前方式）**

```tsx
<div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
  <Music className="w-6 h-6" />
</div>
```

### 3. Open Graph图片（社交分享）

**文件**: `/website/index.html`

```html
<meta property="og:image" content="https://moodity.xyz/og-image.jpg" />
```

**创建OG图片**:
- 尺寸：1200 x 630 px
- 格式：JPG 或 PNG
- 放置位置：`/website/public/og-image.jpg`

---

## 📝 文案修改

### 1. Section标题

**查找**: 搜索 `<h2 className="text-4xl`

**示例位置**:
- "一句话，变成音乐"
- "为什么选择情绪音乐？"
- "如何使用？"
- "真实的情绪，真实的共鸣"

### 2. 按钮文字

**查找**: 搜索 `<motion.button` 或 `<motion.a`

**常见按钮**:
- "立即体验"
- "观看演示"
- "iOS 下载"
- "Android 下载"
- "加入社区，发现更多"

### 3. Footer版权

**位置**: Footer最底部

```tsx
<p>© 2026 情绪音乐. All rights reserved.</p>

// 改为
<p>© {new Date().getFullYear()} 你的公司名. All rights reserved.</p>
```

---

## 🎬 动画效果修改

### 1. Logo脉动速度

```tsx
<motion.div
  animate={{ scale: [1, 1.1, 1] }}
  transition={{
    duration: 3, // 改为2或4，调整速度
    repeat: Infinity,
  }}
>
```

### 2. Demo自动切换间隔

```tsx
useEffect(() => {
  const interval = setInterval(() => {
    setActiveDemo((prev) => (prev + 1) % demoExamples.length);
  }, 4000); // 改为3000（3秒）或5000（5秒）
  return () => clearInterval(interval);
}, []);
```

### 3. 粒子数量

```tsx
function ParticleBackground() {
  return (
    <div className="...">
      {[...Array(30)].map((_, i) => ( // 改为20或50
        // ...
      ))}
    </div>
  );
}
```

### 4. 滚动动画延迟

```tsx
<motion.div
  initial={{ opacity: 0, y: 30 }}
  whileInView={{ opacity: 1, y: 0 }}
  transition={{ delay: 0.2 }} // 调整延迟时间
>
```

---

## 📐 布局调整

### 1. Section间距

**查找**: `className="py-24`

```tsx
// 从
className="py-24 px-6"

// 改为（减小间距）
className="py-16 px-6"

// 或（增大间距）
className="py-32 px-6"
```

### 2. 最大宽度

**查找**: `max-w-6xl`

```tsx
// 从
className="max-w-6xl mx-auto"

// 改为更宽
className="max-w-7xl mx-auto"

// 或更窄
className="max-w-4xl mx-auto"
```

### 3. 网格列数

**查找**: `grid-cols-`

```tsx
// 从
className="grid md:grid-cols-3 gap-8"

// 改为2列
className="grid md:grid-cols-2 gap-8"

// 或4列
className="grid md:grid-cols-4 gap-8"
```

---

## 🔧 高级自定义

### 1. 添加新的Section

**位置**: 在 `App.tsx` 中任意 `<section>` 之间

```tsx
{/* 在任意section后添加 */}
<section className="py-24 px-6 bg-gradient-to-b from-black to-indigo-950/30">
  <div className="max-w-6xl mx-auto">
    <h2 className="text-4xl font-bold text-center mb-12">
      新Section标题
    </h2>
    <p className="text-gray-400 text-center">
      内容...
    </p>
  </div>
</section>
```

### 2. 修改背景渐变

**查找**: `bg-gradient-to-`

```tsx
// 方向
bg-gradient-to-br  // 右下
bg-gradient-to-bl  // 左下
bg-gradient-to-r   // 右
bg-gradient-to-b   // 下

// 颜色
from-indigo-950 via-purple-950 to-pink-950

// 改为
from-blue-900 via-teal-900 to-cyan-900
```

### 3. 添加Google Analytics

**文件**: `/website/index.html`

**位置**: `<head>` 标签内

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

## 📱 移动端适配调整

### 1. 移动端字体大小

**查找**: `text-5xl md:text-7xl`

```tsx
// 格式：text-{mobile} md:text-{desktop}

// 从
className="text-5xl md:text-7xl"

// 改为（更小）
className="text-4xl md:text-6xl"

// 或（更大）
className="text-6xl md:text-8xl"
```

### 2. 移动端间距

```tsx
// 从
className="px-6"

// 改为
className="px-4 md:px-6 lg:px-8"
```

### 3. 移动端布局

```tsx
// 从
className="flex flex-col sm:flex-row gap-4"

// 改为（始终垂直）
className="flex flex-col gap-4"

// 或（更早切换到横向）
className="flex flex-row gap-4"
```

---

## ✅ 修改清单

修改完后，请确认：

- [ ] 所有产品名称已替换
- [ ] Meta标签已更新（SEO）
- [ ] 下载链接已配置
- [ ] 社交媒体链接已配置
- [ ] 数据亮点已更新
- [ ] Demo案例已修改
- [ ] 产品特性已调整
- [ ] 社区案例已更新
- [ ] Favicon已替换
- [ ] 颜色主题符合品牌
- [ ] 所有链接可点击
- [ ] 移动端测试通过
- [ ] 文案语法无误

---

## 🧪 测试修改

### 1. 本地测试

```bash
npm run dev
```

在浏览器中检查所有修改。

### 2. 响应式测试

- Chrome DevTools → 设备模式
- 测试：iPhone SE, iPhone 12 Pro, iPad, Desktop

### 3. 构建测试

```bash
npm run build
npm run preview
```

确保生产构建正常。

---

## 💡 小贴士

1. **修改前备份**: 复制一份原文件
2. **逐步修改**: 一次改一处，及时测试
3. **保持一致**: 颜色、字体、间距保持统一
4. **移动优先**: 先确保移动端好看
5. **性能优先**: 不要添加过多动画和大图片

---

**祝自定义顺利！** 🎨

如有问题，查看 [README.md](./README.md) 或 [QUICK_START.md](./QUICK_START.md)
