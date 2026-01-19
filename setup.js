#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Setting up MCP Puppeteer Application...');

// Check if .env file exists, if not create from example
const envPath = path.join(__dirname, '.env');
const envExamplePath = path.join(__dirname, '.env.example');

if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
  console.log('Creating .env file from .env.example...');
  fs.copyFileSync(envExamplePath, envPath);
  console.log('Created .env file. Please update with your actual configuration.');
}

// Create screenshots directory if it doesn't exist
const screenshotDir = path.join(__dirname, 'screenshots');
if (!fs.existsSync(screenshotDir)) {
  console.log('Creating screenshots directory...');
  fs.mkdirSync(screenshotDir, { recursive: true });
}

// Install dependencies
console.log('Installing dependencies...');
try {
  execSync('npm install puppeteer dotenv @modelcontextprotocol/sdk', { stdio: 'inherit' });
  console.log('Successfully installed dependencies.');
} catch (error) {
  console.error('Failed to install dependencies:', error.message);
  process.exit(1);
}

console.log('Setup completed successfully!');
console.log('To start the application, run: node index.js');