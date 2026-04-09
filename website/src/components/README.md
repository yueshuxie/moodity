# 组件目录

这个目录用于存放可复用的React组件。

当前官网使用**单文件架构**（所有内容在 `App.tsx`），适合小型官网。

如果官网内容扩展，建议将组件拆分到这里：

## 推荐拆分方案

```
src/components/
├── Hero.tsx              # Hero Section
├── Demo.tsx              # 演示部分
├── Features.tsx          # 产品特性
├── HowItWorks.tsx        # 使用指南
├── Community.tsx         # 社区展示
├── Download.tsx          # 下载部分
├── Footer.tsx            # 页脚
└── ParticleBackground.tsx # 粒子背景
```

## 示例：拆分 Hero 组件

### 1. 创建组件文件

**src/components/Hero.tsx**:
```tsx
import { motion } from 'motion/react';
import { Music, Download, Play } from 'lucide-react';

export function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center">
      {/* Hero content */}
    </section>
  );
}
```

### 2. 在 App.tsx 中使用

```tsx
import { Hero } from './components/Hero';

function App() {
  return (
    <div>
      <Hero />
      {/* 其他sections */}
    </div>
  );
}
```

## 何时拆分？

- ✅ **建议拆分**：官网内容超过1000行
- ✅ **建议拆分**：需要复用某个section
- ✅ **建议拆分**：多人协作开发
- ❌ **暂不拆分**：内容简单，单人维护

## 当前状态

官网采用单文件架构，所有内容在 `src/App.tsx`。

如需拆分，请参考上述方案。
