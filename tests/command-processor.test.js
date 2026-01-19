const commandProcessor = require('../command-processor');

describe('CommandProcessor', () => {
  test('should process navigation commands', () => {
    const command = commandProcessor.processCommand('go to google.com');
    expect(command.action).toBe('puppeteer_navigate');
    expect(command.url).toBe('https://google.com');
  });

  test('should process click commands', () => {
    const command = commandProcessor.processCommand('click login button');
    expect(command.action).toBe('puppeteer_click');
    expect(command.selector).toBe('button:contains("login")');
  });

  test('should process fill commands', () => {
    const command = commandProcessor.processCommand('fill username field with johndoe');
    expect(command.action).toBe('puppeteer_fill');
    expect(command.selector).toContain('username');
    expect(command.value).toBe('johndoe');
  });

  test('should process screenshot commands', () => {
    const command = commandProcessor.processCommand('take screenshot');
    expect(command.action).toBe('puppeteer_screenshot');
    expect(command.name).toContain('screenshot_');
  });

  test('should process select commands', () => {
    const command = commandProcessor.processCommand('select Option 1 from dropdown');
    expect(command.action).toBe('puppeteer_select');
    expect(command.value).toBe('Option 1');
    expect(command.selector).toContain('dropdown');
  });

  test('should process hover commands', () => {
    const command = commandProcessor.processCommand('hover over menu');
    expect(command.action).toBe('puppeteer_hover');
    expect(command.selector).toBe('*:contains("menu")');
  });

  test('should process browser navigation commands', () => {
    const backCommand = commandProcessor.processCommand('go back');
    expect(backCommand.action).toBe('puppeteer_evaluate');
    expect(backCommand.script).toContain('history.back()');

    const refreshCommand = commandProcessor.processCommand('refresh');
    expect(refreshCommand.action).toBe('puppeteer_evaluate');
    expect(refreshCommand.script).toContain('location.reload()');
  });

  test('should handle unknown commands', () => {
    const command = commandProcessor.processCommand('do something weird');
    expect(command.success).toBe(false);
    expect(command.error).toContain('Unknown command');
  });
});