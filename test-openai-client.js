/**
 * 使用OpenAI客户端库与阿里云DashScope API交互的测试
 */
const { OpenAI } = require('openai');
const config = require('./config');

async function testOpenAIClient() {
  try {
    console.log('使用OpenAI客户端库连接阿里云API...');

    // 创建OpenAI客户端实例
    const openai = new OpenAI({
      apiKey: config.vllm.apiKey,
      baseURL: config.vllm.endpoint,
    });

    console.log('API端点:', config.vllm.endpoint);
    console.log('使用模型:', config.vllm.model);

    // 发送请求
    console.log('发送请求...');

    const chatCompletion = await openai.chat.completions.create({
      model: config.vllm.model,
      messages: [
        { role: "system", content: "You are a helpful browser assistant." },
        { role: "user", content: "分析这个命令: 打开百度并搜索人工智能" }
      ],
      temperature: config.vllm.temperature,
      max_tokens: config.vllm.max_tokens
    });

    // 打印结果
    console.log('收到响应:');
    console.log(JSON.stringify(chatCompletion, null, 2));

    // 提取内容
    if (chatCompletion.choices && chatCompletion.choices.length > 0) {
      console.log('生成的内容:');
      console.log(chatCompletion.choices[0].message.content);
    }

    console.log('测试完成!');
  } catch (error) {
    console.error('测试失败:', error.message);
    if (error.response) {
      console.error('响应数据:', error.response.data);
    }
  }
}

// 运行测试
testOpenAIClient();