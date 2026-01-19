/**
 * MCP功能测试脚本
 * 用于测试MCP消息上下文协议的功能
 */
const puppeteer = require('puppeteer');
const MCPIntegrator = require('./mcp-integrator');
const config = require('./config');

// 启用调试模式
config.mcp.debug = true;

// 测试命令序列
const testCommands = [
  '打开百度',
  '在搜索框中输入puppeteer',
  '点击百度一下',
  '截图',
  '返回',
  '在搜索框中输入nodejs',
  '点击搜索按钮',
  '点击第一个搜索结果'
];

// 初始化并执行测试
async function runTest() {
  console.log('='.repeat(60));
  console.log('MCP功能测试开始');
  console.log('='.repeat(60));

  // 启动浏览器
  const browser = await puppeteer.launch({
    headless: config.browser.headless,
    defaultViewport: {
      width: config.browser.width,
      height: config.browser.height
    }
  });

  try {
    // 创建页面
    const page = await browser.newPage();

    // 创建MCP集成器
    const mcpIntegrator = new MCPIntegrator(page);

    // 执行测试命令
    for (let i = 0; i < testCommands.length; i++) {
      const command = testCommands[i];
      console.log(`\n【执行命令 ${i+1}/${testCommands.length}】: ${command}`);

      // 处理命令
      const result = await mcpIntegrator.processCommand(command);

      // 显示结果
      if (result.success) {
        console.log(`✓ ${result.message}`);

        // 显示意图分析
        console.log(`  意图: ${result.intent.type}, 置信度: ${result.intent.confidence || 'N/A'}`);
        console.log(`  参数: ${JSON.stringify(result.intent.params)}`);

        // 获取页面信息
        try {
          const pageInfo = await mcpIntegrator.getPageInfo();
          console.log(`  页面标题: ${pageInfo.title || 'N/A'}`);
          console.log(`  页面URL: ${pageInfo.url || 'N/A'}`);
        } catch (e) {
          console.warn(`  无法获取页面信息: ${e.message}`);
        }
      } else {
        console.log(`✗ ${result.message}`);
        if (result.intent) {
          console.log(`  检测到意图: ${result.intent.type}`);
        }
      }

      // 等待一秒继续
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // 测试上下文
    console.log('\n='.repeat(60));
    console.log('上下文测试');
    console.log('='.repeat(60));

    const context = mcpIntegrator.getContext();
    console.log(`历史记录: ${context.history.length} 条`);
    console.log(`变量数: ${Object.keys(context.variables).length} 个`);
    console.log(`最后执行命令: ${context.lastCommand ? context.lastCommand.type : 'N/A'}`);

    // 尝试引用上下文的命令
    console.log('\n【上下文引用测试】: 再次搜索');
    const result = await mcpIntegrator.processCommand('再次搜索');
    console.log(`✓ ${result.message}`);

  } catch (error) {
    console.error(`测试失败: ${error.message}`);
  } finally {
    // 关闭浏览器
    await browser.close();
    console.log('\n='.repeat(60));
    console.log('测试结束');
    console.log('='.repeat(60));
  }
}

// 执行测试
runTest().catch(console.error);