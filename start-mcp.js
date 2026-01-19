/**
 * MCP启动脚本 - 使用ModelContextProtocol SDK
 *
 * 此脚本启动基于Model Context Protocol的浏览器控制应用程序
 */

const readline = require('readline');
const puppeteer = require('puppeteer');
const config = require('./config');
const { MCPIntegrator } = require('./mcp-integrator');
const mcpClient = require('./mcp-client');

// 主函数
async function main() {
  console.log('初始化Model Context Protocol客户端...');
  await mcpClient.initMCPClient();

  console.log('启动Puppeteer浏览器...');
  const browser = await puppeteer.launch(config.browser);
  const page = await browser.newPage();
  await page.setViewport(config.browser.defaultViewport);

  console.log('初始化MCP集成器...');
  const mcpIntegrator = new MCPIntegrator(browser, page);

  printWelcomeMessage();

  // 启动命令处理循环
  await promptUser(mcpIntegrator);

  // 处理程序退出
  process.on('SIGINT', async () => {
    console.log('\n正在关闭浏览器和清理资源...');
    if (browser) await browser.close();
    process.exit(0);
  });
}

// 打印欢迎信息
function printWelcomeMessage() {
  console.log('======================================================');
  console.log('欢迎使用MCP浏览器控制系统 - Model Context Protocol版本');
  console.log('======================================================');
  console.log('您可以使用自然语言命令控制浏览器，例如:');
  console.log('- "打开网页 https://www.example.com"');
  console.log('- "点击登录按钮"');
  console.log('- "在用户名字段输入admin@example.com"');
  console.log('- "截图并保存为首页"');
  console.log('- "退出"或"exit"结束程序');
  console.log('======================================================');
}

// 处理用户输入
async function promptUser(mcpIntegrator) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const askQuestion = () => {
    return new Promise((resolve) => {
      rl.question('请输入命令: ', (command) => {
        resolve(command);
      });
    });
  };

  while (true) {
    const command = await askQuestion();

    // 检查退出命令
    if (['exit', 'quit', '退出', '结束'].includes(command.toLowerCase())) {
      console.log('正在退出程序...');
      rl.close();
      break;
    }

    try {
      console.log(`分析命令: "${command}"`);

      // 使用MCP客户端分析命令
      const analysis = await mcpClient.analyzeCommand(command);

      if (analysis && analysis.intent) {
        console.log(`识别到意图: ${analysis.intent}`);

        // 处理命令
        const result = await mcpIntegrator.processCommand(analysis);

        if (result.success) {
          console.log(`✓ ${result.message || '命令执行成功'}`);
          if (result.data) {
            console.log('结果数据:', result.data);
          }
        } else {
          console.log(`✗ ${result.message || '命令执行失败'}`);
        }
      } else {
        console.log('无法理解命令，请使用不同的措辞重试。');
      }
    } catch (error) {
      console.error('命令处理错误:', error.message);
    }

    console.log('---'); // 分隔符
  }
}

// 启动应用
main().catch(error => {
  console.error('应用程序出错:', error);
  process.exit(1);
});