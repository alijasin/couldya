// Preloaded in the test server process only. Playwright talks to the
// browser over pipes. Each browser context independently requires offline mode.
import { Socket } from "node:net";
function blocked() {
  process.stderr.write("Unexpected network access in MCP test.\n");
  throw Error("Network disabled");
}
Socket.prototype.connect = blocked;
globalThis.fetch = blocked;
