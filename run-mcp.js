require('dotenv').config();
const puppeteer = require('puppeteer');
const { MCPIntegrator } = require('./mcp-integrator');

/**
 * This script directly connects the MCP integrator with the existing
 * Puppeteer functions (navigate, click, fill, etc.) mentioned in the conversation
 */

// Map of MCP function names to the actual puppeteer functions
const MCP_FUNCTION_MAP = {
  'mcp_puppeteer_puppeteer_navigate': 'puppeteer_navigate',
  'mcp_puppeteer_puppeteer_screenshot': 'puppeteer_screenshot',
  'mcp_puppeteer_puppeteer_click': 'puppeteer_click',
  'mcp_puppeteer_puppeteer_fill': 'puppeteer_fill',
  'mcp_puppeteer_puppeteer_select': 'puppeteer_select',
  'mcp_puppeteer_puppeteer_hover': 'puppeteer_hover',
  'mcp_puppeteer_puppeteer_evaluate': 'puppeteer_evaluate'
};

async function runMCPWithPuppeteer() {
  console.log('Starting MCP Puppeteer Integration...');

  const browser = await puppeteer.launch({
    headless: process.env.PUPPETEER_HEADLESS === 'true',
    args: process.env.PUPPETEER_ARGS ? process.env.PUPPETEER_ARGS.split(',') : []
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  // Initialize MCP integrator with the page
  const mcpIntegrator = new MCPIntegrator(page);

  // Mock the MCP call function handler
  global.mcpCallFunction = async (functionName, params) => {
    console.log(`MCP Function Called: ${functionName}`);
    console.log('Parameters:', params);

    // Map the MCP function name to our internal function name
    const internalFunction = MCP_FUNCTION_MAP[functionName];

    if (!internalFunction) {
      console.error(`Unknown function: ${functionName}`);
      return {
        success: false,
        error: `Unknown function: ${functionName}`
      };
    }

    try {
      // Call the appropriate function on the integrator
      const result = await mcpIntegrator.processCommand({
        action: internalFunction,
        ...params
      });

      console.log('Result:', result);
      return result;
    } catch (error) {
      console.error('Error executing function:', error);
      return {
        success: false,
        error: error.message
      };
    }
  };

  // Example usage
  console.log('\n--- Example Usage ---\n');

  try {
    // Navigate to a website
    await mcpCallFunction('mcp_puppeteer_puppeteer_navigate', {
      url: 'https://example.com'
    });

    // Take a screenshot
    await mcpCallFunction('mcp_puppeteer_puppeteer_screenshot', {
      name: 'example_screenshot'
    });

    // Use the keyboard to input text via evaluate
    await mcpCallFunction('mcp_puppeteer_puppeteer_evaluate', {
      script: `
        document.body.innerHTML += '<div><input type="text" id="test-input" /></div>';
        document.getElementById('test-input').focus();
      `
    });

    // Fill the created input
    await mcpCallFunction('mcp_puppeteer_puppeteer_fill', {
      selector: '#test-input',
      value: 'Hello from MCP!'
    });

    // Take another screenshot
    await mcpCallFunction('mcp_puppeteer_puppeteer_screenshot', {
      name: 'after_input_screenshot'
    });

    console.log('\nMCP integration test completed successfully!');
    console.log('Screenshots saved in the current directory.');

  } catch (error) {
    console.error('Error during MCP integration test:', error);
  } finally {
    await browser.close();
  }
}

// Run the integration
runMCPWithPuppeteer().catch(console.error);