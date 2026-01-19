/**
 * Puppeteer MCP Application
 *
 * Main entry point for the Puppeteer application integrated with Model Context Protocol.
 * This application sets up a browser automation environment that can be controlled
 * through natural language commands using the MCP protocol.
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const puppeteer = require('puppeteer');
const readline = require('readline');
const mcpIntegrator = require('./mcp-integrator');
const dotenv = require('dotenv');
const { setupMCP } = require('@modelcontextprotocol/sdk');
const PuppeteerIntegrator = require('./mcp-integrator');

// Load environment variables
dotenv.config();

let mainWindow;
let browser;
let page;

// Create the Electron window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Initialize Puppeteer browser
async function initBrowser() {
  browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null
  });
  page = await browser.newPage();
  console.log('Browser initialized');
  return page;
}

// Command processor
async function processCommand(command) {
  console.log(`Processing command: ${command}`);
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

// Command Line Interface
function startCLI() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('PuppeteerMCP CLI started. Type "help" for available commands or "exit" to quit.');

  rl.on('line', async (input) => {
    if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
      console.log('Closing browser and exiting...');
      if (browser) await browser.close();
      rl.close();
      app.quit();
      return;
    }

    const result = await processCommand(input);
    console.log(result);
    rl.prompt();
  });

  rl.prompt();
}

// Initialize the app
app.on('ready', async () => {
  createWindow();
  await initBrowser();
  startCLI();
});

app.on('window-all-closed', async () => {
  if (process.platform !== 'darwin') {
    if (browser) await browser.close();
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Command handler object to process MCP commands
const commandHandler = {
  async processCommand(command) {
    try {
      return await mcpIntegrator.processCommand(command);
    } catch (error) {
      console.error('Error processing command:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
};

/**
 * Initialize the browser and set up the MCP integrator
 */
async function initialize() {
  try {
    console.log('Starting Puppeteer browser...');

    // Launch browser with specified options
    const browser = await puppeteer.launch({
      headless: process.env.PUPPETEER_HEADLESS !== 'false',
      args: process.env.PUPPETEER_ARGS ? process.env.PUPPETEER_ARGS.split(',') : []
    });

    // Create a new page
    const page = await browser.newPage();

    // Set browser context in the MCP integrator
    mcpIntegrator.setBrowserContext(browser, page);

    console.log('Browser initialized successfully');

    // Set up cleanup on exit
    process.on('SIGINT', async () => {
      console.log('Closing browser...');
      await browser.close();
      process.exit();
    });

    // Start with a default page
    const defaultUrl = process.env.DEFAULT_URL || 'https://example.com';
    await page.goto(defaultUrl);
    console.log(`Navigated to default page: ${defaultUrl}`);

    // Expose the command handler to allow MCP SDK to interact with it
    global.commandHandler = commandHandler;

    console.log('MCP Puppeteer application ready to receive commands');
    console.log('Use commands like:');
    console.log('- puppeteer_navigate { "url": "https://example.com" }');
    console.log('- puppeteer_click { "selector": "#submit-button" }');

    return { browser, page };
  } catch (error) {
    console.error('Failed to initialize browser:', error);
    process.exit(1);
  }
}

async function main() {
  try {
    console.log('Starting Puppeteer MCP application...');

    // Setup MCP with the Puppeteer integrator
    const mcp = await setupMCP({
      integrators: [PuppeteerIntegrator],
      debug: process.env.MCP_DEBUG === 'true'
    });

    console.log('MCP setup complete. Application is running...');

    // Keep the process running
    process.on('SIGINT', async () => {
      console.log('Shutting down...');
      await mcp.shutdown();
      process.exit(0);
    });
  } catch (error) {
    console.error('Error starting application:', error);
    process.exit(1);
  }
}

// Start the application if this file is run directly
if (require.main === module) {
  main();
}

module.exports = { initialize, commandHandler };