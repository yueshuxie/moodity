// 灵感值系统 - 推荐码工具函数
// 所有数值配置已迁移到后端 /api/credits/rules 接口
// 前端通过 CreditsContext 的 getRuleAmount / getCreateMusicCost / getDailySpendLimit 等方法读取

// 验证推荐码格式
export function isValidReferralCode(code: string): boolean {
  return /^[A-Z0-9]{8}$/.test(code);
}
