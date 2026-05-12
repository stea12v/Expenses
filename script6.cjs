const fs = require('fs');
const content = fs.readFileSync('src/App.tsx', 'utf8');
const matches = content.match(/rounded-(2xl|xl|lg|md|sm)/g) || [];
const counts = {};
matches.forEach(m => counts[m] = (counts[m] || 0) + 1);
console.log(counts);
