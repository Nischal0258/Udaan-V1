const fs = require('fs');
const path = require('path');

const files = [
  'src/app/about/page.tsx',
  'src/app/opportunities/page.tsx',
  'src/app/domestic/page.tsx',
  'src/app/universities/page.tsx'
];

files.forEach(file => {
  const fullPath = path.join(__dirname, '..', file);
  if (!fs.existsSync(fullPath)) return;
  
  let content = fs.readFileSync(fullPath, 'utf8');
  
  // 1. Adjust the global background overlays:
  // Instead of bg-black/40 or bg-black/60 or whatever it is, make sure it is exactly bg-black/30 backdrop-blur-md
  // Using a regex to match the overlay div
  content = content.replace(/<div className="fixed inset-0 z-\[1\] pointer-events-none[^"]*" \/>/g, 
    '<div className="fixed inset-0 z-[1] pointer-events-none bg-black/30 backdrop-blur-md" />');

  // 2. Update card containers and content sections to use a darker base (bg-black/40) instead of bg-white/10 or bg-white/5
  // We'll target the liquid-glass containers that currently use bg-white/5 or bg-white/10 and change them to bg-black/40
  // Specifically, we look for class names that include bg-white/5 or bg-white/10 combined with liquid-glass or backdrop-blur
  
  // Replace card bg classes
  content = content.replace(/bg-white\/(5|10)(?=.*?(backdrop-blur|liquid-glass))/g, 'bg-black/40');
  
  // Let's also do a blanket replace for specific cases we know
  content = content.replace(/bg-white\/10 backdrop-blur-3xl/g, 'bg-black/40 backdrop-blur-3xl');
  content = content.replace(/bg-white\/5 backdrop-blur-3xl/g, 'bg-black/40 backdrop-blur-3xl');
  content = content.replace(/bg-white\/5 backdrop-blur-xl/g, 'bg-black/40 backdrop-blur-xl');
  
  // For hover states that were hover:bg-white/10 or hover:bg-white/20 for these cards
  content = content.replace(/hover:bg-white\/(10|20)(?=.*?(transition-all|transition-transform))/g, 'hover:bg-black/60');

  fs.writeFileSync(fullPath, content, 'utf8');
  console.log(`Updated ${file}`);
});
