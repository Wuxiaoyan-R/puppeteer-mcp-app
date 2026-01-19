const puppeteer = require('puppeteer');
const readline = require('readline');
const axios = require('axios'); // 用于API调用
const config = require('./config'); // 导入配置文件

let browser;
let page;

// 初始化浏览器
async function initBrowser() {
  console.log('正在初始化浏览器...');
  browser = await puppeteer.launch({
    headless: config.browser.headless,
    defaultViewport: {
      width: config.browser.width,
      height: config.browser.height
    }
  });
  page = await browser.newPage();
  console.log('浏览器初始化成功');
  return page;
}

// 调用VLLm进行自然语言理解
async function callVLLM(userInput) {
  if (!config.vllm.enabled) {
    return null;
  }

  try {
    const response = await axios.post(config.vllm.apiUrl, {
      prompt: `将以下用户命令转换为浏览器自动化指令，格式为JSON：\n命令: ${userInput}\n输出格式示例：{"action": "navigate|click|type|wait|screenshot", "params": {"url": "...", "selector": "...", "text": "..."}}`,
      max_tokens: config.vllm.maxTokens,
      temperature: config.vllm.temperature
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': config.vllm.apiKey ? `Bearer ${config.vllm.apiKey}` : ''
      }
    });

    // 解析响应
    const result = response.data.choices[0].text.trim();
    try {
      return JSON.parse(result);
    } catch (e) {
      console.log('VLLm响应无法解析为JSON，尝试使用本地规则解析');
      return null;
    }
  } catch (error) {
    console.error('VLLm API调用失败:', error.message);
    return null; // 失败时返回null，回退到本地规则
  }
}

// 增强的自然语言命令处理
async function processNLCommand(command) {
  try {
    const cmd = command.toLowerCase().trim();

    // 首先尝试调用VLLm进行理解
    const vllmResult = await callVLLM(command);
    if (vllmResult && vllmResult.action) {
      // 使用VLLm的解析结果执行动作
      switch(vllmResult.action) {
        case 'navigate':
          await page.goto(vllmResult.params.url, { waitUntil: 'networkidle2' });
          return `已导航至 ${vllmResult.params.url}`;

        case 'click':
          await page.click(vllmResult.params.selector);
          return `已点击 ${vllmResult.params.selector}`;

        case 'type':
          await page.type(vllmResult.params.selector, vllmResult.params.text);
          return `已在 ${vllmResult.params.selector} 中输入 ${vllmResult.params.text}`;

        case 'wait':
          await page.waitForTimeout(vllmResult.params.time || 1000);
          return `已等待 ${vllmResult.params.time || 1000}ms`;

        case 'screenshot':
          const filename = vllmResult.params.filename || `screenshot-${Date.now()}.png`;
          await page.screenshot({ path: filename });
          return `截图已保存为 ${filename}`;

        case 'login':
          // 处理登录流程
          try {
            const { username, password } = vllmResult.params;
            // 尝试查找用户名输入框
            await page.type('input[type="text"], input[name="username"], input[name="account"], input[placeholder*="账号"], input[placeholder*="用户名"], input[id*="username"], input[id*="account"]', username);
            // 尝试查找密码输入框
            await page.type('input[type="password"], input[name="password"], input[placeholder*="密码"], input[id*="password"]', password);

            // 尝试点击登录按钮
            try {
              await page.click('button[type="submit"], input[type="submit"], button:contains("登录"), button:contains("Login")');
              return `已输入账号 ${username} 和密码，并点击登录按钮`;
            } catch (e) {
              return `已输入账号 ${username} 和密码，但未找到登录按钮`;
            }
          } catch (e) {
            return `登录失败: ${e.message}`;
          }
      }
    }

    // 中文命令处理 - 登录流程
    if (cmd.match(/输入.*(账号|用户名|帐号|账户).*密码/i) ||
        cmd.match(/login with username and password/i)) {
      // 尝试提取账号和密码
      let username = '';
      let password = '';

      // 尝试使用正则匹配
      const usernameMatch = command.match(/(账号|用户名|帐号|账户|username)[是为:：\s]+([^\s,，]+)/i);
      const passwordMatch = command.match(/(密码|口令|password)[是为:：\s]+([^\s,，]+)/i);

      if (usernameMatch) username = usernameMatch[2];
      if (passwordMatch) password = passwordMatch[2];

      // 如果没有提取到，尝试简单分割
      if (!username || !password) {
        const parts = command.split(/[,，和与]/);
        for (const part of parts) {
          if (part.includes('账号') || part.includes('用户名') || part.includes('username')) {
            username = part.replace(/[^=:：\s]*[=:：\s]/, '').trim();
          } else if (part.includes('密码') || part.includes('password')) {
            password = part.replace(/[^=:：\s]*[=:：\s]/, '').trim();
          }
        }
      }

      if (username && password) {
        try {
          // 尝试查找用户名输入框
          await page.type('input[type="text"], input[name="username"], input[name="account"], input[placeholder*="账号"], input[placeholder*="用户名"], input[id*="username"], input[id*="account"]', username);
          // 尝试查找密码输入框
          await page.type('input[type="password"], input[name="password"], input[placeholder*="密码"], input[id*="password"]', password);

          return `已输入账号 ${username} 和密码`;
        } catch (e) {
          return `找不到账号或密码输入框: ${e.message}`;
        }
      } else {
        return `无法识别账号和密码，请使用格式：输入账号xxx密码yyy`;
      }
    }

    // 点击登录按钮
    if (cmd.match(/点击.*登[录陆]/i) || cmd.match(/click.*login/i)) {
      try {
        // 尝试多种方式查找登录按钮
        const buttonSelectors = [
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
        ];

        let clicked = false;
        for (const selector of buttonSelectors) {
          try {
            await page.click(selector);
            clicked = true;
            break;
          } catch (e) {
            // 继续尝试下一个选择器
          }
        }

        if (!clicked) {
          // 尝试通过XPath查找包含"登录"文本的元素
          const loginButtons = await page.$x('//*[contains(text(), "登录") or contains(text(), "登陆") or contains(text(), "Login")]');
          if (loginButtons.length > 0) {
            await loginButtons[0].click();
            clicked = true;
          }
        }

        if (clicked) {
          return `已点击登录按钮`;
        } else {
          return `找不到登录按钮`;
        }
      } catch (e) {
        return `点击登录按钮失败: ${e.message}`;
      }
    }

    // 其他中文命令
    if (cmd.match(/^(访问|打开|浏览|转到|进入)\s+(.+)$/i)) {
      const url = cmd.replace(/^(访问|打开|浏览|转到|进入)\s+/i, '').trim();
      let fullUrl = url;
      if (!url.startsWith('http')) {
        fullUrl = 'https://' + url;
      }
      await page.goto(fullUrl, { waitUntil: 'networkidle2' });
      return `已导航至 ${fullUrl}`;
    }
    else if (cmd.match(/^(点击|按下|选择)\s+(.+)$/i)) {
      const target = cmd.replace(/^(点击|按下|选择)\s+/i, '').trim();

      try {
        // 尝试多种方式查找元素
        const elementHandle = await page.$x(`//*[contains(text(), '${target}')]`);
        if (elementHandle.length > 0) {
          await elementHandle[0].click();
          return `已点击包含文本"${target}"的元素`;
        }

        if (target.startsWith('#') || target.startsWith('.')) {
          await page.click(target);
          return `已点击选择器 "${target}"`;
        }

        const buttonHandle = await page.$x(`//button[contains(text(), '${target}')]`);
        if (buttonHandle.length > 0) {
          await buttonHandle[0].click();
          return `已点击按钮 "${target}"`;
        }

        const linkHandle = await page.$x(`//a[contains(text(), '${target}')]`);
        if (linkHandle.length > 0) {
          await linkHandle[0].click();
          return `已点击链接 "${target}"`;
        }

        throw new Error(`找不到匹配"${target}"的元素`);
      } catch (error) {
        return `点击"${target}"时出错: ${error.message}`;
      }
    }
    else if (cmd.match(/^在.*输入\s+(.+)$/i) || cmd.match(/^填写.*为\s+(.+)$/i)) {
      const inputMatch = cmd.match(/^在\s*([^\s]+)\s*输入\s+(.+)$/i) || cmd.match(/^填写\s*([^\s]+)\s*为\s+(.+)$/i);
      if (inputMatch) {
        const target = inputMatch[1];
        const text = inputMatch[2];

        try {
          // 尝试多种方式查找输入框
          if (target.startsWith('#') || target.startsWith('.')) {
            await page.type(target, text);
            return `已在 ${target} 中输入 ${text}`;
          }

          // 尝试通过placeholder查找
          const inputByPlaceholder = await page.$(`input[placeholder*="${target}" i]`);
          if (inputByPlaceholder) {
            await inputByPlaceholder.type(text);
            return `已在包含占位符"${target}"的输入框中输入 ${text}`;
          }

          // 尝试通过label查找
          const inputByLabel = await page.$x(`//label[contains(text(), "${target}")]/following::input`);
          if (inputByLabel.length > 0) {
            await inputByLabel[0].type(text);
            return `已在标签为"${target}"的输入框中输入 ${text}`;
          }

          throw new Error(`找不到匹配"${target}"的输入框`);
        } catch (error) {
          return `在"${target}"中输入时出错: ${error.message}`;
        }
      }
    }

    // 其他英文命令保持原样...
    // Navigate to a website
    if (cmd.match(/^(go to|open|navigate to|visit)\s+(.+)$/i)) {
      const url = cmd.replace(/^(go to|open|navigate to|visit)\s+/i, '').trim();
      let fullUrl = url;
      if (!url.startsWith('http')) {
        fullUrl = 'https://' + url;
      }
      await page.goto(fullUrl, { waitUntil: 'networkidle2' });
      return `Navigated to ${fullUrl}`;
    }
    // Click on something
    else if (cmd.match(/^(click|tap|press)\s+(.+)$/i)) {
      const target = cmd.replace(/^(click|tap|press)\s+/i, '').trim();

      // 尝试不同的策略查找元素
      try {
        // 首先尝试文本内容
        const elementHandle = await page.$x(`//*[contains(text(), '${target}')]`);
        if (elementHandle.length > 0) {
          await elementHandle[0].click();
          return `Clicked on element containing text "${target}"`;
        }

        // 尝试常见选择器
        if (target.startsWith('#') || target.startsWith('.')) {
          await page.click(target);
          return `Clicked on selector "${target}"`;
        }

        // 尝试按钮文本
        const buttonHandle = await page.$x(`//button[contains(text(), '${target}')]`);
        if (buttonHandle.length > 0) {
          await buttonHandle[0].click();
          return `Clicked on button "${target}"`;
        }

        // 尝试链接文本
        const linkHandle = await page.$x(`//a[contains(text(), '${target}')]`);
        if (linkHandle.length > 0) {
          await linkHandle[0].click();
          return `Clicked on link "${target}"`;
        }

        throw new Error(`Couldn't find element matching "${target}"`);
      } catch (error) {
        return `Error clicking on "${target}": ${error.message}`;
      }
    }
    // Type text
    else if (cmd.match(/^(type|enter|input)\s+(.+?)\s+(in|into|on)\s+(.+)$/i)) {
      const match = cmd.match(/^(type|enter|input)\s+(.+?)\s+(in|into|on)\s+(.+)$/i);
      const text = match[2];
      const target = match[4];

      try {
        // Try by selector
        if (target.startsWith('#') || target.startsWith('.')) {
          await page.type(target, text);
          return `Typed "${text}" into ${target}`;
        }

        // Try by placeholder
        const inputByPlaceholder = await page.$(`input[placeholder*="${target}" i]`);
        if (inputByPlaceholder) {
          await inputByPlaceholder.type(text);
          return `Typed "${text}" into input with placeholder containing "${target}"`;
        }

        // Try by label
        const inputByLabel = await page.$x(`//label[contains(text(), "${target}")]/following::input`);
        if (inputByLabel.length > 0) {
          await inputByLabel[0].type(text);
          return `Typed "${text}" into input with label "${target}"`;
        }

        throw new Error(`Couldn't find input matching "${target}"`);
      } catch (error) {
        return `Error typing into "${target}": ${error.message}`;
      }
    }
    // Take a screenshot
    else if (cmd.match(/^(take\s+)?(a\s+)?(screenshot|screen\s+shot|capture|snap(shot)?)(\s+of)?(\s+the\s+page)?$/i) ||
             cmd.match(/^(拍照|截图|截屏)/i)) {
      const filename = `screenshot-${Date.now()}.png`;
      await page.screenshot({ path: filename });
      return `Screenshot saved as ${filename}`;
    }
    // 中文帮助命令
    else if (cmd === 'help' || cmd === '帮助' || cmd === '说明') {
      return `
自然语言命令示例:
- "打开 example.com"
- "访问 百度"
- "点击 登录按钮"
- "输入账号admin密码123456"
- "点击登录"
- "截图"
- "返回"
- "等待 5 秒"
- "向下滚动"
- "搜索 puppeteer自动化"
- "退出"
      `;
    }
    else {
      return `抱歉，我不理解 "${command}"。请换一种说法或输入 "帮助" 查看示例。`;
    }
  } catch (error) {
    return `错误: ${error.message}`;
  }
}

// 启动CLI
async function startNLPCLI() {
  await initBrowser();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('='.repeat(50));
  console.log('PuppeteerMCP 自然语言模式');
  console.log('使用自然语言控制浏览器。输入"帮助"查看示例，输入"退出"关闭程序。');
  console.log('='.repeat(50));

  rl.setPrompt(config.cli.prompt);
  rl.prompt();

  rl.on('line', async (input) => {
    if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit' ||
        input === '退出' || input === '关闭') {
      console.log('正在关闭浏览器并退出...');
      if (browser) await browser.close();
      rl.close();
      process.exit(0);
      return;
    }

    try {
      const result = await processNLCommand(input);
      console.log(result);
    } catch (error) {
      console.error(`错误: ${error.message}`);
    }

    rl.prompt();
  });

  // 处理Ctrl+C
  rl.on('SIGINT', async () => {
    console.log('\n正在关闭浏览器并退出...');
    if (browser) await browser.close();
    rl.close();
    process.exit(0);
  });
}

// 启动应用
startNLPCLI().catch(error => {
  console.error('启动失败:', error);
  process.exit(1);
});