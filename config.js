/**
 * Configuration file for the Puppeteer MCP application
 */

// Load environment variables from .env file if present
require('dotenv').config();

module.exports = {
  // ModelContextProtocol SDK configuration
  mcp: {
    apiKey: process.env.MCP_API_KEY || '',
    endpoint: process.env.MCP_ENDPOINT || 'https://api.modelcontextprotocol.ai',
    version: process.env.MCP_VERSION || 'v1',
    // Default model settings
    model: {
      name: process.env.MCP_MODEL || 'gpt-4',
      temperature: parseFloat(process.env.MCP_TEMPERATURE || '0.2'),
      maxTokens: parseInt(process.env.MCP_MAX_TOKENS || '1024', 10)
    },
    // Optional: Set timeout in milliseconds
    timeout: parseInt(process.env.MCP_TIMEOUT || '30000', 10)
  },

  // Puppeteer configuration
  puppeteer: {
    // Default browser launch options
    launchOptions: {
      headless: process.env.PUPPETEER_HEADLESS === 'true',
      defaultViewport: {
        width: parseInt(process.env.VIEWPORT_WIDTH || '1280', 10),
        height: parseInt(process.env.VIEWPORT_HEIGHT || '800', 10)
      },
      // Optional: Additional browser arguments
      args: process.env.PUPPETEER_ARGS ? process.env.PUPPETEER_ARGS.split(',') : []
    },
    // Navigation options
    navigationOptions: {
      waitUntil: process.env.NAVIGATION_WAIT || 'networkidle0',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10)
    }
  },

  // Application settings
  app: {
    screenshotDir: process.env.SCREENSHOT_DIR || './screenshots',
    logLevel: process.env.LOG_LEVEL || 'info'
  }
};