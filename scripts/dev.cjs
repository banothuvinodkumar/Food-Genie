const { spawn } = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const children = [
  spawn(process.execPath, ["backend/server.js"], { cwd: root, stdio: "inherit" }),
  spawn(process.execPath, ["frontend/node_modules/vite/bin/vite.js", "--host", "127.0.0.1"], { cwd: path.join(root, "frontend"), stdio: "inherit" }),
];
function stop() { for (const child of children) child.kill(); }
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const child of children) child.on("exit", (code) => { stop(); process.exitCode = code || 0; });
