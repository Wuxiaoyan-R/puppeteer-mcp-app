/**
 * MCP核心模块 - 消息上下文协议实现
 * 用于管理上下文、处理消息，并提供更智能的命令理解能力
 */

class MCPCore {
  constructor() {
    this.context = {
      history: [],       // 命令历史
      pageState: {},     // 页面状态
      variables: {},     // 上下文变量
      lastCommand: null, // 最后执行的命令
      lastResult: null,  // 最后执行的结果
      sessionStart: new Date()
    };

    // 注册的处理器
    this.handlers = {};

    // 命令映射表
    this.commandMappings = {
      // 导航命令
      "navigation": ["打开", "访问", "浏览", "转到", "进入", "go to", "open", "navigate", "visit"],
      // 点击命令
      "click": ["点击", "按下", "选择", "click", "tap", "press", "select"],
      // 输入命令
      "input": ["输入", "填写", "键入", "type", "enter", "input", "fill"],
      // 登录相关命令
      "login": ["登录", "登陆", "注册", "sign in", "login", "log in", "signin"],
      // 截图命令
      "screenshot": ["截图", "截屏", "拍照", "screenshot", "capture", "snapshot"],
      // 等待命令
      "wait": ["等待", "暂停", "停留", "wait", "pause", "delay"]
    };
  }

  /**
   * 注册命令处理器
   * @param {string} commandType 命令类型
   * @param {Function} handler 处理函数
   */
  registerHandler(commandType, handler) {
    this.handlers[commandType] = handler;
  }

  /**
   * 处理输入的消息
   * @param {string} message 用户输入的消息
   * @returns {Promise<Object>} 处理结果
   */
  async processMessage(message) {
    try {
      // 保存到历史记录
      this.context.history.push({
        type: 'input',
        content: message,
        timestamp: new Date()
      });

      // 分析消息意图
      const intent = await this.analyzeIntent(message);

      // 如果找到对应的处理器，则调用处理
      if (intent && intent.type && this.handlers[intent.type]) {
        const result = await this.handlers[intent.type](intent.params, this.context);

        // 更新上下文
        this.context.lastCommand = intent;
        this.context.lastResult = result;

        // 保存结果到历史记录
        this.context.history.push({
          type: 'result',
          content: result,
          timestamp: new Date()
        });

        return {
          success: true,
          message: result,
          intent: intent
        };
      } else {
        return {
          success: false,
          message: `无法理解命令: ${message}`,
          intent: intent || { type: 'unknown', confidence: 0 }
        };
      }
    } catch (error) {
      return {
        success: false,
        message: `处理消息时发生错误: ${error.message}`,
        error: error
      };
    }
  }

  /**
   * 分析消息意图
   * @param {string} message 用户输入的消息
   * @returns {Promise<Object>} 意图分析结果
   */
  async analyzeIntent(message) {
    // 基本正则匹配
    const msg = message.toLowerCase().trim();

    // 检查是否是导航意图
    for (const keyword of this.commandMappings.navigation) {
      if (msg.startsWith(keyword)) {
        const url = message.substring(keyword.length).trim();
        return {
          type: 'navigation',
          confidence: 0.9,
          params: {
            url: url.startsWith('http') ? url : `https://${url}`
          }
        };
      }
    }

    // 检查是否是点击意图
    for (const keyword of this.commandMappings.click) {
      if (msg.startsWith(keyword)) {
        const target = message.substring(keyword.length).trim();
        return {
          type: 'click',
          confidence: 0.85,
          params: {
            target: target
          }
        };
      }
    }

    // 检查是否是登录流程
    if (msg.includes('账号') && msg.includes('密码')) {
      // 尝试提取账号和密码
      let username = '';
      let password = '';

      // 尝试使用正则匹配
      const usernameMatch = message.match(/(账号|用户名|帐号|账户|username)[是为:：\s]+([^\s,，]+)/i);
      const passwordMatch = message.match(/(密码|口令|password)[是为:：\s]+([^\s,，]+)/i);

      if (usernameMatch) username = usernameMatch[2];
      if (passwordMatch) password = passwordMatch[2];

      // 如果没有提取到，尝试简单分割
      if (!username || !password) {
        const parts = message.split(/[,，和与]/);
        for (const part of parts) {
          if (part.includes('账号') || part.includes('用户名') || part.includes('username')) {
            username = part.replace(/[^=:：\s]*[=:：\s]/, '').trim();
          } else if (part.includes('密码') || part.includes('password')) {
            password = part.replace(/[^=:：\s]*[=:：\s]/, '').trim();
          }
        }
      }

      if (username && password) {
        return {
          type: 'login',
          confidence: 0.95,
          params: {
            username,
            password
          }
        };
      }
    }

    // 检查是否是输入意图
    for (const keyword of this.commandMappings.input) {
      if (msg.includes(keyword)) {
        // 复杂一些的输入解析
        const inputMatch = message.match(/(?:在|把|将)?\s*([^\s]+)\s*(?:中|内|框|field)?(?:输入|填写|写入)\s+(.+)/i) ||
                          message.match(/(?:输入|填写|写入)\s+(.+?)\s+(?:到|在|至|到)\s+([^\s]+)/i);

        if (inputMatch) {
          // 根据不同匹配模式获取字段和值
          const [_, fieldOrValue1, valueOrField2] = inputMatch;
          // 确定哪个是字段，哪个是值
          let field, value;

          // 简单启发式判断 - 一般字段名较短，值较长
          if (fieldOrValue1.length < valueOrField2.length) {
            field = fieldOrValue1;
            value = valueOrField2;
          } else {
            field = valueOrField2;
            value = fieldOrValue1;
          }

          return {
            type: 'input',
            confidence: 0.8,
            params: {
              field: field,
              value: value
            }
          };
        }
      }
    }

    // 检查是否是截图意图
    for (const keyword of this.commandMappings.screenshot) {
      if (msg.includes(keyword)) {
        return {
          type: 'screenshot',
          confidence: 0.9,
          params: {
            filename: `screenshot-${Date.now()}.png`
          }
        };
      }
    }

    // 其他意图匹配...

    // 如果无法识别，返回未知意图
    return {
      type: 'unknown',
      confidence: 0.1,
      params: {
        rawMessage: message
      }
    };
  }

  /**
   * 更新页面状态
   * @param {Object} newState 新的页面状态
   */
  updatePageState(newState) {
    this.context.pageState = {
      ...this.context.pageState,
      ...newState,
      lastUpdated: new Date()
    };
  }

  /**
   * 设置上下文变量
   * @param {string} key 变量名
   * @param {any} value 变量值
   */
  setVariable(key, value) {
    this.context.variables[key] = value;
  }

  /**
   * 获取上下文变量
   * @param {string} key 变量名
   * @returns {any} 变量值
   */
  getVariable(key) {
    return this.context.variables[key];
  }

  /**
   * 获取会话上下文
   * @returns {Object} 当前会话上下文
   */
  getContext() {
    return this.context;
  }

  /**
   * 清除历史记录
   */
  clearHistory() {
    this.context.history = [];
  }
}

module.exports = MCPCore;