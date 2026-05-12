const fs = require('fs');
const content = fs.readFileSync('src/App.tsx', 'utf8');
const newContent = content.replace(/rounded-3xl/g, 'rounded-[32px]');
fs.writeFileSync('src/App.tsx', newContent);
console.log('Done');
