/**
 * use-local-rules.js - 使用本地规则模式的MCP测试脚本
 */

const readline = require('readline');
const MCPIntegrator = require('./mcp-integrator');

// 使用简化配置，禁用VLLM
const config = {
  vllm: {
    enabled: false
  },
  browser: {
    headless: false,
    defaultViewport: {
      width: 1280,
      height: 800
    }
  },
  commands: {
    debug: true
  }
};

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
  console.log('🤖 Puppeteer MCP 自然语言处理器 - 本地规则版');
  console.log('='.repeat(60));
  console.log('此版本使用本地规则进行命令处理，不依赖外部API');
  console.log('您可以使用以下命令格式:');
  console.log('- "打开 baidu.com"');
  console.log('- "点击 搜索框"');
  console.log('- "在搜索框中输入 人工智能"');
  console.log('- "点击 百度一下"');
  console.log('- "截图"');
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