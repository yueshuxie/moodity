# 依赖与包体审计（按当前实现）

## 1) 当前直接引用到的第三方依赖
- `@radix-ui/*`（多套件，均有文件内 import）
- `clsx`
- `cmdk`
- `embla-carousel-react`
- `html2canvas`
- `input-otp`
- `jotai`
- `lucide-react`
- `motion/react`
- `next-themes`
- `qrcode`
- `react`
- `react-day-picker`
- `react-dom/client`
- `react-hook-form`
- `react-resizable-panels`
- `react-router`
- `recharts`
- `sonner`
- `tailwind-merge`
- `vaul`
- `viem`
- `viem/accounts`

与 `package.json` 中声明相比，当前源码未检出直接引用且仍可能存在的项：
- `date-fns`

已清理完成（本轮）：
- `@emotion/react`
- `@emotion/styled`
- `@mui/icons-material`
- `@mui/material`
- `@popperjs/core`
- `canvas-confetti`
- `react-popper`

`date-fns` 目前仅通过间接链路出现在 lockfile 中，不再作为直接依赖。

## 2) 包体优化建议
1. **先做验证（建议一周内）**
   - 在 CI 或本地构建统计中确认当前剩余疑似隐式依赖的运行时影响后，按模块逐一移除。
2. **钱包能力继续分离**
   - 已完成 `WalletProvider` 从全局提升为 `CopyrightFlow` 路由懒加载包装层；后续可继续把 `@walletconnect/*` 及相关 `viem` 依赖只在签约页按需加载。
3. **Chunk 策略**
   - 已开启 `route-based lazy`，并在 `vite.config.ts` 按包粒度分包，当前构建已消除 500KB 以上警告的 `vendor` 大 chunk。
