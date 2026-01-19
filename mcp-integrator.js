/**
 * MCP集成模块 - 将MCP核心功能与Puppeteer结合
 */
const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');
const config = require('./config');
const MCPCore = require('./mcp-core');
const createHandlers = require('./mcp-handlers');

class MCPIntegrator {
  /**
   * 构造函数
   * @param {Object} page Puppeteer页面对象
   */
  constructor(page) {
    this.page = page;
    this.mcpCore = new MCPCore();
    this.handlers = createHandlers(page);
    this.config = config.mcp;

    // 注册所有处理器
    this.registerAllHandlers();

    // 加载历史记录
    if (this.config.saveHistory) {
      this.loadHistory().catch(err => {
        console.warn('加载历史记录失败:', err.message);
      });
    }
  }

  /**
   * 注册所有处理器
   */
  registerAllHandlers() {
    // 注册基础处理器
    this.mcpCore.registerHandler('navigation', this.handlers.navigation);
    this.mcpCore.registerHandler('click', this.handlers.click);
    this.mcpCore.registerHandler('input', this.handlers.input);
    this.mcpCore.registerHandler('login', this.handlers.login);
    this.mcpCore.registerHandler('screenshot', this.handlers.screenshot);
    this.mcpCore.registerHandler('wait', this.handlers.wait);
    this.mcpCore.registerHandler('unknown', this.handlers.unknown);
  }

  /**
   * 处理用户输入的命令
   * @param {string} command 用户输入的命令
   * @returns {Promise<Object>} 处理结果
   */
  async processCommand(command) {
    try {
      // 首先尝试MCP处理
      if (this.config.enabled) {
        const result = await this.mcpCore.processMessage(command);

        // 调试模式下输出更多信息
        if (this.config.debug) {
          console.log('[MCP Debug] 命令处理结果:', JSON.stringify(result, null, 2));
        }

        // 处理成功，返回结果
        if (result.success) {
          // 如果启用了历史保存，则保存当前状态
          if (this.config.saveHistory) {
            this.saveHistory().catch(err => {
              console.warn('保存历史记录失败:', err.message);
            });
          }

          return result;
        } else if (result.intent && result.intent.type === 'unknown') {
          // 如果MCP无法理解，尝试调用VLLm
          if (config.vllm.enabled) {
            const vllmResult = await this.tryVLLMProcessing(command);
            if (vllmResult) {
              return vllmResult;
            }
          }
        }

        return result;
      } else {
        // MCP未启用，直接返回错误
        return {
          success: false,
          message: 'MCP未启用，无法处理命令',
          command
        };
      }
    } catch (error) {
      console.error('处理命令时发生错误:', error);
      return {
        success: false,
        message: `处理命令时发生错误: ${error.message}`,
        error: error
      };
    }
  }

  /**
   * 尝试使用VLLm处理命令
   * @param {string} command 用户输入的命令
   * @returns {Promise<Object>} 处理结果
   */
  async tryVLLMProcessing(command) {
    try {
      // 构建提示，包含上下文历史
      const contextHistory = this.mcpCore.getContext().history
        .slice(-10) // 只取最近10条记录
        .map(item => `${item.type === 'input' ? '用户: ' : '系统: '}${item.content}`)
        .join('\n');

      // 构建完整提示
      const prompt = `
我需要将以下用户命令转换为浏览器自动化操作。请根据历史上下文和当前命令，确定用户的意图并返回JSON格式的操作指令。

历史上下文:
${contextHistory}

当前命令: ${command}

可能的操作类型:
- navigation: 导航到URL
- click: 点击元素
- input: 输入文本
- login: 登录操作
- screenshot: 截图
- wait: 等待

请返回如下格式的JSON:
{
  "type": "操作类型",
  "params": {
    // 操作相关的参数
  }
}
`;

      // 调用VLLm
      const response = await axios.post(config.vllm.apiUrl, {
        prompt: prompt,
        max_tokens: config.vllm.maxTokens,
        temperature: config.vllm.temperature
      }, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': config.vllm.apiKey ? `Bearer ${config.vllm.apiKey}` : ''
        }
      });

      // 解析VLLm响应
      const text = response.data.choices[0].text.trim();
      try {
        // 尝试从响应中提取JSON
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsedJson = JSON.parse(jsonMatch[0]);

          // 如果解析出有效的操作类型
          if (parsedJson.type && this.handlers[parsedJson.type]) {
            // 执行对应的处理器
            const result = await this.handlers[parsedJson.type](parsedJson.params, this.mcpCore.getContext());

            // 更新上下文
            this.mcpCore.getContext().lastCommand = {
              type: parsedJson.type,
              params: parsedJson.params
            };
            this.mcpCore.getContext().lastResult = result;

            // 添加到历史记录
            this.mcpCore.getContext().history.push({
              type: 'result',
              content: result,
              timestamp: new Date()
            });

            return {
              success: true,
              message: result,
              source: 'vllm',
              intent: {
                type: parsedJson.type,
                params: parsedJson.params
              }
            };
          }
        }
      } catch (error) {
        console.warn('解析VLLm响应时出错:', error.message);
      }

      return null;
    } catch (error) {
      console.warn('调用VLLm时出错:', error.message);
      return null;
    }
  }

  /**
   * 保存历史记录
   */
  async saveHistory() {
    try {
      // 获取当前历史记录
      const history = this.mcpCore.getContext().history;

      // 如果超出最大记录数，则截取
      const trimmedHistory = history.slice(-this.config.maxHistoryItems);

      // 保存到文件
      await fs.writeFile(
        this.config.historyPath,
        JSON.stringify({
          timestamp: new Date(),
          history: trimmedHistory,
          variables: this.mcpCore.getContext().variables
        }, null, 2)
      );
    } catch (error) {
      throw new Error(`保存历史记录失败: ${error.message}`);
    }
  }

  /**
   * 加载历史记录
   */
  async loadHistory() {
    try {
      // 检查历史记录文件是否存在
      try {
        await fs.access(this.config.historyPath);
      } catch (error) {
        // 文件不存在，返回
        return;
      }

      // 读取历史记录文件
      const data = await fs.readFile(this.config.historyPath, 'utf8');
      const historyData = JSON.parse(data);

      // 检查历史记录是否过期
      const timestamp = new Date(historyData.timestamp);
      const now = new Date();
      const diff = now - timestamp;

      if (diff <= this.config.contextTTL) {
        // 历史记录未过期，加载到上下文
        this.mcpCore.getContext().history = historyData.history || [];
        this.mcpCore.getContext().variables = historyData.variables || {};
      }
    } catch (error) {
      throw new Error(`加载历史记录失败: ${error.message}`);
    }
  }

  /**
   * 清除历史记录
   */
  clearHistory() {
    this.mcpCore.clearHistory();
  }

  /**
   * 获取上下文
   * @returns {Object} 当前上下文
   */
  getContext() {
    return this.mcpCore.getContext();
  }

  /**
   * 获取页面状态
   * @returns {Promise<Object>} 页面状态信息
   */
  async getPageInfo() {
    try {
      const url = await this.page.url();
      const title = await this.page.title();

      // 获取当前页面上所有可点击元素
      const clickableElements = await this.page.evaluate(() => {
        const elements = Array.from(document.querySelectorAll('a, button, [role="button"], input[type="submit"]'));
        return elements.map(el => {
          const text = el.textContent || '';
          const tag = el.tagName;
          const id = el.id || '';
          const classes = Array.from(el.classList).join(' ');
          return { text: text.trim(), tag, id, classes };
        }).filter(el => el.text);
      });

      // 获取所有输入框
      const inputFields = await this.page.evaluate(() => {
        const elements = Array.from(document.querySelectorAll('input, textarea, [contenteditable="true"]'));
        return elements.map(el => {
          const tag = el.tagName;
          const type = el.type || '';
          const id = el.id || '';
          const name = el.name || '';
          const placeholder = el.placeholder || '';
          return { tag, type, id, name, placeholder };
        });
      });

      return {
        url,
        title,
        clickableElements,
        inputFields
      };
    } catch (error) {
      console.error('获取页面信息时出错:', error);
      return {
        error: error.message
      };
    }
  }
}

module.exports = MCPIntegrator;