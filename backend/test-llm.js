// 测试 LLM Prompt 优化功能
const axios = require('axios');

async function testLLM() {
  const config = {
    prompt: '我想要一首适合下午茶时听的轻松音乐',
    emotionTag: 'relaxed',
    scenePreset: 'coffee_shop',
    style: 'lo-fi',
    instruments: ['piano', 'guitar'],
    tempo: 'slow',
    duration: 30
  };

  console.log('=== 测试智谱 GLM-4-Flash Prompt 优化 ===\n');
  console.log('原始输入:', config.prompt);
  console.log('配置:', JSON.stringify(config, null, 2));
  console.log('\n正在调用智谱 API 优化 Prompt...\n');

  try {
    // 直接调用智谱 API
    const apiKey = process.env.ZHIPU_API_KEY;
    const baseUrl = process.env.ZHIPU_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4';

    const systemPrompt = `你是一位专业的音乐制作人和Prompt工程师。你的任务是将用户的音乐描述转换为高质量的音乐生成Prompt。

## 你的职责
1. 理解用户想要的音乐风格、情绪和氛围
2. 将模糊的描述转化为具体、专业的音乐术语
3. 添加合适的音乐元素描述（乐器、节奏、风格等）
4. 输出格式化的Prompt供AI音乐生成器使用

## 输出要求
- 直接输出优化后的英文Prompt，不要包含任何解释
- Prompt应该包含：风格、情绪、乐器、节奏、场景描述
- 使用专业但简洁的音乐术语
- 长度控制在100-200个英文单词

## 示例
用户输入: "我想要一首适合下午茶时听的轻松音乐"
优化输出: "A gentle acoustic lo-fi track with warm piano chords, soft guitar fingerpicking, and subtle vinyl crackle. Relaxed tempo around 80 BPM, perfect for afternoon tea. Features light percussion with brushed drums, creating a cozy café atmosphere. Dreamy and peaceful mood with a touch of nostalgia."`;

    const userPrompt = `用户描述: ${config.prompt}
情绪标签: ${config.emotionTag}
场景预设: ${config.scenePreset}
风格: ${config.style}
乐器: ${config.instruments.join(', ')}
节奏: ${config.tempo}

请优化以上描述，输出英文Prompt:`;

    const response = await axios.post(
      `${baseUrl}/chat/completions`,
      {
        model: 'glm-4-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 500
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        timeout: 30000
      }
    );

    const optimizedPrompt = response.data.choices[0]?.message?.content || '';
    console.log('=== 优化后的 Prompt ===\n');
    console.log(optimizedPrompt);
    console.log('\n=== Token 使用情况 ===');
    console.log('Prompt tokens:', response.data.usage?.prompt_tokens);
    console.log('Completion tokens:', response.data.usage?.completion_tokens);
    console.log('Total tokens:', response.data.usage?.total_tokens);
    console.log('\n✅ 智谱 GLM-4-Flash Prompt 优化测试成功!');

  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    if (error.response) {
      console.error('响应状态:', error.response.status);
      console.error('响应数据:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

testLLM();
