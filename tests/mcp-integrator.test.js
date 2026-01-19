const { MCPIntegrator } = require('../mcp-integrator');
const puppeteer = require('puppeteer');

describe('MCPIntegrator', () => {
  let browser;
  let page;
  let mcpIntegrator;

  beforeAll(async () => {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    page = await browser.newPage();
    mcpIntegrator = new MCPIntegrator(page);
  });

  afterAll(async () => {
    await browser.close();
  });

  test('should navigate to a URL', async () => {
    const result = await mcpIntegrator.processCommand({
      action: 'puppeteer_navigate',
      url: 'https://example.com'
    });

    expect(result.success).toBe(true);
    expect(result.message).toContain('Navigated to');
    expect(await page.title()).toBe('Example Domain');
  });

  test('should take a screenshot', async () => {
    const result = await mcpIntegrator.processCommand({
      action: 'puppeteer_screenshot',
      name: 'test_screenshot'
    });

    expect(result.success).toBe(true);
    expect(result.message).toContain('Screenshot saved');
  });

  test('should evaluate JavaScript', async () => {
    await page.goto('https://example.com');

    const result = await mcpIntegrator.processCommand({
      action: 'puppeteer_evaluate',
      script: 'document.title'
    });

    expect(result.success).toBe(true);
    expect(result.result).toBe('Example Domain');
  });
});