/**
 * nlp-processor.js - 自然语言命令处理模块
 * 直接使用VLLM进行命令处理，不再使用本地规则匹配
 */

const config = require('./config');
const vllmClient = require('./vllm-client');

/**
 * 分析用户输入并提取命令意图和参数
 * @param {string} input - 用户输入的命令
 * @param {Array} commandHistory - 命令历史记录
 * @returns {Promise<Object>} - 包含意图和参数的命令对象
 */
async function analyzeCommand(input, commandHistory = []) {
  if (!input || typeof input !== 'string') {
    return { intent: null, parameters: {}, confidence: 0 };
  }

  try {
    console.log('使用VLLM处理命令...');
    const vllmResult = await vllmClient.analyzeCommandWithVLLM(input, commandHistory);

    // 如果VLLM成功解析，返回结果
    if (vllmResult.intent) {
      console.log(`VLLM解析结果: ${vllmResult.intent}`);
      return vllmResult;
    }

    // VLLM解析失败
    console.log('VLLM无法解析命令');
    return {
      intent: 'unknown',
      parameters: { input: input.toLowerCase().trim() },
      confidence: 0.1
    };
  } catch (error) {
    console.error('VLLM处理出错:', error.message);
    // 出错时，返回未知意图
    return {
      intent: 'unknown',
      parameters: { input: input.toLowerCase().trim() },
      confidence: 0.1
    };
  }
}

module.exports = {
  analyzeCommand
};