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
  // 使用规则处理命令
  const ruleBasedResult = analyzeWithRules(input);

  // 如果VLLM禁用，直接返回规则处理结果
  if (!config.vllm || !config.vllm.enabled) {
    console.log('使用本地规则处理命令...');
    return ruleBasedResult;
  }

  // 如果规则处理的结果置信度高于阈值，直接返回
  if (ruleBasedResult.intent && ruleBasedResult.confidence >= config.vllm.fallbackThreshold) {
    return ruleBasedResult;
  }

  // 否则使用VLLM处理
  try {
    console.log('本地规则无法确定命令意图，尝试使用VLLM...');
    const vllmResult = await vllmClient.analyzeCommandWithVLLM(input, commandHistory);

    // 如果VLLM成功解析，返回VLLM结果
    if (vllmResult.intent) {
      console.log(`VLLM解析结果: ${vllmResult.intent}`);
      return vllmResult;
    }

    // VLLM也失败了，返回规则处理的结果
    console.log('VLLM解析失败，回退到规则处理结果');
    return ruleBasedResult;
  } catch (error) {
    console.error('VLLM处理出错:', error.message);
    // 出错时，回退到规则处理
    return ruleBasedResult;
  }
}

/**
 * 使用规则分析命令
 * @param {string} input - 用户输入的命令
 * @returns {Object} - 包含意图和参数的命令对象
 */
function analyzeWithRules(input) {
  if (!input || typeof input !== 'string') {
    return { intent: null, parameters: {}, confidence: 0 };
  }

  // 转换为小写以便匹配
  const lowerInput = input.toLowerCase().trim();

  // 帮助命令
  if (/^(帮助|help|\?|指令|命令|查看命令)$/.test(lowerInput)) {
    return { intent: 'help', parameters: {}, confidence: 1.0 };
  }

  // 状态命令
  if (/^(状态|status|当前状态|查看状态)$/.test(lowerInput)) {
    return { intent: 'status', parameters: {}, confidence: 1.0 };
  }

  // 导航命令
  if (/^(前往|导航到|打开|访问|浏览|go to|open|visit|navigate to) (.+)$/.test(lowerInput)) {
    const url = lowerInput.match(/^(?:前往|导航到|打开|访问|浏览|go to|open|visit|navigate to) (.+)$/)[1];
    return {
      intent: 'navigate',
      parameters: { url },
      confidence: 0.9
    };
  }

  // 点击命令
  if (/^(?:点击|单击|按下|click) (.+)$/.test(lowerInput)) {
    const selector = lowerInput.match(/^(?:点击|单击|按下|click) (.+)$/)[1];
    return {
      intent: 'click',
      parameters: { selector },
      confidence: 0.9
    };
  }

  // 填写表单命令
  if (/^(?:填写|输入|在|type|fill) (.+?) (?:为|是|with|value|输入|type|填写) (.+)$/.test(lowerInput)) {
    const matches = lowerInput.match(/^(?:填写|输入|在|type|fill) (.+?) (?:为|是|with|value|输入|type|填写) (.+)$/);
    return {
      intent: 'fill',
      parameters: {
        selector: matches[1],
        value: matches[2]
      },
      confidence: 0.9
    };
  }

  // 另一种填写表单命令格式
  if (/^(?:在|给|把) (.+?) (?:中|里|框|字段|field|input|元素)(?:输入|填写|写入|填入|写|填) (.+)$/.test(lowerInput)) {
    const matches = lowerInput.match(/^(?:在|给|把) (.+?) (?:中|里|框|字段|field|input|元素)(?:输入|填写|写入|填入|写|填) (.+)$/);
    return {
      intent: 'fill',
      parameters: {
        selector: matches[1],
        value: matches[2]
      },
      confidence: 0.9
    };
  }

  // 截图命令
  if (/^(?:截图|截屏|屏幕截图|截取屏幕|screenshot|capture) ?(?:保存为|另存为|as|命名为|命名|名称|name)? ?(.+)?$/.test(lowerInput)) {
    const matches = lowerInput.match(/^(?:截图|截屏|屏幕截图|截取屏幕|screenshot|capture) ?(?:保存为|另存为|as|命名为|命名|名称|name)? ?(.+)?$/);
    return {
      intent: 'screenshot',
      parameters: {
        filename: matches[1] || 'screenshot'
      },
      confidence: 0.9
    };
  }

  // 滚动命令
  if (/^(?:向|朝|往)?(上|下|顶部|底部|top|bottom)(?:滚动|scroll|滑动|拖动)(?: (\d+))?/.test(lowerInput)) {
    const matches = lowerInput.match(/^(?:向|朝|往)?(上|下|顶部|底部|top|bottom)(?:滚动|scroll|滑动|拖动)(?: (\d+))?/);
    const direction = matches[1] === '上' || matches[1] === 'top' || matches[1] === '顶部' ? 'up' : 'down';

    // 特殊位置
    if (matches[1] === '顶部' || matches[1] === 'top') {
      return {
        intent: 'scroll',
        parameters: {
          direction: 'up',
          amount: 'top'
        },
        confidence: 0.9
      };
    } else if (matches[1] === '底部' || matches[1] === 'bottom') {
      return {
        intent: 'scroll',
        parameters: {
          direction: 'down',
          amount: 'bottom'
        },
        confidence: 0.9
      };
    }

    return {
      intent: 'scroll',
      parameters: {
        direction,
        amount: matches[2] || '100'
      },
      confidence: 0.9
    };
  }

  // 返回上一页
  if (/^(?:返回|后退|上一页|go back|back)$/.test(lowerInput)) {
    return { intent: 'back', parameters: {}, confidence: 1.0 };
  }

  // 前进到下一页
  if (/^(?:前进|下一页|forward|go forward)$/.test(lowerInput)) {
    return { intent: 'forward', parameters: {}, confidence: 1.0 };
  }

  // 刷新页面
  if (/^(?:刷新|重新加载|reload|refresh)$/.test(lowerInput)) {
    return { intent: 'reload', parameters: {}, confidence: 1.0 };
  }

  // 退出命令
  if (/^(?:退出|结束|关闭|停止|exit|quit|close|stop)$/.test(lowerInput)) {
    return { intent: 'exit', parameters: {}, confidence: 1.0 };
  }

  // 如果无法识别命令，尝试根据关键词猜测意图，但置信度较低
  if (lowerInput.includes('打开') || lowerInput.includes('访问') || lowerInput.includes('网站')) {
    // 尝试提取URL
    const words = lowerInput.split(/\s+/);
    for (const word of words) {
      if (word.includes('.') || word.startsWith('http')) {
        return {
          intent: 'navigate',
          parameters: { url: word },
          confidence: 0.7
        };
      }
    }
    // 否则尝试将整个输入作为搜索查询
    return {
      intent: 'navigate',
      parameters: { url: lowerInput.replace(/打开|访问|网站/g, '').trim() },
      confidence: 0.5
    };
  }

  if (lowerInput.includes('点击') || lowerInput.includes('按') || lowerInput.includes('选择')) {
    // 尝试提取选择器
    const afterKeyword = lowerInput.replace(/点击|按|选择/g, '').trim();
    if (afterKeyword) {
      return {
        intent: 'click',
        parameters: { selector: afterKeyword },
        confidence: 0.6
      };
    }
  }

  // 无法识别的命令
  return {
    intent: 'unknown',
    parameters: { input: lowerInput },
    confidence: 0.1
  };
}

module.exports = {
  analyzeCommand
};