const puppeteer = require('puppeteer');
const readline = require('readline');

let browser;
let page;

// Initialize Puppeteer browser
async function initBrowser() {
  console.log('Initializing browser...');
  browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null
  });
  page = await browser.newPage();
  console.log('Browser initialized successfully');
  return page;
}

// Command processor
async function processCommand(command) {
  try {
    const cmd = command.toLowerCase().trim();

    if (cmd.startsWith('goto') || cmd.startsWith('navigate')) {
      const url = command.split(' ')[1];
      await page.goto(url, { waitUntil: 'networkidle2' });
      return `Navigated to ${url}`;
    }
    else if (cmd.startsWith('click')) {
      const selector = command.substring(6).trim();
      await page.click(selector);
      return `Clicked on ${selector}`;
    }
    else if (cmd.startsWith('type') || cmd.startsWith('fill')) {
      const parts = command.split(' ');
      const selector = parts[1];
      const text = parts.slice(2).join(' ');
      await page.type(selector, text);
      return `Typed "${text}" into ${selector}`;
    }
    else if (cmd.startsWith('screenshot')) {
      const filename = cmd.split(' ')[1] || `screenshot-${Date.now()}.png`;
      await page.screenshot({ path: filename });
      return `Screenshot saved as ${filename}`;
    }
    else if (cmd === 'back') {
      await page.goBack();
      return 'Navigated back';
    }
    else if (cmd === 'forward') {
      await page.goForward();
      return 'Navigated forward';
    }
    else if (cmd === 'refresh' || cmd === 'reload') {
      await page.reload();
      return 'Page reloaded';
    }
    else if (cmd.startsWith('wait')) {
      const time = parseInt(cmd.split(' ')[1]) || 1000;
      await page.waitForTimeout(time);
      return `Waited for ${time}ms`;
    }
    else if (cmd.startsWith('evaluate')) {
      const script = command.substring(9).trim();
      const result = await page.evaluate(script);
      return `Evaluated script. Result: ${result}`;
    }
    else if (cmd === 'help') {
      return `
Available commands:
- goto/navigate [url]: Navigate to a URL
- click [selector]: Click on an element
- type/fill [selector] [text]: Type text into an input field
- screenshot [filename]: Take a screenshot
- back: Navigate back
- forward: Navigate forward
- refresh/reload: Reload the page
- wait [ms]: Wait for a specified time in milliseconds
- evaluate [script]: Execute JavaScript in the browser
- exit/quit: Close the application
      `;
    }
    else {
      return `Unknown command: ${command}. Type 'help' for available commands.`;
    }
  } catch (error) {
    return `Error: ${error.message}`;
  }
}

// Start the CLI
async function startCLI() {
  await initBrowser();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('='.repeat(50));
  console.log('PuppeteerMCP CLI started. Type "help" for available commands or "exit" to quit.');
  console.log('='.repeat(50));

  rl.setPrompt('> ');
  rl.prompt();

  rl.on('line', async (input) => {
    if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
      console.log('Closing browser and exiting...');
      if (browser) await browser.close();
      rl.close();
      process.exit(0);
      return;
    }

    try {
      const result = await processCommand(input);
      console.log(result);
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }

    rl.prompt();
  });

  // Handle Ctrl+C
  rl.on('SIGINT', async () => {
    console.log('\nClosing browser and exiting...');
    if (browser) await browser.close();
    rl.close();
    process.exit(0);
  });
}

// Start the application
startCLI().catch(error => {
  console.error('Failed to start:', error);
  process.exit(1);
});