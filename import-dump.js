#!/usr/bin/env node

/**
 * Temporary script to import MariaDB dump file
 * Usage: node import-dump-temp.js <dump-file-path>
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { Transform } = require('stream');
const db = require('./db');

// Get dump file path from command line arguments
const DUMP_FILE_PATH = process.argv[2];

if (!DUMP_FILE_PATH) {
  console.error('❌ Please provide the dump file path as an argument');
  console.log('Usage: node import-dump-temp.js <dump-file-path>');
  process.exit(1);
}

console.log('🚀 MariaDB Dump Import Script');
console.log('==============================');

// Check if dump file exists
if (!fs.existsSync(DUMP_FILE_PATH)) {
  console.error(`❌ Dump file not found at: ${DUMP_FILE_PATH}`);
  console.log('Please make sure the file exists and the path is correct.');
  process.exit(1);
}

console.log(`✅ Found dump file: ${DUMP_FILE_PATH}`);
console.log(`📊 File size: ${(fs.statSync(DUMP_FILE_PATH).size / 1024 / 1024).toFixed(2)} MB`);

// Function to test database connection
async function testConnection() {
  console.log('\n🔌 Testing database connection...');

  try {
    await db.query('SELECT 1 as test');
    console.log('✅ Database connection successful');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    return false;
  }
}

// Function to import dump file using mysql command
function importDump() {
  return new Promise((resolve, reject) => {
    console.log('\n📥 Starting dump import...');
    console.log('This may take a while depending on the file size...');

    // Get database connection details from environment
    // Use the same connection details as the main db.js
    const {
      DB_HOST = 'da.lumav.com',
      DB_PORT = '3306',
      DB_USER = 'elmetest_salesman',
      DB_PASSWORD = 't3RKbWW7cDWvDACx5erS',
      DB_NAME = 'elmetest_salesman'
    } = process.env;

    // Build mysql command
    const mysqlArgs = [
      '-h', DB_HOST,
      '-P', DB_PORT,
      '-u', DB_USER
    ];

    if (DB_PASSWORD) {
      mysqlArgs.push(`-p${DB_PASSWORD}`);
    }

    mysqlArgs.push(DB_NAME);

    console.log(`Running: mysql ${mysqlArgs.join(' ')} < "${DUMP_FILE_PATH}"`);

    // Spawn mysql process without timeout
    const mysqlProcess = spawn('mysql', mysqlArgs, {
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // Read and pipe the dump file with better error handling
    const dumpStream = fs.createReadStream(DUMP_FILE_PATH);

    let stdout = '';
    let stderr = '';
    let bytesRead = 0;
    const fileSize = fs.statSync(DUMP_FILE_PATH).size;

    mysqlProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    mysqlProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    // Handle stream errors to prevent EPIPE
    dumpStream.on('error', (error) => {
      console.error('❌ Error reading dump file:', error.message);
      mysqlProcess.kill();
      reject(error);
    });

    dumpStream.on('data', (chunk) => {
      bytesRead += chunk.length;
      const progress = ((bytesRead / fileSize) * 100).toFixed(1);
      process.stdout.write(`\r📊 Progress: ${progress}% (${(bytesRead / 1024 / 1024).toFixed(1)}MB / ${(fileSize / 1024 / 1024).toFixed(1)}MB)`);
    });

    mysqlProcess.stdin.on('error', (error) => {
      if (error.code !== 'EPIPE') {
        console.error('❌ Error writing to mysql stdin:', error.message);
        reject(error);
      }
      // EPIPE errors are expected when mysql closes early, ignore them
    });

    mysqlProcess.on('close', (code) => {
      if (code === 0) {
        console.log('✅ Dump import completed successfully!');
        if (stdout) console.log('Output:', stdout);
        resolve();
      } else {
        console.error('❌ Dump import failed with code:', code);
        if (stderr) console.error('Error:', stderr);
        reject(new Error(`Import failed with exit code ${code}`));
      }
    });

    mysqlProcess.on('error', (error) => {
      console.error('❌ Failed to start mysql process:', error.message);
      reject(error);
    });

    // Filter out problematic statements that require SUPER privileges
    const filterStream = new Transform({
      transform(chunk, encoding, callback) {
        let data = chunk.toString();

        // Remove DEFINER clauses that require SUPER privileges
        data = data.replace(/DEFINER\s*=\s*`[^`]+`@`[^`]+`\s*/gi, '');

        // Remove other problematic statements
        data = data.replace(/SQL SECURITY DEFINER/gi, 'SQL SECURITY INVOKER');

        callback(null, data);
      }
    });

    // Pipe through filter stream
    dumpStream.pipe(filterStream).pipe(mysqlProcess.stdin, { end: false });

    dumpStream.on('end', () => {
      console.log(''); // New line after progress
      mysqlProcess.stdin.end();
    });
  });
}

// Function to verify import
async function verifyImport() {
  console.log('\n🔍 Verifying import...');

  try {
    // Get list of tables
    const tables = await db.query('SHOW TABLES');
    console.log(`✅ Found ${tables.length} tables in database`);

    // Show table names
    if (tables.length > 0) {
      console.log('📋 Tables:');
      tables.forEach((table, index) => {
        const tableName = Object.values(table)[0];
        console.log(`   ${index + 1}. ${tableName}`);
      });
    }

    return true;
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
    return false;
  }
}

// Main execution
(async () => {
  try {
    // Test connection first
    const connectionOk = await testConnection();
    if (!connectionOk) {
      console.log('\n💡 Make sure MariaDB is running and the database exists.');
      console.log('   You can create the database with: CREATE DATABASE mydatabase;');
      process.exit(1);
    }

    // Import the dump
    await importDump();

    // Verify the import
    await verifyImport();

    console.log('\n🎉 Import process completed successfully!');
    console.log('You can now delete this temporary script: import-dump-temp.js');
    process.exit(0);

  } catch (error) {
    console.error('\n💥 Import failed:', error.message);
    process.exit(1);
  }
})();
