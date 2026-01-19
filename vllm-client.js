/**
 * VLLM客户端 - 处理与大型语言模型的通信
 */

const axios = require('axios');
const { OpenAI } = require('openai');
const config = require('./config');

/**
 * 发送请求到VLLM服务
 * @param {string} prompt - 要发送的提示文本
 * @returns {Promise<Object>} - VLLM的响应
 */
async function queryVLLM(prompt) {
  try {
    const vllmConfig = config.vllm;

    // 判断是阿里云还是其他API提供商
    const isAliCloud = vllmConfig.endpoint.includes('dashscope.aliyuncs.com');
    const isSiliconFlow = vllmConfig.endpoint.includes('api.siliconflow.cn');

    // 使用OpenAI兼容方式（阿里云DashScope和SiliconFlow都支持）
    if (isAliCloud) {
      // 创建OpenAI客户端
      const openai = new OpenAI({
        apiKey: vllmConfig.apiKey,
        baseURL: vllmConfig.endpoint,
      });

      if (config.commands.debug) {
        console.log('使用OpenAI客户端库发送请求');
        console.log('API端点:', vllmConfig.endpoint);
        console.log('使用模型:', vllmConfig.model);
        // console.log('提示内容:', prompt);
      }

      // 发送请求
      const chatCompletion = await openai.chat.completions.create({
        model: vllmConfig.model,
        messages: [
          { role: "user", content: prompt }
        ],
        temperature: vllmConfig.temperature,
        max_tokens: vllmConfig.max_tokens
      });

      // 提取结果
      if (chatCompletion.choices && chatCompletion.choices.length > 0) {
        return {
          success: true,
          result: chatCompletion.choices[0].message.content.trim(),
          rawResponse: chatCompletion
        };
      }

      throw new Error('没有生成结果');
    } else {
      // 传统的axios调用方式
      const headers = {
        'Content-Type': 'application/json',
      };

      if (vllmConfig.apiKey) {
        headers['Authorization'] = `Bearer ${vllmConfig.apiKey}`;
      }

      // 构建请求体
      const requestBody = {
        model: vllmConfig.model,
        messages: [
          { role: "user", content: prompt }
        ],
        max_tokens: vllmConfig.max_tokens,
        temperature: vllmConfig.temperature,
      };

      if (config.commands.debug) {
        console.log('使用axios发送请求');
        console.log('API端点:', vllmConfig.endpoint);
        console.log('使用模型:', vllmConfig.model);
      }

      // 发送请求
      const response = await axios({
        method: 'post',
        url: vllmConfig.endpoint,
        headers: headers,
        data: requestBody,
        timeout: vllmConfig.timeout
      });

      // 解析结果
      let result;
      if (response.data.choices) {
        result = response.data.choices[0].message.content.trim();
      } else {
        throw new Error('无法解析响应');
      }

      return {
        success: true,
        result: result,
        rawResponse: response.data
      };
    }
  } catch (error) {
    console.error('VLLM请求失败:', error.message);
    if (error.response) {
      console.error('状态码:', error.response.status);
      console.error('响应数据:', error.response.data ? JSON.stringify(error.response.data, null, 2) : '无数据');
    }
    return {
      success: false,
      error: error.message,
      result: null
    };
  }
}

/**
 * 通过VLLM分析命令意图
 * @param {string} command - 用户输入的命令
 * @param {Array} commandHistory - 命令历史记录
 * @returns {Promise<Object>} - 分析结果
 */
async function analyzeCommandWithVLLM(command, commandHistory = []) {
  const historyContext = commandHistory.slice(-3).map(cmd => `- 用户: ${cmd}`).join('\n');

  const prompt = `
你是一个专业的网页浏览器命令解析器，负责将用户的自然语言命令转换为结构化的指令。
请分析以下命令并提取其意图和参数。你的输出必须是一个有效的JSON对象，包含intent和parameters字段。

可能的命令意图及其参数示例:
1. navigate: 导航到网址
   - 参数: { "url": "网址" }
   - 示例: "打开百度", "访问github.com", "前往淘宝网站"

2. click: 点击元素
   - 参数: { "selector": "元素选择器或描述" } 或 { "text": "元素包含的文本" }
   - 示例: "点击登录按钮", "单击搜索框", "按下提交"

3. fill: 填写表单
   - 参数: { "selector": "输入框选择器或描述", "value": "要输入的值" }
   - 示例: "在搜索框输入人工智能", "填写用户名为admin", "把密码框输入123456"

4. screenshot: 截图
   - 参数: { "filename": "截图文件名", "fullPage": true/false, "selector": "可选元素选择器" }
   - 示例: "截图", "屏幕截图保存为测试", "对登录框截图"

5. scroll: 滚动页面
   - 参数: { "direction": "up/down", "amount": "数值或描述" }
   - 示例: "向下滚动", "上滑一点", "滚到底部"

6. back: 返回上一页
   - 参数: {}
   - 示例: "返回", "后退", "上一页"

7. forward: 前进到下一页
   - 参数: {}
   - 示例: "前进", "下一页"

8. reload: 刷新页面
   - 参数: {}
   - 示例: "刷新", "重新加载页面"

9. status: 显示状态
   - 参数: {}
   - 示例: "状态", "当前状态", "信息"

10. help: 显示帮助
   - 参数: {}
   - 示例: "帮助", "命令列表", "如何使用"

11. exit: 退出
   - 参数: {}
   - 示例: "退出", "关闭", "停止"

${historyContext ? '最近的命令历史:\n' + historyContext + '\n\n' : ''}
当前命令: "${command}"

请根据当前命令确定最合适的意图和参数。只返回JSON格式的结果，不要有任何其他文本。如果有多个操作，请选择最主要的一个作为意图。
`;

  const response = await queryVLLM(prompt);

  if (!response.success) {
    return {
      intent: null,
      parameters: {},
      confidence: 0,
      error: response.error
    };
  }

  try {
    // 尝试解析JSON响应
    const result = extractJSONFromText(response.result);

    if (config.commands.debug) {
      console.log('VLLM解析结果:', JSON.stringify(result, null, 2));
    }

    // 添加置信度属性 (默认为0.9表示VLLM通常很确定)
    result.confidence = 0.9;
    return result;
  } catch (error) {
    console.error('解析VLLM响应失败:', error.message);
    console.log('原始响应:', response.result);
    return {
      intent: null,
      parameters: {},
      confidence: 0,
      error: '无法解析VLLM响应'
    };
  }
}

/**
 * 从文本中提取JSON
 * @param {string} text - 包含JSON的文本
 * @returns {Object} - 解析后的JSON对象
 */
function extractJSONFromText(text) {
  // 尝试找出文本中的JSON部分
  const jsonRegex = /{[\s\S]*}/;
  const match = text.match(jsonRegex);

  if (match) {
    try {
      return JSON.parse(match[0]);
    } catch (e) {
      // 如果解析失败，尝试清理JSON字符串
      const cleanedJson = match[0].replace(/\\n/g, ' ').replace(/\\"/g, '"');
      return JSON.parse(cleanedJson);
    }
  }

  // 如果没有匹配到完整的JSON，则抛出错误
  throw new Error('无法从文本中提取JSON');
}

module.exports = {
  queryVLLM,
  analyzeCommandWithVLLM
};