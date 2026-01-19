/**
 * command-handler.js - 处理和执行自然语言解析后的命令
 */

/**
 * 执行已解析的命令
 * @param {Object} commandData - 解析后的命令数据，包含意图和参数
 * @param {Object} context - 上下文对象，包含浏览器和页面实例
 */
async function executeCommand(commandData, context) {
  const { intent, parameters } = commandData;
  const { browser, page } = context;

  switch (intent) {
    case 'help':
      displayHelp();
      break;

    case 'status':
      displayStatus(context);
      break;

    case 'navigate':
      await navigateTo(page, parameters.url);
      break;

    case 'click':
      await clickElement(page, parameters.selector);
      break;

    case 'fill':
      await fillForm(page, parameters.selector, parameters.value);
      break;

    case 'screenshot':
      await takeScreenshot(page, parameters.filename);
      break;

    case 'scroll':
      await scrollPage(page, parameters.direction, parameters.amount);
      break;

    case 'back':
      await page.goBack();
      console.log('已返回上一页');
      break;

    case 'forward':
      await page.goForward();
      console.log('已前进到下一页');
      break;

    case 'reload':
      await page.reload();
      console.log('页面已刷新');
      break;

    case 'exit':
      console.log('正在退出程序...');
      break;

    default:
      console.log(`未知意图: ${intent}`);
  }
}

/**
 * 显示帮助信息
 */
function displayHelp() {
  console.log(`
可用命令示例:
  - 导航: "前往 https://example.com" 或 "打开百度"
  - 点击: "点击登录按钮" 或 "点击包含文本'提交'的按钮"
  - 填写表单: "在用户名输入框中输入admin" 或 "填写密码为123456"
  - 截图: "截图保存为首页" 或 "截取屏幕"
  - 滚动: "向下滚动" 或 "滚动到底部"
  - 导航控制: "返回上一页"、"前进到下一页"、"刷新页面"
  - 状态: "显示当前状态" 或 "状态"
  - 退出: "退出" 或 "关闭浏览器"
`);
}

/**
 * 显示当前状态
 * @param {Object} context - 上下文对象
 */
async function displayStatus(context) {
  const { browser, page } = context;

  if (!browser || !page) {
    console.log('浏览器未初始化');
    return;
  }

  const url = await page.url();
  const title = await page.title();
  const pages = await browser.pages();

  console.log(`
当前状态:
  - URL: ${url}
  - 页面标题: ${title}
  - 打开的页面数: ${pages.length}
`);
}

/**
 * 导航到指定URL
 * @param {Object} page - 页面实例
 * @param {string} url - 要导航到的URL
 */
async function navigateTo(page, url) {
  if (!url) {
    console.log('未提供URL');
    return;
  }

  // 确保URL有协议前缀
  let fullUrl = url;
  if (!/^https?:\/\//i.test(url)) {
    // 如果看起来像域名，添加https://
    if (/\w+\.\w+/.test(url)) {
      fullUrl = 'https://' + url;
    } else {
      // 否则假定为搜索查询
      fullUrl = 'https://www.google.com/search?q=' + encodeURIComponent(url);
    }
  }

  try {
    await page.goto(fullUrl, { waitUntil: 'domcontentloaded' });
    console.log(`已导航到: ${fullUrl}`);
  } catch (error) {
    console.error(`导航失败: ${error.message}`);
  }
}

/**
 * 点击元素
 * @param {Object} page - 页面实例
 * @param {string} selector - 元素选择器或描述
 */
async function clickElement(page, selector) {
  if (!selector) {
    console.log('未提供选择器');
    return;
  }

  try {
    // 尝试直接通过CSS选择器点击
    await page.waitForSelector(selector, { timeout: 5000 })
      .then(() => page.click(selector))
      .then(() => {
        console.log(`已点击元素: ${selector}`);
      })
      .catch(async () => {
        // 如果失败，尝试通过文本内容查找
        console.log(`未找到选择器，尝试通过文本查找: ${selector}`);

        // 通过文本内容查找元素
        await page.evaluate((text) => {
          const elements = Array.from(document.querySelectorAll('a, button, [role="button"], input[type="submit"]'));
          const element = elements.find(el =>
            el.innerText && el.innerText.toLowerCase().includes(text.toLowerCase()) ||
            el.value && el.value.toLowerCase().includes(text.toLowerCase())
          );

          if (element) {
            element.click();
            return true;
          }
          return false;
        }, selector).then(clicked => {
          if (clicked) {
            console.log(`已点击包含文本"${selector}"的元素`);
          } else {
            throw new Error('找不到匹配的元素');
          }
        });
      });
  } catch (error) {
    console.error(`点击失败: ${error.message}`);
  }
}

/**
 * 填写表单
 * @param {Object} page - 页面实例
 * @param {string} selector - 元素选择器或描述
 * @param {string} value - 要填写的值
 */
async function fillForm(page, selector, value) {
  if (!selector || !value) {
    console.log('未提供选择器或值');
    return;
  }

  try {
    // 尝试直接通过CSS选择器填写
    await page.waitForSelector(selector, { timeout: 5000 })
      .then(() => page.type(selector, value))
      .then(() => {
        console.log(`已在 ${selector} 中输入: ${value}`);
      })
      .catch(async () => {
        // 如果失败，尝试通过属性或标签文本查找
        console.log(`未找到选择器，尝试通过描述查找: ${selector}`);

        // 通过标签、占位符或邻近文本查找
        await page.evaluate((selectorText, inputValue) => {
          // 查找所有可输入的元素
          const inputs = Array.from(document.querySelectorAll('input, textarea, [contenteditable="true"]'));

          // 根据各种属性查找匹配的输入框
          const input = inputs.find(el => {
            // 检查placeholder
            if (el.placeholder && el.placeholder.toLowerCase().includes(selectorText.toLowerCase())) {
              return true;
            }

            // 检查name或id
            if ((el.name && el.name.toLowerCase().includes(selectorText.toLowerCase())) ||
                (el.id && el.id.toLowerCase().includes(selectorText.toLowerCase()))) {
              return true;
            }

            // 检查邻近的label
            const labels = document.querySelectorAll('label');
            for (const label of labels) {
              if (label.innerText.toLowerCase().includes(selectorText.toLowerCase())) {
                if (label.htmlFor && el.id === label.htmlFor) {
                  return true;
                }
              }
            }

            return false;
          });

          if (input) {
            // 清除现有内容
            input.value = '';
            input.focus();

            // 设置新值
            input.value = inputValue;

            // 触发输入事件
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));

            return true;
          }
          return false;
        }, selector, value).then(filled => {
          if (filled) {
            console.log(`已在匹配"${selector}"的输入框中填写: ${value}`);
          } else {
            throw new Error('找不到匹配的输入框');
          }
        });
      });
  } catch (error) {
    console.error(`填写表单失败: ${error.message}`);
  }
}

/**
 * 截取屏幕截图
 * @param {Object} page - 页面实例
 * @param {string} filename - 文件名
 */
async function takeScreenshot(page, filename = 'screenshot') {
  try {
    // 确保文件名有.png扩展名
    const fullFilename = filename.endsWith('.png') ? filename : `${filename}.png`;

    await page.screenshot({ path: fullFilename, fullPage: true });
    console.log(`已保存截图: ${fullFilename}`);
  } catch (error) {
    console.error(`截图失败: ${error.message}`);
  }
}

/**
 * 滚动页面
 * @param {Object} page - 页面实例
 * @param {string} direction - 滚动方向 (up/down)
 * @param {number|string} amount - 滚动量或特殊值 (top/bottom)
 */
async function scrollPage(page, direction = 'down', amount = '100') {
  try {
    let scrollScript;

    // 处理特殊值
    if (amount === 'top' || amount === '顶部') {
      scrollScript = 'window.scrollTo(0, 0);';
    } else if (amount === 'bottom' || amount === '底部') {
      scrollScript = 'window.scrollTo(0, document.body.scrollHeight);';
    } else {
      // 转换为数字，默认为100
      const pixels = parseInt(amount, 10) || 100;

      // 根据方向设置正负值
      const scrollValue = direction.toLowerCase() === 'up' ? -pixels : pixels;
      scrollScript = `window.scrollBy(0, ${scrollValue});`;
    }

    await page.evaluate(scrollScript);
    console.log(`已${direction === 'up' ? '向上' : '向下'}滚动页面 ${amount}`);
  } catch (error) {
    console.error(`滚动失败: ${error.message}`);
  }
}

module.exports = {
  executeCommand
};