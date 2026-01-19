@echo off
chcp 65001 >nul
echo 正在启动 Puppeteer MCP 中文自然语言模式...
echo 您可以使用中文命令控制浏览器，如"打开百度"、"输入账号XXX密码YYY"等
cd /d %~dp0
node nlp-mcp.js
pause