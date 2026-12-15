import {
  loadIndex,
  prepare,
  execute,
  LocalError,
  rebuild,
} from "../local/text.mjs";

const usage = [
  "Usage",
  "  node apps/cli/couldya.mjs list [--query <terms>]",
  "    Search shared text utilities and return discovery entries as JSON.",
  "  node apps/cli/couldya.mjs run <id> [--manifest-sha256 <digest>]",
  "    Pipe UTF-8 to stdin. To pin a utility, pass manifestSha256 from list.",
].join("\n");

async function readInput(limit) {
  if (process.stdin.isTTY) throw new LocalError("Pipe UTF-8 text to stdin.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  try {
    for await (const chunk of process.stdin) {
      text += decoder.decode(chunk, { stream: true });
      if (text.length > limit)
        throw new LocalError("Text exceeds the input limit.");
    }
    return text + decoder.decode();
  } catch (error) {
    if (error instanceof LocalError) throw error;
    throw new LocalError("Could not read UTF-8 text from stdin.");
  }
}

async function main(args) {
  const [command, id, flag, pin] = args;
  if (command === "--help" && args.length === 1) return usage + "\n";
  const list =
    command === "list" &&
    (args.length === 1 || (args.length === 3 && args[1] === "--query"));
  const run =
    command === "run" &&
    (args.length === 2 || (args.length === 4 && flag === "--manifest-sha256"));
  if (!list && !run) throw new LocalError(usage);
  if (pin !== undefined && !/^[a-f0-9]{64}$/.test(pin))
    throw new LocalError(
      "Expected 64 lowercase hex digits from manifestSha256.",
    );
  const index = loadIndex();
  const { tools } = index;
  if (list) {
    if (args.length === 1) return JSON.stringify(tools) + "\n";
    const { searchMetadata } = await import("@couldya/sdk/catalog");
    return JSON.stringify(searchMetadata(tools, args[2])) + "\n";
  }

  const prepared = await prepare(index, id, pin);
  return execute(prepared, await readInput(prepared.limit));
}

try {
  process.stdout.write(await main(process.argv.slice(2)));
} catch (error) {
  // Browser, parser and filesystem errors can contain private values.
  process.stderr.write(
    (error instanceof LocalError ? error.message : rebuild) + "\n",
  );
  process.exitCode = 1;
}
