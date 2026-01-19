/**
 * Command Processor for MCP Puppeteer Integration
 *
 * Translates natural language commands into structured MCP protocol commands
 */

class CommandProcessor {
  /**
   * Process a natural language command into an MCP protocol command
   * @param {string} text - Natural language command text
   * @returns {Object} - Structured command object for MCP protocol
   */
  processCommand(text) {
    text = text.toLowerCase().trim();

    // Navigation commands
    if (this.isNavigationCommand(text)) {
      return this.createNavigationCommand(text);
    }

    // Click commands
    if (this.isClickCommand(text)) {
      return this.createClickCommand(text);
    }

    // Fill commands
    if (this.isFillCommand(text)) {
      return this.createFillCommand(text);
    }

    // Screenshot commands
    if (this.isScreenshotCommand(text)) {
      return this.createScreenshotCommand(text);
    }

    // Select commands
    if (this.isSelectCommand(text)) {
      return this.createSelectCommand(text);
    }

    // Hover commands
    if (this.isHoverCommand(text)) {
      return this.createHoverCommand(text);
    }

    // Browser navigation commands
    if (this.isBrowserNavigationCommand(text)) {
      return this.createBrowserNavigationCommand(text);
    }

    // Fallback to unknown command
    return {
      success: false,
      error: `Unknown command: "${text}"`
    };
  }

  // Navigation command detection and creation
  isNavigationCommand(text) {
    return /^(go to|open|navigate to|visit)\s+(.+)$/i.test(text);
  }

  createNavigationCommand(text) {
    const match = text.match(/^(go to|open|navigate to|visit)\s+(.+)$/i);
    if (!match) return null;

    let url = match[2].trim();

    // Add https:// if no protocol specified
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    return {
      action: 'puppeteer_navigate',
      url: url
    };
  }

  // Click command detection and creation
  isClickCommand(text) {
    return /^(click|press|tap)\s+(.+)$/i.test(text);
  }

  createClickCommand(text) {
    const match = text.match(/^(click|press|tap)\s+(.+)$/i);
    if (!match) return null;

    const element = match[2].trim();

    return {
      action: 'puppeteer_click',
      selector: this.elementToSelector(element)
    };
  }

  // Fill command detection and creation
  isFillCommand(text) {
    return /^(fill|type|input|enter)\s+(.+?)\s+(with|in|into)\s+(.+)$/i.test(text) ||
           /^(fill|type|input|enter)\s+(in|into)\s+(.+?)\s+(with|:)\s+(.+)$/i.test(text);
  }

  createFillCommand(text) {
    let match = text.match(/^(fill|type|input|enter)\s+(.+?)\s+(with|in|into)\s+(.+)$/i);

    if (match) {
      const element = match[2].trim();
      const value = match[4].trim();

      return {
        action: 'puppeteer_fill',
        selector: this.elementToSelector(element),
        value: value
      };
    }

    match = text.match(/^(fill|type|input|enter)\s+(in|into)\s+(.+?)\s+(with|:)\s+(.+)$/i);

    if (match) {
      const element = match[3].trim();
      const value = match[5].trim();

      return {
        action: 'puppeteer_fill',
        selector: this.elementToSelector(element),
        value: value
      };
    }

    return null;
  }

  // Screenshot command detection and creation
  isScreenshotCommand(text) {
    return /^(take\s+)?(screenshot|screen shot|capture|snapshot)(\s+of\s+(.+))?$/i.test(text);
  }

  createScreenshotCommand(text) {
    const match = text.match(/^(take\s+)?(screenshot|screen shot|capture|snapshot)(\s+of\s+(.+))?$/i);
    if (!match) return null;

    const command = {
      action: 'puppeteer_screenshot',
      name: 'screenshot_' + Date.now()
    };

    // If a specific element is mentioned
    if (match[4]) {
      command.selector = this.elementToSelector(match[4].trim());
    }

    return command;
  }

  // Select command detection and creation
  isSelectCommand(text) {
    return /^(select|choose)\s+(.+?)\s+(from|in)\s+(.+)$/i.test(text);
  }

  createSelectCommand(text) {
    const match = text.match(/^(select|choose)\s+(.+?)\s+(from|in)\s+(.+)$/i);
    if (!match) return null;

    const value = match[2].trim();
    const element = match[4].trim();

    return {
      action: 'puppeteer_select',
      selector: this.elementToSelector(element),
      value: value
    };
  }

  // Hover command detection and creation
  isHoverCommand(text) {
    return /^(hover|mouse over|hover over)\s+(.+)$/i.test(text);
  }

  createHoverCommand(text) {
    const match = text.match(/^(hover|mouse over|hover over)\s+(.+)$/i);
    if (!match) return null;

    const element = match[2].trim();

    return {
      action: 'puppeteer_hover',
      selector: this.elementToSelector(element)
    };
  }

  // Browser navigation commands (back, forward, refresh)
  isBrowserNavigationCommand(text) {
    return /^(back|go back|previous|forward|next|refresh|reload)$/i.test(text);
  }

  createBrowserNavigationCommand(text) {
    if (/^(back|go back|previous)$/i.test(text)) {
      return { action: 'puppeteer_evaluate', script: 'window.history.back()' };
    }

    if (/^(forward|next)$/i.test(text)) {
      return { action: 'puppeteer_evaluate', script: 'window.history.forward()' };
    }

    if (/^(refresh|reload)$/i.test(text)) {
      return { action: 'puppeteer_evaluate', script: 'window.location.reload()' };
    }

    return null;
  }

  // Helper method to convert element descriptions to selectors
  elementToSelector(element) {
    // Common button text
    if (/button/i.test(element)) {
      const buttonText = element.replace(/button/i, '').trim();
      if (buttonText) {
        return `button:contains("${buttonText}")`;
      }
      return 'button';
    }

    // Input fields by label or placeholder
    if (/field|input|textbox|text box/i.test(element)) {
      const fieldDesc = element.replace(/(field|input|textbox|text box)/i, '').trim();
      if (fieldDesc) {
        return `input[placeholder*="${fieldDesc}"], input[aria-label*="${fieldDesc}"], input#${fieldDesc.replace(/\s+/g, '')}, label:contains("${fieldDesc}") + input, label:contains("${fieldDesc}") input`;
      }
      return 'input[type="text"]';
    }

    // Links by text
    if (/link/i.test(element)) {
      const linkText = element.replace(/link/i, '').trim();
      if (linkText) {
        return `a:contains("${linkText}")`;
      }
      return 'a';
    }

    // Direct CSS selector if it starts with # or .
    if (element.startsWith('#') || element.startsWith('.') || element.startsWith('[')) {
      return element;
    }

    // Default: try to find by text content or partial match
    return `*:contains("${element}")`;
  }
}

module.exports = new CommandProcessor();