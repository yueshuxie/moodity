# 钱包集成方案

**文档版本**: V2.0
**更新日期**: 2026年4月4日
**状态**: ✅ 方案已更新

> 本文档描述的是当前确定的钱包对接目标方案。重点变化是：**移除账号绑定唯一钱包**，改为**每次版权声明按作品选择签名钱包**。

---

## 一、核心原则

### 1.1 不再绑定账号唯一钱包

MVP 不再采用“一个账号永久绑定一只钱包”的机制。

不再保留以下旧接口：

- `POST /api/wallet-bindings/prepare`
- `POST /api/wallet-bindings`

原因：

- 用户不应该被第一次绑定的钱包锁死
- 同一账号应允许不同作品使用不同钱包签名
- 即使某只钱包不可用，也不应导致账号在版权流程中“报废”

### 1.2 钱包按作品使用，不按账号锁定

版权流程里，钱包的作用是：

- **本次**版权声明由哪只钱包完成签名
- **本次**版权发布由哪只钱包完成签名

系统只记录：

- 这首作品的 `claimantAddress`
- 这首作品的 `publishAddress`

而不是要求：

- 这个账号必须永久使用同一钱包

### 1.3 保留“上次签名方式”记忆，但不强绑定

为了帮助用户回忆和保持连续性，系统可以记录账号最近一次使用的签名方式：

- `lastSigningWalletAddress`
- `lastSigningMethod`
- `lastSigningProviderName`
- `lastSignedAt`

这只是**弱记忆提示**，用于改善体验，不作为强约束。

---

## 二、MVP 用户体验

### 2.1 第一次版权声明

第一次为某首歌发起版权声明时，流程如下：

1. `版权保护声明`
2. `版权所有者信息`
3. `选择签名方式`
4. `处理中`
5. `成功`

说明：

- `版权所有者信息` 仅在用户本地保存
- 不上传服务器，不公开到网络
- 用于生成本次版权声明所需的 `PUID / identityHash`

### 2.2 后续版权声明

如果本地已经保存过版权所有者信息，并且已经成功完成过至少一次版权声明，则后续作品不再重复弹出前两个步骤。

后续流程简化为：

1. `选择签名方式`
2. `处理中`
3. `成功`

也就是说：

- **记住的是版权所有者信息**
- **不记住唯一绑定钱包**

### 2.3 创作者信息与版权信息分离

`创作者信息` 页面保持轻量：

- 头像
- 昵称
- 简介
- 邮箱展示

`版权所有者信息` 不放在创作者信息里统一填写，避免普通用户在编辑资料时被复杂版权表单打扰。

版权所有者信息只在：

- 首次版权声明
- 或版权管理页的“所有者信息”入口

中单独填写和修改。

---

## 三、签名方式选择

### 3.1 三种签名方式

进入“选择签名方式”页后，系统提供三类方式：

1. **可用钱包 APP / 插件钱包**
   - MetaMask
   - imToken
   - OKX Wallet
   - Rabby
   - 其他注入 `window.ethereum` 的钱包

2. **使用内置钱包**
   - 由系统为当前设备初始化一只本地钱包
   - 仅作为本地签名能力使用
   - 不代表“账号绑定钱包”

3. **扫码签名（WalletConnect）**
   - 用其他设备的钱包扫码完成签名
   - 适合作为插件钱包不可用时的备用方案

### 3.2 检测逻辑

#### 检测到钱包 APP / 插件钱包

如果当前环境能检测到可用钱包：

- 显示可用钱包入口
- 同时显示：
  - `使用内置钱包`
  - `扫码签名`

#### 检测不到钱包 APP / 插件钱包

如果当前环境检测不到钱包：

- 默认进入**内置钱包初始化**流程
- 页面显示：
  - 初始化内置钱包
  - 准备签名
  - 倒计时 5 秒

同时保留一个**不太抢眼**的 `扫码签名` 入口。

如果用户在倒计时结束前点击 `扫码签名`：

- 立即停止倒计时
- 改走 WalletConnect 流程

如果 5 秒结束仍未点击：

- 直接使用内置钱包继续签名
- 此时扫码按钮应消失，避免流程分叉

### 3.3 为什么要加 5 秒缓冲

原因不是技术必需，而是体验缓冲：

- 有些用户可能手里还有另一台手机
- 当前设备可能没有钱包 APP，但用户愿意扫码签名
- 直接秒进内置钱包会让用户来不及切换思路

因此，MVP 允许一个短暂缓冲期，让用户自行决定是否改用扫码签名。

---

## 四、前端职责

### 4.1 前端负责的内容

前端负责：

- 检测当前环境是否有可用钱包
- 展示签名方式选择
- 本地保存版权所有者信息
- 本地生成 `identityHash / PUID`
- 发起 EIP-712 签名
- 将本次签名使用的钱包地址提交给后端

### 4.2 前端不再负责的旧逻辑

前端不再需要：

- 账号绑定钱包
- 检查“当前账号是否已绑定某只钱包”
- 要求用户必须使用第一次绑定的钱包
- 处理“该钱包地址已被绑定”这种账号绑定冲突

### 4.3 所有者信息本地保存

MVP 阶段，版权所有者信息只保存在用户本地。

字段顺序固定为：

1. 真实姓名
2. 身份证号码
3. 联系地址

这三项均为必填。

后续版权声明默认复用本地已保存的数据，不要求重复输入。

---

## 五、后端接口改造

### 5.1 删除的钱包绑定接口

以下接口直接移除：

- `POST /api/wallet-bindings/prepare`
- `POST /api/wallet-bindings`
- `GET /api/me/wallet-binding`

### 5.2 版权声明接口

#### 版权声明准备

`POST /api/musics/:id/copyright-claims/prepare`

请求体改为显式接收本次签名钱包地址：

```json
{
  "walletAddress": "0x...",
  "puid": "0x...",
  "schemaVersion": "app_cn_copyright_owner_v1"
}
```

说明：

- `walletAddress`：本次声明实际使用的钱包地址
- `puid`：由前端根据本地版权所有者信息生成
- `schemaVersion`：前端当前使用的本地规范版本

#### 版权声明提交

`POST /api/musics/:id/copyright-claims`

```json
{
  "challengeId": "...",
  "walletAddress": "0x...",
  "signature": "0x..."
}
```

### 5.3 版权发布接口

#### 版权发布准备

`POST /api/musics/:id/copyright-publishes/prepare`

```json
{
  "walletAddress": "0x..."
}
```

#### 版权发布提交

`POST /api/musics/:id/copyright-publishes`

```json
{
  "challengeId": "...",
  "walletAddress": "0x...",
  "signature": "0x..."
}
```

### 5.4 后端验证原则

后端只需要校验：

- challenge 中记录的 `walletAddress`
- 当前提交的 `walletAddress`
- 恢复出的签名地址

三者是否一致。

后端不再需要校验：

- 这个钱包是否预先绑定到了当前账号

### 5.5 为什么 `prepare` 仍然需要 `walletAddress`

`prepare` 阶段显式接收 `walletAddress`，不是为了模拟旧的“账号绑定钱包”，而是因为：

1. **`prepare` 时还没有签名可供解析**
   - 签名地址只能在 `submit` 阶段通过恢复签名获得
   - 但 `prepare` 本身要先生成给钱包签的 EIP-712 数据
   - 所以这一步必须提前知道“本次要由哪只钱包来签”

2. **challenge 需要和本次签名人绑定**
   - 后端在 `prepare` 阶段会生成：
     - `challengeId`
     - `nonce`
     - `validAfter`
     - `validBefore`
   - 这些内容需要和“本次预期签名的钱包地址”一起绑定保存
   - 到 `submit` 时再校验：
     - `prepare.walletAddress`
     - `submit.walletAddress`
     - `signature` 恢复出的地址
     三者是否一致

3. **很多签名流程本来就是“先拿地址，再签数据”**
   - 插件钱包 / 钱包 APP：通常先 `eth_requestAccounts`
   - WalletConnect：先建立 session，再拿到 session 里的 account
   - 内置钱包：初始化后天然先拿到本地 address
   - 所以“先拿地址，再 prepare，再签名”本身就是现代钱包签名的标准时序

4. **`prepare` 需要为本次作品记录签名主体**
   - 既然现在改成“按作品记录签名地址”
   - 那么 `prepare` 阶段就应该明确：
     - 这次 `claimantAddress` 是谁
     - 这次 `publishAddress` 是谁

因此结论是：

- `prepare`：显式接收 `walletAddress`
- `submit`：通过签名恢复地址并校验

这两步不是重复，而是各自承担不同职责：

- `prepare` 负责声明“本次打算由谁签”
- `submit` 负责验证“最终是不是这个地址签的”

---

## 六、数据模型调整

### 6.1 按作品记录签名地址

#### `copyright_claim_jobs`

新增：

- `claimantAddress`
- `publishAddress`

保留：

- `ruid`
- `auid`
- `puid`
- `puidSchemaVersion`
- `claimTxHash`
- `certificateId`
- relay 相关字段

#### `musics`

新增：

- `claimantAddress`
- `publishAddress`

保留：

- `isCertified`
- `certificateId`
- `publishedAt`

### 6.2 账号层只保留“最近一次签名方式”

账号层不再存永久绑定钱包，只保留最近一次签名提示信息：

- `lastSigningWalletAddress`
- `lastSigningMethod`
- `lastSigningProviderName`
- `lastSignedAt`

建议枚举：

- `lastSigningMethod = plugin`
- `lastSigningMethod = embedded`
- `lastSigningMethod = walletconnect`

`lastSigningProviderName` 示例：

- `MetaMask`
- `imToken`
- `OKX Wallet`
- `Embedded Wallet`
- `WalletConnect`

### 6.3 可废弃数据

以下可以进入废弃计划：

- `user_wallet_bindings` 表
- `users.walletAddress`
- 所有 wallet binding challenge 缓存 key

---

## 七、内置钱包说明

### 7.1 内置钱包的定位

内置钱包是：

- 当前设备上的一个默认签名能力
- 用户没有钱包 APP 时的兜底方案

内置钱包不是：

- 账号绑定钱包
- 账号永久唯一钱包

### 7.2 MVP 阶段的目标

MVP 只要求：

- 内置钱包可正常初始化
- 可在本地完成签名
- 不强制用户理解助记词、私钥导出等复杂概念

是否做：

- 云端保险箱恢复
- 私钥导出
- 多设备同步

可以后续版本再扩展。

### 7.3 三种签名方式的标准时序

#### 钱包 APP / 插件钱包

1. 用户选择 MetaMask / imToken / OKX Wallet 等
2. 前端调用 `eth_requestAccounts`
3. 拿到 `walletAddress`
4. 前端调用 `prepare`，把 `walletAddress` 发给后端
5. 后端返回 EIP-712 `domain / types / value`
6. 前端调用 `eth_signTypedData_v4`
7. 前端提交 `challengeId + walletAddress + signature`

#### WalletConnect 扫码签名

1. 用户扫码建立 WalletConnect session
2. session 批准后，前端拿到 session account
3. 前端调用 `prepare`，把该 `walletAddress` 发给后端
4. 后端返回 EIP-712 `domain / types / value`
5. 前端通过 WalletConnect 发起 `eth_signTypedData_v4`
6. 钱包返回 signature
7. 前端提交 `challengeId + walletAddress + signature`

#### 内置钱包

1. 初始化本地钱包
2. 获得本地 `walletAddress`
3. 前端调用 `prepare`
4. 前端在本地完成 EIP-712 签名
5. 前端提交 `challengeId + walletAddress + signature`

### 7.4 工程上需要注意的点

主要困难不在协议本身，而在实现细节：

- **地址切换**
  - 用户 connect 后又在钱包中切换账户
  - 解决：`submit` 时严格校验 recovered address 是否等于 `prepare.walletAddress`

- **WalletConnect 会话超时或中断**
  - 需要处理超时、取消、重连

- **移动端往返钱包 APP**
  - 页面需要清晰的等待态和返回态

- **少数钱包兼容性**
  - 主流钱包一般支持 `eth_signTypedData_v4`
  - 个别钱包可能需要后续增加 fallback 签名策略

---

## 八、推荐前端交互文案

### 8.1 选择签名方式页

推荐顶部提示：

- `请选择本次签名方式`
- `本次版权声明可使用钱包 APP、内置钱包或扫码签名`

如果有上次签名记录，可补一行弱提示：

- `上次使用 MetaMask（0x12ab...89ef）签名`
- `继续使用上次方式`

### 8.2 没有钱包 APP 时

推荐提示：

- `正在初始化内置钱包...`
- `如需使用其他设备签名，可选择扫码签名`

### 8.3 版权说明页

应继续保持轻量：

- 不提“绑定钱包”
- 不提“永久绑定地址”
- 不提复杂的钱包管理概念

只强调：

- 这是一次版权声明
- 需要一次签名确认

---

## 九、实施顺序建议

### 第一步

- 去掉前端“账号绑定钱包”交互
- 去掉后端 wallet binding 前置依赖
- 让 claim / publish 直接按次接收 `walletAddress`

### 第二步

- 作品与版权任务表增加：
  - `claimantAddress`
  - `publishAddress`
- 账号层增加：
  - 上次签名方式字段

### 第三步

- 前端接入三种签名方式选择页
- 优先完成：
  - 插件钱包
  - 内置钱包
- 再补：
  - WalletConnect 扫码签名

---

## 十、相关文档

- [创作配置数据管理策略](../ARCHITECTURE_DECISIONS.md)
- [登录注册系统文档](../AUTH_SYSTEM.md)
- [灵感值系统设计文档](../CREDITS_SYSTEM.md)

---

## 十一、更新日志

| 日期 | 版本 | 更新内容 |
|------|------|---------|
| 2026-04-01 | V1.0 | 初始版本，确定钱包集成方案 |
| 2026-04-01 | V1.1 | 明确 MVP 不展示钱包提示；补充手机 DApp 浏览器检测说明 |
| 2026-04-04 | V2.0 | 移除账号绑定唯一钱包；改为按作品选择签名钱包；增加内置钱包/钱包APP/扫码签名三种方式；补充按作品记录签名地址与上次签名方式记忆 |
