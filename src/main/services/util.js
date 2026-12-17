const path = require('path');
const { execFile } = require('child_process');

/** Path to a bundled .ps1 script (unpacked from the asar archive in production builds). */
function scriptPath(name) {
  return path.join(__dirname, name).replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
}

/** Run a command and resolve with stdout (or null on failure). */
function run(file, args, timeout = 30000) {
  return new Promise(resolve => {
    execFile(file, args, { windowsHide: true, timeout, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      resolve(err ? null : String(stdout));
    });
  });
}

module.exports = { scriptPath, run };
