
const fs = require('fs');
const path = require('path');

const walkSync = function(dir, filelist) {
  let files = fs.readdirSync(dir);
  filelist = filelist || [];
  files.forEach(function(file) {
    if (fs.statSync(path.join(dir, file)).isDirectory()) {
      filelist = walkSync(path.join(dir, file), filelist);
    }
    else {
      if (file.endsWith('.tsx') || file.endsWith('.ts')) {
        filelist.push(path.join(dir, file));
      }
    }
  });
  return filelist;
};

const files = walkSync('./app', []);
let changedFiles = [];

files.forEach(file => {
  let original = fs.readFileSync(file, 'utf8');
  let content = original;
  
  // Replace simple strings
  content = content.split('></Text>').join('>?{claim.amount.toFixed(2)}</Text>');
  content = content.split('Amount ($)').join('Amount (?)');
  content = content.split('').join('?100');
  content = content.split('').join('?');
  content = content.split('Amount ()').join('Amount (?)');
  content = content.split('Amount = ').join('Amount = ?100');
  
  if (original !== content) {
    fs.writeFileSync(file, content, 'utf8');
    changedFiles.push(file);
  }
});

console.log('Replaced simple strings in:', changedFiles);

