#!/usr/bin/env node
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const version = Date.now().toString();

function gen(src, dest) {
  const tpl = fs.readFileSync(src, 'utf8');
  let content = tpl.replace(/{{VERSION}}/g, version);

  // Handle APP_NAME prefix for title
  const appName = process.env.APP_NAME;
  if (appName) {
    content = content.replace(/<title>([^<]+)<\/title>/, `<title>${appName} - $1</title>`);
  }

  fs.writeFileSync(dest, content, 'utf8');
  console.log(`Generated ${dest} (version=${version}${appName ? `, title prefixed with "${appName}"` : ''})`);
}

gen(path.join(__dirname, 'public', 'index.template.html'),
    path.join(__dirname, 'public', 'index.html'));
gen(path.join(__dirname, 'public', 'js', 'router.template.js'),
    path.join(__dirname, 'public', 'js', 'router.js'));