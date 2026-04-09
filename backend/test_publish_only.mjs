import { privateKeyToAccount } from 'viem/accounts';
import { createHash, randomBytes } from 'crypto';

const API_BASE = 'http://localhost:3000/api';

// 使用之前测试的数据
const email = 'e2e_puid_test_1775021504445@example.com';
const password = 'TestPass123!';
const musicId = '279352ef-c2f5-4521-b52a-a03f7dce9c29';
const puid = '0xab6927eefc2b53a4c073e0a6cc1ffaf1ab74e9349f116c12096107dc3d675c4b';

// 登录
console.log('=== 1. 登录 ===');
const loginRes = await fetch(`${API_BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});
const loginData = await loginRes.json();
const accessToken = loginData.data?.accessToken || loginData.accessToken;
if (!accessToken) {
  console.log('登录失败:', JSON.stringify(loginData, null, 2));
  process.exit(1);
}
console.log('登录成功!');

// 检查版权任务状态
console.log('\n=== 2. 检查版权状态 ===');
const copyrightRes = await fetch(`${API_BASE}/musics/${musicId}/copyright`, {
  headers: { 'Authorization': `Bearer ${accessToken}` }
});
const copyrightData = await copyrightRes.json();
console.log('版权状态:', copyrightData.data?.status || copyrightData.status);

// 如果已经声明，直接测试发布
if (copyrightData.data?.status === 'claimed' || copyrightData.status === 'claimed') {
  console.log('\n版权已声明，继续测试发布...');
  
  // 获取钱包私钥（从之前的测试中重建）
  // 注意：实际中私钥无法恢复，这里需要用户重新绑定钱包
  console.log('\n=== 3. 准备版权发布 ===');
  const preparePublishRes = await fetch(`${API_BASE}/musics/${musicId}/copyright-publishes/prepare`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    }
  });
  const preparePublishData = await preparePublishRes.json();
  console.log('版权发布准备结果:', JSON.stringify(preparePublishData, null, 2));
}
