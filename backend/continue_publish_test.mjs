import { privateKeyToAccount } from 'viem/accounts';

const API_BASE = 'http://localhost:3000/api';

// 使用之前测试的数据
const walletAddress = '0xc39C6b5a30B28ACa7b5acC7EB92FCC5fa0364e1A';
const musicId = 'd5c60e26-751a-4102-9a4f-61b51de9affc';
const puid = '0x32df41e903884aeb9cf1cafa57c2064d4506010cea1572804992e86c508e800b';
const privateKey = '0x' + 'c39C6b5a30B28ACa7b5acC7EB92FCC5fa0364e1A'.padStart(64, '0').replace('0x', '');
// 注意：这里无法恢复原始私钥，需要重新登录

// 首先登录获取 token
console.log('=== 1. 用户登录 ===');
const email = 'e2e_puid_test_1775014573101@example.com';
const password = 'TestPass123!';

const loginRes = await fetch(`${API_BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});
const loginData = await loginRes.json();
const accessToken = loginData.data?.accessToken || loginData.accessToken;
if (!accessToken) {
  console.log('登录失败:', JSON.stringify(loginData, null, 2));
  console.log('\n需要重新创建用户...');
  process.exit(1);
}
console.log('登录成功!');

// 获取用户信息
const meRes = await fetch(`${API_BASE}/users/me`, {
  headers: { 'Authorization': `Bearer ${accessToken}` }
});
const meData = await meRes.json();
console.log('用户ID:', meData.data?.id || meData.id);

// 检查钱包绑定状态
console.log('\n=== 2. 检查钱包绑定 ===');
const walletRes = await fetch(`${API_BASE}/me/wallet-binding`, {
  headers: { 'Authorization': `Bearer ${accessToken}` }
});
const walletData = await walletRes.json();
const existingWallet = walletData.data?.walletAddress || walletData.walletAddress;
console.log('已绑定钱包:', existingWallet || '未绑定');

// 准备版权发布
console.log('\n=== 3. 版权发布 ===');
const preparePublishRes = await fetch(`${API_BASE}/musics/${musicId}/copyright-publishes/prepare`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  }
});
const preparePublishData = await preparePublishRes.json();
console.log('版权发布准备:', JSON.stringify(preparePublishData, null, 2));
