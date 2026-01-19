/**
 * MCP客户端 - Model Context Protocol集成
 *
 * 使用@modelcontextprotocol/sdk与Model Context Protocol API交互
 */

const { MCPClient } = require('@modelcontextprotocol/sdk');
const config = require('./config');

let mcpClient = null;

/**
 * 初始化MCP客户端
 */
async function initMCPClient() {
  if (!config.mcp || !config.mcp.enabled) {
    throw new Error('MCP未在配置中启用，请检查config.js中的mcp设置');
  }

  try {
    mcpClient = new MCPClient({
      endpoint: config.mcp.endpoint,
      apiKey: config.mcp.apiKey,
      model: config.mcp.model,
      timeout: config.mcp.timeout || 10000,
    });

    // 测试连接
    const testResponse = await mcpClient.test();
    console.log('MCP客户端初始化成功:', testResponse.status);
    return true;
  } catch (error) {
    console.error('MCP客户端初始化失败:', error.message);
    if (config.mcp.fallbackEnabled) {
      console.log('使用本地命令处理作为备选方案');
      return false;
    }
    throw error;
  }
}

/**
 * 分析自然语言命令
 * @param {string} command - 用户输入的自然语言命令
 * @returns {Promise<Object>} - 包含意图和参数的分析结果
 */
async function analyzeCommand(command) {
  if (!mcpClient) {
    return fallbackAnalyzeCommand(command);
  }

  try {
    // 构建上下文
    const context = {
      command: command,
      system: "browser-control",
      supportedActions: [
        "navigate", "click", "fill", "select", "screenshot",
        "scroll", "back", "forward", "reload", "status", "help"
      ]
    };

    // 调用MCP API进行意图分析
    const response = await mcpClient.analyze(context);

    if (response && response.analysis) {
      return {
        intent: response.analysis.intent,
        action: response.analysis.action,
        parameters: response.analysis.parameters || {},
        confidence: response.analysis.confidence || 0
      };
    } else {
      console.warn('MCP分析返回不完整结果，切换到备选方案');
      return fallbackAnalyzeCommand(command);
    }
  } catch (error) {
    console.error('MCP命令分析失败:', error.message);
    return fallbackAnalyzeCommand(command);
  }
}

/**
 * 本地备选命令分析 (当MCP不可用时)
 * @param {string} command - 用户命令
 * @returns {Object} - 基本的意图和参数分析
 */
function fallbackAnalyzeCommand(command) {
  const cmd = command.toLowerCase();

  // 简单的关键词匹配作为备选
  if (cmd.includes('打开') || cmd.includes('访问') || cmd.includes('导航') || cmd.match(/https?:\/\//)) {
    const urlMatch = cmd.match(/https?:\/\/[^\s]+/);
    return {
      intent: 'navigate',
      action: 'navigate',
      parameters: {
        url: urlMatch ? urlMatch[0] : null
      },
      confidence: 0.7
    };
  } else if (cmd.includes('点击')) {
    // 提取要点击的元素
    const elements = cmd.replace('点击', '').trim();
    return {
      intent: 'click',
      action: 'click',
      parameters: {
        element: elements
      },
      confidence: 0.6
    };
  } else if (cmd.includes('输入') || cmd.includes('填写')) {
    // 简单的输入字段分析
    const match = cmd.match(/(输入|填写)(.*?)(?:到|在|中)?(.*?)$/);
    if (match) {
      return {
        intent: 'fill',
        action: 'fill',
        parameters: {
          value: match[2].trim(),
          field: match[3].trim()
        },
        confidence: 0.6
      };
    }
  } else if (cmd.includes('截图')) {
    const nameMatch = cmd.match(/(?:为|名为|保存为)(.*?)$/);
    return {
      intent: 'screenshot',
      action: 'screenshot',
      parameters: {
        name: nameMatch ? nameMatch[1].trim() : '截图'
      },
      confidence: 0.8
    };
  } else if (cmd.includes('滚动')) {
    return {
      intent: 'scroll',
      action: 'scroll',
      parameters: {
        direction: cmd.includes('上') ? 'up' : 'down',
        amount: 'medium'
      },
      confidence: 0.7
    };
  } else if (cmd.includes('后退')) {
    return {
      intent: 'back',
      action: 'back',
      parameters: {},
      confidence: 0.9
    };
  } else if (cmd.includes('前进')) {
    return {
      intent: 'forward',
      action: 'forward',
      parameters: {},
      confidence: 0.9
    };
  } else if (cmd.includes('刷新') || cmd.includes('重新加载')) {
    return {
      intent: 'reload',
      action: 'reload',
      parameters: {},
      confidence: 0.9
    };
  } else if (cmd.includes('状态') || cmd.includes('当前页面')) {
    return {
      intent: 'status',
      action: 'status',
      parameters: {},
      confidence: 0.8
    };
  } else if (cmd.includes('帮助') || cmd.includes('help')) {
    return {
      intent: 'help',
      action: 'help',
      parameters: {},
      confidence: 0.9
    };
  }

  return {
    intent: null,
    action: null,
    parameters: {},
    confidence: 0
  };
}

module.exports = {
  initMCPClient,
  analyzeCommand
};