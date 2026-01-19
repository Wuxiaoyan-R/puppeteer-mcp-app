/**
 * start-openai.js - 使用OpenAI客户端库的MCP启动脚本
 */

const readline = require('readline');
const MCPIntegrator = require('./mcp-integrator');
const config = require('./config');

// 确保VLLM被启用
config.vllm.enabled = true;

// 创建MCP集成器实例
const mcp = new MCPIntegrator();

// 初始化命令行界面
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// 打印欢迎消息
function printWelcome() {
  console.log('='.repeat(60));
  console.log('🤖 Puppeteer MCP 自然语言处理器 - OpenAI增强版');
  console.log('='.repeat(60));
  console.log('此版本使用OpenAI客户端库连接大模型API');
  console.log('使用端点:', config.vllm.endpoint);
  console.log('使用模型:', config.vllm.model);
  console.log('您可以使用更自然的语言来控制浏览器，例如:');
  console.log('- "打开百度首页，然后搜索最新的AI新闻"');
  console.log('- "登录我的账号，用户名admin密码123456"');
  console.log('- "找到页面上的登录按钮并点击"');
  console.log('- "向下滚动直到看到联系我们部分"');
  console.log('- "截图并保存为首页截图"');
  console.log('输入"帮助"查看更多命令，输入"退出"关闭程序');
  console.log('='.repeat(60));
}

// 等待用户输入并处理命令
async function promptUser() {
  rl.question('> ', async (input) => {
    // 检查是否为退出命令
    if (/^(退出|结束|关闭|停止|exit|quit|close|stop)$/i.test(input.trim())) {
      await mcp.close();
      console.log('再见! MCP已关闭。');
      rl.close();
      process.exit(0);
      return;
    }

    try {
      console.log('使用OpenAI客户端处理命令...');
      // 处理用户输入的命令
      const result = await mcp.processCommand(input);

      // 显示处理结果
      if (result.success) {
        console.log(`✅ ${result.message}`);
      } else {
        console.log(`❌ ${result.message}`);
      }
    } catch (error) {
      console.error(`❌ 出错: ${error.message}`);
    }

    // 继续等待下一个命令
    promptUser();
  });
}

// 主函数
async function main() {
  printWelcome();

  try {
    // 初始化MCP和浏览器
    console.log('正在启动浏览器...');
    await mcp.initialize(config.browser);
    console.log('✅ 浏览器已启动，MCP准备就绪');
    console.log('📝 使用OpenAI客户端连接大模型，可能有少许延迟...');

    // 开始接受用户命令
    promptUser();
  } catch (error) {
    console.error(`❌ 启动失败: ${error.message}`);
    rl.close();
    process.exit(1);
  }
}

// 处理程序退出
process.on('SIGINT', async () => {
  console.log('\n正在关闭浏览器...');
  await mcp.close();
  console.log('再见! MCP已关闭。');
  rl.close();
  process.exit(0);
});

// 运行主函数
main().catch(error => {
  console.error(`❌ 程序异常: ${error.message}`);
  process.exit(1);
});