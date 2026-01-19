/**
 * MCP自然语言处理入口文件
 * 集成Message Context Protocol，实现智能对话控制浏览器
 */
const puppeteer = require('puppeteer');
const readline = require('readline');
const config = require('./config');
const MCPIntegrator = require('./mcp-integrator');

let browser;
let page;
let mcpIntegrator;

// 初始化浏览器和MCP系统
async function initialize() {
  console.log('='.repeat(60));
  console.log('正在初始化MCP系统和浏览器...');

  // 启动浏览器
  browser = await puppeteer.launch({
    headless: config.browser.headless,
    defaultViewport: {
      width: config.browser.width,
      height: config.browser.height
    }
  });

  page = await browser.newPage();

  // 设置页面事件监听
  page.on('console', message => {
    if (config.mcp.debug) {
      console.log(`页面控制台输出: ${message.text()}`);
    }
  });

  page.on('pageerror', error => {
    console.error(`页面错误: ${error.message}`);
  });

  // 初始化MCP集成器
  mcpIntegrator = new MCPIntegrator(page);

  console.log('系统初始化完成!');
  console.log('='.repeat(60));

  // 设置默认页面
  await page.goto('about:blank');

  return { browser, page, mcpIntegrator };
}

// 开始命令行界面
async function startCLI() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('欢迎使用MCP增强版浏览器控制系统');
  console.log('您可以用自然语言直接控制浏览器，例如:');
  console.log('- "打开百度"');
  console.log('- "点击登录按钮"');
  console.log('- "输入账号admin密码123456"');
  console.log('- "截图"');
  console.log('输入"退出"或"exit"结束程序');
  console.log('='.repeat(60));

  const prompt = () => {
    process.stdout.write(config.cli.prompt);
  };

  prompt();

  rl.on('line', async (input) => {
    if (!input.trim()) {
      prompt();
      return;
    }

    // 检查退出命令
    if (['exit', 'quit', '退出', '关闭'].includes(input.toLowerCase().trim())) {
      console.log('正在关闭浏览器...');
      if (browser) await browser.close();
      console.log('再见!');
      process.exit(0);
      return;
    }

    try {
      // 使用MCP处理命令
      const result = await mcpIntegrator.processCommand(input);

      // 输出结果
      if (result.success) {
        console.log(`✓ ${result.message}`);

        // 如果处理成功，显示页面信息摘要
        try {
          const pageInfo = await mcpIntegrator.getPageInfo();
          const { url, title } = pageInfo;

          if (url && url !== 'about:blank') {
            console.log(`  页面: ${title} (${url})`);

            // 如果开启了调试模式，显示更多信息
            if (config.mcp.debug) {
              const { clickableElements, inputFields } = pageInfo;

              if (clickableElements && clickableElements.length > 0) {
                console.log(`  页面上有 ${clickableElements.length} 个可点击元素`);
                console.log(`  前3个: ${clickableElements.slice(0, 3).map(e => e.text).join(', ')}`);
              }

              if (inputFields && inputFields.length > 0) {
                console.log(`  页面上有 ${inputFields.length} 个输入框`);
              }
            }
          }
        } catch (e) {
          // 忽略页面信息获取错误
        }
      } else {
        console.log(`✗ ${result.message}`);
      }
    } catch (error) {
      console.error(`处理命令时出错: ${error.message}`);
    }

    prompt();
  });

  // 处理Ctrl+C
  rl.on('SIGINT', async () => {
    console.log('\n正在关闭浏览器...');
    if (browser) await browser.close();
    console.log('再见!');
    process.exit(0);
  });
}

// 主函数
async function main() {
  try {
    await initialize();
    await startCLI();
  } catch (error) {
    console.error('程序启动失败:', error);
    if (browser) await browser.close();
    process.exit(1);
  }
}

// 启动应用
main();
