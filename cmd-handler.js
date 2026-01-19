/**
 * MCP命令处理器 - 处理和执行已分析的命令
 */

/**
 * 创建一个新的Puppeteer页面实例
 * @param {object} browser - Puppeteer浏览器实例
 * @returns {Promise<object>} - 包含page和其他状态信息的上下文对象
 */
async function createContext(browser) {
  const page = await browser.newPage();

  // 设置浏览器窗口大小
  await page.setViewport({
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
  });

  // 初始化上下文对象
  return {
    page,
    browser,
    commandHistory: [],
    currentUrl: 'about:blank',
    lastAction: null
  };
}

/**
 * 更新上下文对象
 * @param {object} context - 当前上下文
 * @param {string} action - 执行的操作
 * @param {string} command - 原始命令
 */
function updateContext(context, action, command) {
  // 更新当前URL
  if (context.page) {
    context.currentUrl = context.page.url();
  }

  // 更新最后操作
  context.lastAction = action;

  // 添加到命令历史
  context.commandHistory.push({
    timestamp: new Date(),
    command,
    action
  });

  // 只保留最近的20条命令
  if (context.commandHistory.length > 20) {
    context.commandHistory.shift();
  }

  return context;
}

/**
 * 导航到指定URL
 */
async function navigate(params, context) {
  const { page } = context;
  let { url } = params;

  // 确保URL格式正确
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    return {
      success: true,
      message: `已导航到 ${url}`,
      data: { url }
    };
  } catch (error) {
    return {
      success: false,
      message: `导航失败: ${error.message}`,
      data: { url }
    };
  }
}

/**
 * 点击元素
 */
async function click(params, context) {
  const { page } = context;
  const { selector, text } = params;

  try {
    if (selector) {
      await page.click(selector);
      return {
        success: true,
        message: `已点击元素 ${selector}`,
        data: { selector }
      };
    } else if (text) {
      // 通过文本内容找到元素并点击
      const element = await page.$x(`//*[contains(text(), '${text}')]`);
      if (element.length > 0) {
        await element[0].click();
        return {
          success: true,
          message: `已点击包含文本 "${text}" 的元素`,
          data: { text }
        };
      } else {
        return {
          success: false,
          message: `找不到包含文本 "${text}" 的元素`,
          data: { text }
        };
      }
    } else {
      return {
        success: false,
        message: '未指定点击目标',
        data: { params }
      };
    }
  } catch (error) {
    return {
      success: false,
      message: `点击失败: ${error.message}`,
      data: params
    };
  }
}

/**
 * 填写表单
 */
async function fill(params, context) {
  const { page } = context;
  const { selector, value } = params;

  try {
    await page.type(selector, value);
    return {
      success: true,
      message: `已在 ${selector} 输入文本`,
      data: { selector, value }
    };
  } catch (error) {
    return {
      success: false,
      message: `填写表单失败: ${error.message}`,
      data: { selector, value }
    };
  }
}

/**
 * 截取屏幕截图
 */
async function screenshot(params, context) {
  const { page } = context;
  const { path = 'screenshot.png', fullPage = false, selector } = params;

  try {
    if (selector) {
      const element = await page.$(selector);
      if (element) {
        await element.screenshot({ path });
      } else {
        return {
          success: false,
          message: `找不到元素 ${selector}`,
          data: { selector, path }
        };
      }
    } else {
      await page.screenshot({ path, fullPage });
    }

    return {
      success: true,
      message: `已保存截图到 ${path}`,
      data: { path, fullPage, selector }
    };
  } catch (error) {
    return {
      success: false,
      message: `截图失败: ${error.message}`,
      data: { path, fullPage, selector }
    };
  }
}

/**
 * 滚动页面
 */
async function scroll(params, context) {
  const { page } = context;
  const { direction = 'down', amount = 'normal' } = params;

  try {
    // 计算滚动距离
    const scrollDistance = amount === 'large' ? 800 : 400;

    // 根据方向执行滚动
    if (direction === 'down') {
      await page.evaluate((scrollDistance) => {
        window.scrollBy(0, scrollDistance);
      }, scrollDistance);
    } else if (direction === 'up') {
      await page.evaluate((scrollDistance) => {
        window.scrollBy(0, -scrollDistance);
      }, scrollDistance);
    }

    return {
      success: true,
      message: `已向${direction === 'down' ? '下' : '上'}滚动页面`,
      data: { direction, amount }
    };
  } catch (error) {
    return {
      success: false,
      message: `滚动失败: ${error.message}`,
      data: { direction, amount }
    };
  }
}

/**
 * 页面返回
 */
async function back(params, context) {
  const { page } = context;

  try {
    await page.goBack();
    return {
      success: true,
      message: '已返回上一页'
    };
  } catch (error) {
    return {
      success: false,
      message: `返回失败: ${error.message}`
    };
  }
}

/**
 * 页面前进
 */
async function forward(params, context) {
  const { page } = context;

  try {
    await page.goForward();
    return {
      success: true,
      message: '已前进到下一页'
    };
  } catch (error) {
    return {
      success: false,
      message: `前进失败: ${error.message}`
    };
  }
}

/**
 * 刷新页面
 */
async function reload(params, context) {
  const { page } = context;

  try {
    await page.reload();
    return {
      success: true,
      message: '已刷新页面'
    };
  } catch (error) {
    return {
      success: false,
      message: `刷新失败: ${error.message}`
    };
  }
}

/**
 * 获取当前状态
 */
async function status(params, context) {
  const currentUrl = context.page ? await context.page.url() : 'N/A';
  const { lastAction, commandHistory } = context;

  const message = `
当前URL: ${currentUrl}
最后操作: ${lastAction || '无'}
命令历史: ${commandHistory.length} 条
`;

  return {
    success: true,
    message,
    data: {
      currentUrl,
      lastAction,
      commandHistoryCount: commandHistory.length
    }
  };
}

/**
 * 显示帮助信息
 */
async function help(params, context) {
  const helpText = `
可用命令:
- 打开/访问/导航到 [URL] - 打开指定网页
- 点击/按/选择 [元素/文本] - 点击页面上的元素
- 在 [元素] 输入/填写 [文本] - 在表单字段中输入文本
- 截图/截屏/拍照 [可选:元素] - 截取页面或元素截图
- 滚动/下拉/上拉 [方向/元素] - 滚动页面
- 返回/后退 - 返回上一页
- 前进 - 前进到下一页
- 刷新/重新加载 - 刷新当前页面
- 状态/信息 - 显示当前状态信息
- 帮助/怎么用/help - 显示此帮助信息
- 退出/quit/exit - 退出程序
`;

  return {
    success: true,
    message: helpText
  };
}

// 导出所有处理函数
module.exports = {
  createContext,
  updateContext,
  navigate,
  click,
  fill,
  screenshot,
  scroll,
  back,
  forward,
  reload,
  status,
  help
};