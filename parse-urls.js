const fs = require('fs');
const content = fs.readFileSync(process.argv[2], 'utf8');

// Find all URLs in the content
const urlRegex = /https?:\/\/[^\s"'><]+/g;
const urls = content.match(urlRegex) || [];

// Filter for framer.website, framer.app, or preview links
const previewUrls = urls.filter(u => 
  u.includes('framer.website') || 
  u.includes('framer.app') || 
  u.includes('preview') ||
  u.includes('fuel')
);

console.log(Array.from(new Set(previewUrls)).join('\n'));
