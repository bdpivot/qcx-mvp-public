// Temporary script to convert PNG to base64
const fs = require('fs');
const path = require('path');

const logoPath = 'src/assets/company-logo.png';
const logoBuffer = fs.readFileSync(logoPath);
const base64Logo = logoBuffer.toString('base64');
const dataUrl = `data:image/png;base64,${base64Logo}`;

console.log('Base64 logo length:', dataUrl.length);
console.log('Base64 logo:', dataUrl);