require('dotenv').config();
const puppeteer = require('puppeteer');
const { MCPIntegrator } = require('./mcp-integrator');

/**
 * Demo script to showcase MCP Puppeteer Integration
 */
async function runDemo() {
  console.log('Starting MCP Puppeteer Demo...');

  // Launch browser
  const browser = await puppeteer.launch({
    headless: process.env.PUPPETEER_HEADLESS === 'true',
    args: process.env.PUPPETEER_ARGS ? process.env.PUPPETEER_ARGS.split(',') : []
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  // Initialize MCP integrator
  const mcpIntegrator = new MCPIntegrator(page);

  try {
    console.log('\n--- Demo Sequence Starting ---\n');

    // Step 1: Navigate to GitHub
    console.log('Command: Navigate to GitHub');
    const navResult = await mcpIntegrator.processCommand({
      action: 'puppeteer_navigate',
      url: 'https://github.com'
    });
    console.log(`Result: ${navResult.success ? 'Success' : 'Failed'}`);
    console.log(`Page Title: ${navResult.title}\n`);

    // Step 2: Take a screenshot
    console.log('Command: Take Screenshot');
    const screenshotResult = await mcpIntegrator.processCommand({
      action: 'puppeteer_screenshot',
      name: 'github_homepage'
    });
    console.log(`Result: ${screenshotResult.success ? 'Success' : 'Failed'}`);
    console.log(`Message: ${screenshotResult.message}\n`);

    // Step 3: Search for something
    console.log('Command: Fill search box with "puppeteer"');
    await page.waitForSelector('.header-search-input', { visible: true });
    const fillResult = await mcpIntegrator.processCommand({
      action: 'puppeteer_fill',
      selector: '.header-search-input',
      value: 'puppeteer'
    });
    console.log(`Result: ${fillResult.success ? 'Success' : 'Failed'}`);
    console.log(`Message: ${fillResult.message}\n`);

    // Step 4: Submit search
    console.log('Command: Press Enter key via JavaScript evaluation');
    const evalResult = await mcpIntegrator.processCommand({
      action: 'puppeteer_evaluate',
      script: `
        const searchInput = document.querySelector('.header-search-input');
        if (searchInput) {
          const event = new KeyboardEvent('keypress', { 'key': 'Enter', 'code': 'Enter', 'keyCode': 13, 'which': 13 });
          searchInput.dispatchEvent(event);
          return true;
        }
        return false;
      `
    });
    console.log(`Result: ${evalResult.success ? 'Success' : 'Failed'}`);
    console.log(`Evaluation Result: ${evalResult.result}\n`);

    // Wait for search results
    await page.waitForNavigation({ waitUntil: 'networkidle0' });

    // Step 5: Take another screenshot of search results
    console.log('Command: Take Screenshot of search results');
    const searchScreenshotResult = await mcpIntegrator.processCommand({
      action: 'puppeteer_screenshot',
      name: 'github_search_results'
    });
    console.log(`Result: ${searchScreenshotResult.success ? 'Success' : 'Failed'}`);
    console.log(`Message: ${searchScreenshotResult.message}\n`);

    console.log('Demo completed successfully!');
    console.log('Screenshots saved as github_homepage.png and github_search_results.png');

  } catch (error) {
    console.error('Error during demo:', error);
  } finally {
    await browser.close();
  }
}

// Run the demo
runDemo().catch(console.error);