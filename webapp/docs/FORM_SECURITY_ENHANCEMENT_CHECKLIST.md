# 表单安全校验增强清单

更新时间：2026-04-09
版本：v1.0

此清单用于统一前端表单输入校验边界，防止异常输入、接口误调、以及 UX 异常。按优先级分为三类：`必须先修`、`上线前补齐`、`后续优化`。

---

## 一、必须先修（当前必须马上补齐）

### 1. 登录 / 注册表单
- 文件：
  - `webapp/src/app/pages/Login.tsx`
  - `webapp/src/app/contexts/AuthContext.tsx`
- 风险点：
  - 当前只做空值/必填检查，缺少格式与长度约束。
  - 注册/登录密码策略不一致时会导致反复尝试导致错误体验。
- 校验要求（前后端一致）：
  - 邮箱必须是合法邮箱（建议统一 `trim + toLowerCase`）。
  - 密码：
    - 长度 8~100。
    - 需包含字母和数字（后端要求的最小规则）。
    - 不能包含空格。
  - 注册验证码：严格 6 位数字。
  - 注册用户名（name）：长度 2~50，不能全空白。
- 安全增强：
  - `send verification` 前先校验邮箱格式，避免无效请求。
  - 登录/注册按钮与 `isLoading`、`submitLockRef` 联动，避免重复提交。
  - 输入变更时清空已展示的错误文案，减少误导。

### 2. 推荐码输入表单
- 文件：
  - `webapp/src/app/pages/ReferralInput.tsx`
  - `backend/src/modules/credits/credits.service.ts`
  - `backend/src/modules/credits/credits.controller.ts`
- 风险点：
  - 目前前端仅通过 `^[A-Z0-9]{8}$` 低强度校验，用户可重复误提交。
  - 已绑定推荐码后仍可尝试改输并提交，体验与状态同步不清楚。
- 校验要求：
  - 强制 `MU` 前缀是否仍适用需与后端统一；若后端不要求，请同步文案，前端不再硬编码旧规则。
  - 输入统一 `toUpperCase + trim`。
  - 使用中间态展示“已绑定码”且输入框禁用（或仅显示只读）。
  - 禁止连续点击“确认”导致重复提交；显示节流提示。
- 建议：
  - 成功绑定后直接进入“已绑定状态页”，不展示可编辑框。

### 3. 创作 prompt 输入（简易/高级）
- 文件：
  - `webapp/src/app/pages/CreateFormSimple.tsx`
  - `webapp/src/app/pages/CreateFormAdvanced.tsx`
- 风险点：
  - 仅前端 `maxLength=500`，未去除控制字符/隐形字符。
  - 空白输入+默认场景时可提交，后端可接受，但异常文本可能影响后续展示。
- 校验要求：
  - 统一清洗：去除不可见控制字符（ASCII 控制符）和两侧冗余空格。
  - 长度校验：1~500（简易/高级都统一策略，支持空输入时走场景默认）。
  - 提交前做长度与字符合法性检查并给出明确提示。
- 性能/体验：
  - 文案变更即时计数提示保持不变；生成按钮与校验结果联动。

### 4. 版权/实名信息表单
- 文件：
  - `webapp/src/app/pages/CopyrightFlow.tsx`
  - `webapp/src/app/pages/CopyrightManagement.tsx`
  - `webapp/src/app/services/copyrightOwner.ts`
- 风险点：
  - 仅做非空校验，未做格式边界，可能出现异常姓名/ID/地址写入。
- 校验要求：
  - 真实姓名：2~50，允许中英文及空格，清理重复空格。
  - 身份证号：15/18 位基础格式校验（前端基础校验 + 后端校验作为主约束）。
  - 联系地址：1~120，非全空白。
- 建议：
  - 提示文案明确“信息确认后写入不可随意改动”的风险，避免历史证明口径误改。

### 5. 创作者信息（昵称/简介/头像）
- 文件：
  - `webapp/src/app/pages/CreatorInfo.tsx`
  - `webapp/src/app/services/api.ts`（`userApi.updateProfile`）
- 风险点：
  - 当前只校验头像 MIME/压缩，文本未做长度保护，头像上传缺少“文件大小下限/类型白名单细化提示”。
- 校验要求：
  - 昵称 1~50、简介 <=500，去除非法控制字符。
  - 头像上传限制：
    - MIME 必须为 `image/*`；
    - 超限时给出具体压缩失败原因；
    - 压缩后仍失败时阻断提交并提示重选。

---

## 二、上线前补齐（建议本次发布前完成）

- 统一后端校验字典
  - 文件：
    - `backend/src/modules/auth/dto/auth.dto.ts`
    - `backend/src/modules/credits/dto/credits.dto.ts`
    - `backend/src/modules/music/dto/music.dto.ts`
    - `backend/src/modules/user/dto/user.dto.ts`
  - 将前端校验边界与 DTO 约束逐条对齐。
- 统一错误文案
  - 文件：
    - `webapp/src/app/pages/*.tsx`（涉及表单）
    - `backend/src/modules/*/xxx.service.ts`
  - 返回错误文案要可读、可定位（例如“推荐码格式不正确：应为8位大小写不敏感”）。
- 防重复提交和异常重试
  - 所有关键按钮（创作、提交认证、提交推荐码）加 `submitting/loading/disabled` 状态。
- 统一校验工具
  - 新建前端公共校验模块（如 `webapp/src/app/services/formValidation.ts`）。
  - 推荐字段规则定义集中化，避免多页重复逻辑。
- 安全日志
  - 记录频繁提交失败的关键字段（仅 hash/摘要，不输出明文敏感内容）。

---

## 三、后续优化

- 验证码/验证码风控
  - 邮箱验证码发送增加频率控制与弹窗倒计时保护。
- 内容风控
  - prompt 增加关键词敏感检测（与后端审核联动）。
- 输入节流与行为风控
  - 高频提交 IP/账户/设备维度加保护。
- 表单异常监控
  - 接口错误率异常增长时，自动降级到安全模式（只允许只读状态）。

---

## 四、当前状态速览（2026-04-09）

- 已具备：基本前端表单、后端 DTO 基础校验、推荐码长度/格式、身份信息草稿持久化。
- 需补齐：上述“必须先修”项目中的前端格式约束、提交节流和状态同步体验。
- 建议：按本清单顺序推进，优先覆盖登录/注册、推荐码、创作 prompt、版权信息再做其它表单。
