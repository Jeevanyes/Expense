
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
  
  // UI replacements
  content = content.replace(/>\\$\\{claim\\.amount\\.toFixed\\(2\\)\\}/g, '>?{claim.amount.toFixed(2)}');
  content = content.replace(/Amount \\(\\$\\)/g, 'Amount (?)');
  content = content.replace(/\\/g, '?100');
  content = content.replace(/\\$\\{policyLimit\\}/g, '?');
  content = content.replace(/\\$\\{parsedAmount\\}/g, '?');
  
  if (original !== content) {
    fs.writeFileSync(file, content, 'utf8');
    changedFiles.push(file);
  }
});

console.log('Replaced $ with ? in:', changedFiles);

