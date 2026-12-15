import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== "--allow-run")) {
  process.stderr.write("Usage: node apps/mcp/config.mjs [--allow-run]\n");
  process.exitCode = 1;
} else {
  const script = fileURLToPath(new URL("./server.mjs", import.meta.url));
  const couldya = { command: process.execPath, args: [script, ...args] };
  console.log(JSON.stringify({ mcpServers: { couldya } }, null, 2));
}
