import { privateKeyToAccount } from 'viem/accounts';
import { execSync } from 'child_process';
import { createHash, randomBytes } from 'crypto';

const API_BASE = 'http://localhost:3000/api';

// 生成随机钱包
const privateKey = `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;
const account = privateKeyToAccount(privateKey);
console.log('=== 1. 创建钱包 ===');
console.log('钱包地址:', account.address);

// 注册用户
const timestamp = Date.now();
const email = `e2e_puid_test_${timestamp}@example.com`;
const password = 'TestPass123!';
const name = `E2E_PUID_${timestamp}`;

// 发送验证码
console.log('\n=== 2. 发送验证码 ===');
const sendCodeRes = await fetch(`${API_BASE}/auth/send-verification-code`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, purpose: 'register' })
});
const sendCodeData = await sendCodeRes.json();
console.log('验证码发送:', sendCodeData.message || (sendCodeData.success !== false ? '成功' : '失败'));

// 从 Redis 获取验证码
await new Promise(r => setTimeout(r, 500));
const redisKey = `verification:${email}:register`;
const redisCmd = `docker exec 58d1417c346c_emotion_music_redis redis-cli GET "${redisKey}"`;
const redisResult = execSync(redisCmd, { encoding: 'utf-8' });
const codeMatch = redisResult.match(/"code":"(\d+)"/);
const verificationCode = codeMatch ? codeMatch[1] : '123456';
console.log('获取验证码:', verificationCode);

console.log('\n=== 3. 注册用户 ===');
const registerRes = await fetch(`${API_BASE}/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name, email, password, verificationCode })
});
const registerData = await registerRes.json();
const accessToken = registerData.data?.accessToken || registerData.accessToken;
if (!accessToken) {
  console.log('注册失败:', JSON.stringify(registerData, null, 2));
  process.exit(1);
}
console.log('注册成功!');
console.log('用户ID:', registerData.data?.user?.id || registerData.user?.id);

// 生成音乐
console.log('\n=== 4. 生成音乐 ===');
const musicRes = await fetch(`${API_BASE}/music-generations`, {
  method: 'POST',
  headers: { 
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    prompt: '深夜编程，专注而宁静'
  })
});
const musicData = await musicRes.json();
const musicJobId = musicData.data?.jobId || musicData.jobId;
console.log('音乐任务ID:', musicJobId);

if (!musicJobId) {
  console.log('音乐创建失败:', JSON.stringify(musicData, null, 2));
  process.exit(1);
}

// 等待音乐生成完成
console.log('\n等待音乐生成...');
let musicId = null;
let attempts = 0;
while (!musicId && attempts < 90) {
  await new Promise(r => setTimeout(r, 2000));
  const jobRes = await fetch(`${API_BASE}/music-generations/${musicJobId}`, {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });
  const jobData = await jobRes.json();
  const job = jobData.data || jobData;
  const status = job.status;
  musicId = job.music?.id;
  console.log(`  状态: ${status}, musicId: ${musicId || 'pending'}`);
  if (status === 'failed') {
    console.log('音乐生成失败:', job.errorMessage);
    process.exit(1);
  }
  attempts++;
}
if (!musicId) {
  console.log('音乐生成超时');
  process.exit(1);
}
console.log('音乐ID:', musicId);

// 准备钱包绑定
console.log('\n=== 5. 绑定钱包 ===');
const prepareBindRes = await fetch(`${API_BASE}/wallet-bindings/prepare`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({ walletAddress: account.address })
});
const prepareBindData = await prepareBindRes.json();
const bindMsg = prepareBindData.data?.message || prepareBindData.message;
console.log('绑定准备:', bindMsg ? '成功' : '失败');

// 使用 EIP-191 签名消息
const signature = await account.signMessage({
  message: bindMsg
});
console.log('签名完成');

// 提交绑定
const bindRes = await fetch(`${API_BASE}/wallet-bindings`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    walletAddress: account.address,
    signature
  })
});
const bindData = await bindRes.json();
const bindSuccess = bindData.data?.success || bindData.success;
console.log('钱包绑定结果:', bindSuccess ? '成功' : bindData.message || '失败');

// 生成有效的 PUID (0x + 64 hex chars)
const puidRaw = `e2e_test_${timestamp}_${randomBytes(16).toString('hex')}`;
const puid = '0x' + createHash('sha256').update(puidRaw).digest('hex');
console.log('\n生成的 PUID:', puid);

// 准备版权声明
console.log('\n=== 6. 版权声明 ===');
const prepareClaimRes = await fetch(`${API_BASE}/musics/${musicId}/copyright-claims/prepare`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    puid,
    schemaVersion: 'e2e_test_v1'
  })
});
const prepareClaimData = await prepareClaimRes.json();
const claimChallengeId = prepareClaimData.data?.challengeId || prepareClaimData.challengeId;
console.log('版权声明准备:', claimChallengeId ? '成功' : '失败');
console.log('challengeId:', claimChallengeId);

if (!claimChallengeId) {
  console.log('版权声明准备失败:', JSON.stringify(prepareClaimData, null, 2));
  process.exit(1);
}

// 签名 EIP-712 数据
const claimDomain = prepareClaimData.data?.domain || prepareClaimData.domain;
const claimTypes = prepareClaimData.data?.types || prepareClaimData.types;
const claimValue = prepareClaimData.data?.value || prepareClaimData.value;

const claimSignature = await account.signTypedData({
  domain: claimDomain,
  types: claimTypes,
  primaryType: 'ClaimAuthorization',
  message: claimValue
});
console.log('版权声明签名完成');

// 提交版权声明
const submitClaimRes = await fetch(`${API_BASE}/musics/${musicId}/copyright-claims`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    challengeId: claimChallengeId,
    walletAddress: account.address,
    signature: claimSignature
  })
});
const submitClaimData = await submitClaimRes.json();
const claimJobId = submitClaimData.data?.jobId || submitClaimData.jobId;
console.log('版权声明提交:', claimJobId ? '成功' : '失败');
console.log('Job ID:', claimJobId);

// 等待版权声明完成
console.log('\n等待版权声明处理...');
let claimComplete = false;
attempts = 0;
while (!claimComplete && attempts < 30) {
  await new Promise(r => setTimeout(r, 2000));
  const jobRes = await fetch(`${API_BASE}/copyright-jobs/${claimJobId}`, {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });
  const jobData = await jobRes.json();
  const job = jobData.data || jobData;
  const status = job.status;
  console.log(`  状态: ${status}`);
  if (status === 'claimed' || status === 'anchored') {
    claimComplete = true;
    console.log('版权声明完成!');
  } else if (status === 'failed') {
    console.log('版权声明失败:', job.errorMessage);
    process.exit(1);
  }
  attempts++;
}
if (!claimComplete) {
  console.log('版权声明超时');
  process.exit(1);
}

// 准备版权发布
console.log('\n=== 7. 版权发布 ===');
const preparePublishRes = await fetch(`${API_BASE}/musics/${musicId}/copyright-publishes/prepare`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  }
});
const preparePublishData = await preparePublishRes.json();
const publishChallengeId = preparePublishData.data?.challengeId || preparePublishData.challengeId;
const publishDomain = preparePublishData.data?.domain || preparePublishData.domain;
const publishTypes = preparePublishData.data?.types || preparePublishData.types;
const publishValue = preparePublishData.data?.value || preparePublishData.value;

console.log('版权发布准备:', publishChallengeId ? '成功' : '失败');
console.log('challengeId:', publishChallengeId);
console.log('PUID (bytes32):', publishValue?.puid);

if (!publishChallengeId) {
  console.log('版权发布准备失败:', JSON.stringify(preparePublishData, null, 2));
  process.exit(1);
}

// 签名 EIP-712 数据
const publishSignature = await account.signTypedData({
  domain: publishDomain,
  types: publishTypes,
  primaryType: 'PublishAuthorization',
  message: publishValue
});
console.log('版权发布签名完成');

// 提交版权发布
const submitPublishRes = await fetch(`${API_BASE}/musics/${musicId}/copyright-publishes`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    challengeId: publishChallengeId,
    walletAddress: account.address,
    signature: publishSignature
  })
});
const submitPublishData = await submitPublishRes.json();
const publishJobId = submitPublishData.data?.jobId || submitPublishData.jobId;
console.log('版权发布提交:', publishJobId ? '成功' : '失败');
console.log('响应:', JSON.stringify(submitPublishData, null, 2));

if (publishJobId) {
  console.log('\n🎉 E2E 全链路测试成功!');
  console.log('==========================================');
  console.log('钱包地址:', account.address);
  console.log('用户邮箱:', email);
  console.log('音乐ID:', musicId);
  console.log('版权任务ID:', publishJobId);
} else {
  console.log('\n❌ 版权发布失败');
  process.exit(1);
}
