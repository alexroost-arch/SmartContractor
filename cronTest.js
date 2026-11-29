#!/usr/bin/env node
"use strict";

/**
 * cronTest.js
 * A simple script that keeps the process alive for a specified duration.
 * Default duration is 3600 seconds (1 hour).
 * Usage: node cronTest.js [seconds]
 */

const args = process.argv.slice(2);
const seconds = Number(args[0]) > 0 ? Math.floor(Number(args[0])) : 3600;

console.log(`cronTest: keeping process alive for ${seconds} second(s)...`);

setTimeout(() => {
  console.log(`cronTest: done after ${seconds} second(s)`);
  process.exit(0);
}, seconds * 1000);