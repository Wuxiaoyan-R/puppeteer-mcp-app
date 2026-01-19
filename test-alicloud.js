/**
 * 测试阿里云DashScope API调用
 */
const axios = require('axios');
const config = require('./config');

// 模拟真实引用
const endpoint = config.vllm.endpoint;
const apiKey = config.vllm.apiKey;
const model = config.vllm.model;

async function testAliCloudAPI() {
  try {
    console.log('测试阿里云DashScope API连接...');
    console.log('API端点:', endpoint);
    console.log('使用模型:', model);

    // 构建请求头
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    };

    // 构建请求体 - 使用阿里云格式
    const requestBody = {
      model: model,
      messages: [
        { role: "system", content: "You are a helpful browser assistant." },
        { role: "user", content: "分析这个命令: 打开百度并搜索人工智能" }
      ],
      parameters: {
        max_tokens: 150,
        temperature: 0.7
      }
    };

    // 发送请求
    console.log('发送请求...');
    console.log('请求体:', JSON.stringify(requestBody, null, 2));

    const response = await axios({
      method: 'post',
      url: endpoint,
      headers: headers,
      data: requestBody,
      timeout: 10000
    });

    console.log('收到响应:');
    console.log(JSON.stringify(response.data, null, 2));

    // 尝试提取生成的内容
    if (response.data.output && response.data.output.choices) {
      const content = response.data.output.choices[0].message.content;
      console.log('生成的内容:');
      console.log(content);
    } else if (response.data.choices) {
      const content = response.data.choices[0].message.content;
      console.log('生成的内容 (兼容模式):');
      console.log(content);
    }

    console.log('测试完成!');
  } catch (error) {
    console.error('测试失败:', error.message);
    if (error.response) {
      console.error('状态码:', error.response.status);
      console.error('响应数据:', error.response && error.response.data ? JSON.stringify(error.response.data, null, 2) : '无数据');
    }
  }
}

// 运行测试
testAliCloudAPI();