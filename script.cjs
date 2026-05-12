const fs = require('fs');
const content = fs.readFileSync('src/components/FloatingNav.tsx', 'utf8');
const newContent = content.replace(/rounded-\[30px\]/g, 'rounded-full');
fs.writeFileSync('src/components/FloatingNav.tsx', newContent);
console.log('Done');
