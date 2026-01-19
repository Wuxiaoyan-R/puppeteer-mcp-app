/**
 * MCP处理器模块 - 实现各种命令的具体处理逻辑
 */

/**
 * 创建页面处理器
 * @param {Object} page Puppeteer页面对象
 * @returns {Object} 处理器对象
 */
function createHandlers(page) {
  return {
    /**
     * 处理导航命令
     * @param {Object} params 参数对象
     * @param {Object} context 上下文对象
     * @returns {Promise<string>} 执行结果
     */
    async navigation(params, context) {
      try {
        const { url } = params;
        if (!url) {
          throw new Error('缺少URL参数');
        }

        await page.goto(url, { waitUntil: 'networkidle2' });

        // 更新上下文
        context.pageState.currentUrl = url;
        context.pageState.title = await page.title();

        return `已导航至 ${url}`;
      } catch (error) {
        throw new Error(`导航失败: ${error.message}`);
      }
    },

    /**
     * 处理点击命令
     * @param {Object} params 参数对象
     * @param {Object} context 上下文对象
     * @returns {Promise<string>} 执行结果
     */
    async click(params, context) {
      try {
        const { target } = params;
        if (!target) {
          throw new Error('缺少目标元素参数');
        }

        // 尝试多种方式查找元素
        try {
          // 首先尝试CSS选择器
          if (target.startsWith('#') || target.startsWith('.')) {
            await page.click(target);
            return `已点击选择器 "${target}"`;
          }

          // 尝试XPath - 包含文本的元素
          const elementHandle = await page.$x(`//*[contains(text(), '${target}')]`);
          if (elementHandle.length > 0) {
            await elementHandle[0].click();
            return `已点击包含文本"${target}"的元素`;
          }

          // 尝试按钮
          const buttonHandle = await page.$x(`//button[contains(text(), '${target}')]`);
          if (buttonHandle.length > 0) {
            await buttonHandle[0].click();
            return `已点击按钮 "${target}"`;
          }

          // 尝试链接
          const linkHandle = await page.$x(`//a[contains(text(), '${target}')]`);
          if (linkHandle.length > 0) {
            await linkHandle[0].click();
            return `已点击链接 "${target}"`;
          }

          throw new Error(`找不到匹配"${target}"的元素`);
        } catch (error) {
          throw new Error(`点击失败: ${error.message}`);
        }
      } catch (error) {
        throw new Error(`点击命令失败: ${error.message}`);
      }
    },

    /**
     * 处理输入命令
     * @param {Object} params 参数对象
     * @param {Object} context 上下文对象
     * @returns {Promise<string>} 执行结果
     */
    async input(params, context) {
      try {
        const { field, value } = params;
        if (!field || !value) {
          throw new Error('缺少字段或值参数');
        }

        // 尝试多种方式查找输入框
        try {
          // 尝试CSS选择器
          if (field.startsWith('#') || field.startsWith('.')) {
            await page.type(field, value);
            return `已在 ${field} 中输入文本`;
          }

          // 尝试通过placeholder查找
          const inputByPlaceholder = await page.$(`input[placeholder*="${field}" i]`);
          if (inputByPlaceholder) {
            await inputByPlaceholder.type(value);
            return `已在包含占位符"${field}"的输入框中输入文本`;
          }

          // 尝试通过label查找
          const inputByLabel = await page.$x(`//label[contains(text(), "${field}")]/following::input`);
          if (inputByLabel.length > 0) {
            await inputByLabel[0].type(value);
            return `已在标签为"${field}"的输入框中输入文本`;
          }

          throw new Error(`找不到匹配"${field}"的输入框`);
        } catch (error) {
          throw new Error(`输入失败: ${error.message}`);
        }
      } catch (error) {
        throw new Error(`输入命令失败: ${error.message}`);
      }
    },

    /**
     * 处理登录命令
     * @param {Object} params 参数对象
     * @param {Object} context 上下文对象
     * @returns {Promise<string>} 执行结果
     */
    async login(params, context) {
      try {
        const { username, password } = params;
        if (!username || !password) {
          throw new Error('缺少用户名或密码参数');
        }

        // 尝试找到用户名和密码输入框
        try {
          // 通用选择器
          const usernameSelectors = [
            'input[type="text"]',
            'input[name="username"]',
            'input[name="account"]',
            'input[name="email"]',
            'input[name="user"]',
            'input[placeholder*="账号"]',
            'input[placeholder*="用户名"]',
            'input[placeholder*="邮箱"]',
            'input[placeholder*="username"]',
            'input[placeholder*="account"]',
            'input[placeholder*="email"]',
            'input[id*="username"]',
            'input[id*="account"]',
            'input[id*="email"]'
          ];

          const passwordSelectors = [
            'input[type="password"]',
            'input[name="password"]',
            'input[name="pwd"]',
            'input[placeholder*="密码"]',
            'input[placeholder*="password"]',
            'input[id*="password"]',
            'input[id*="pwd"]'
          ];

          // 尝试用户名输入
          let usernameInput = null;
          for (const selector of usernameSelectors) {
            usernameInput = await page.$(selector);
            if (usernameInput) break;
          }

          // 尝试密码输入
          let passwordInput = null;
          for (const selector of passwordSelectors) {
            passwordInput = await page.$(selector);
            if (passwordInput) break;
          }

          if (!usernameInput) {
            throw new Error('找不到用户名输入框');
          }

          if (!passwordInput) {
            throw new Error('找不到密码输入框');
          }

          // 清空并输入
          await usernameInput.click({ clickCount: 3 }); // 全选
          await usernameInput.type(username);

          await passwordInput.click({ clickCount: 3 }); // 全选
          await passwordInput.type(password);

          // 尝试自动点击登录按钮
          try {
            // 常见的登录按钮选择器
            const loginButtonSelectors = [
              'button[type="submit"]',
              'input[type="submit"]',
              'button:contains("登录")',
              'button:contains("登陆")',
              'button:contains("Login")',
              'a:contains("登录")',
              'a:contains("登陆")',
              'a:contains("Login")',
              'div[class*="login"]',
              'div[class*="submit"]',
              '[aria-label="登录"]',
              '[aria-label="Login"]'
            ];

            let clicked = false;
            for (const selector of loginButtonSelectors) {
              try {
                await page.click(selector);
                clicked = true;
                break;
              } catch (e) {
                // 继续尝试下一个选择器
              }
            }

            if (!clicked) {
              // 尝试XPath查找登录按钮
              const loginButtons = await page.$x('//*[contains(text(), "登录") or contains(text(), "登陆") or contains(text(), "Login")]');
              if (loginButtons.length > 0) {
                await loginButtons[0].click();
                clicked = true;
              }
            }

            if (clicked) {
              // 保存登录状态到上下文
              context.variables.loggedIn = true;
              context.variables.username = username;

              return `已输入账号 ${username} 和密码，并点击登录按钮`;
            } else {
              return `已输入账号 ${username} 和密码，但未找到登录按钮，请手动点击`;
            }
          } catch (e) {
            return `已输入账号 ${username} 和密码，但点击登录按钮失败: ${e.message}`;
          }
        } catch (error) {
          throw new Error(`登录失败: ${error.message}`);
        }
      } catch (error) {
        throw new Error(`登录命令失败: ${error.message}`);
      }
    },

    /**
     * 处理截图命令
     * @param {Object} params 参数对象
     * @param {Object} context 上下文对象
     * @returns {Promise<string>} 执行结果
     */
    async screenshot(params, context) {
      try {
        const { filename } = params;
        const screenshotPath = filename || `screenshot-${Date.now()}.png`;

        await page.screenshot({ path: screenshotPath });

        // 保存到上下文
        if (!context.variables.screenshots) {
          context.variables.screenshots = [];
        }
        context.variables.screenshots.push(screenshotPath);

        return `截图已保存为 ${screenshotPath}`;
      } catch (error) {
        throw new Error(`截图失败: ${error.message}`);
      }
    },

    /**
     * 处理等待命令
     * @param {Object} params 参数对象
     * @param {Object} context 上下文对象
     * @returns {Promise<string>} 执行结果
     */
    async wait(params, context) {
      try {
        const { time } = params;
        const waitTime = time || 1000;

        await page.waitForTimeout(waitTime);

        return `已等待 ${waitTime}ms`;
      } catch (error) {
        throw new Error(`等待失败: ${error.message}`);
      }
    },

    /**
     * 处理未知命令，尝试通过LLM或其他方式解析
     * @param {Object} params 参数对象
     * @param {Object} context 上下文对象
     * @returns {Promise<string>} 执行结果
     */
    async unknown(params, context) {
      // 这里可以添加更高级的处理逻辑，如调用LLM等
      return `未能理解该命令: ${params.rawMessage}`;
    }
  };
}

module.exports = createHandlers;