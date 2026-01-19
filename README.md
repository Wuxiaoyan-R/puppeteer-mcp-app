# Puppeteer MCP Integration

This package provides a Model Context Protocol (MCP) integration for Puppeteer, allowing AI models to control browser automation through natural language commands.

## Setup

1. Install dependencies:
```
npm install
```

2. Configure environment variables in `.env` file:
```
MCP_PORT=3000
LOG_LEVEL=info
PUPPETEER_HEADLESS=false
```

## Usage

Start the application:
```
npm start
```

### Commands

The MCP integrator supports the following operations:
- Navigate to URLs
- Click elements
- Fill form fields
- Select dropdown options
- Take screenshots
- Execute JavaScript
- Hover over elements

## Development

Run in development mode with auto-reload:
```
npm run dev
```

## Testing

Run tests:
```
npm test
```

## License

MIT

## 注意事项

- 此应用程序仅用于学习和研究目的
- 自动化浏览器操作时请注意网站的使用条款
- 某些网站可能会阻止自动化访问