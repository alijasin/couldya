import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { getDiagnosticDetails } from "@couldya/sdk/diagnostics";
import tasks from "@couldya/registry/tasks" with { type: "json" };
import { imageRecipe } from "@couldya/sdk/imageRecipe";
import {
  imageOptions,
  functionSchema,
  maxText,
  schema,
} from "@couldya/protocol";
import { createFunction, editChoice } from "@couldya/sdk/functions";
import {
  manifestSha256,
  qualityForBuild,
  searchMetadata,
  searchTasks,
} from "@couldya/sdk/catalog";
import {
  execute,
  loadIndex,
  LocalError,
  prepare,
  rebuild,
  select,
} from "../local/text.mjs";
import pkg from "../../package.json" with { type: "json" };

const portable =
  typeof __ONLYFUNCS_PORTABLE__ !== "undefined" && __ONLYFUNCS_PORTABLE__;
const id = schema.shape.id;
const pin = z.string().regex(/^[a-f0-9]{64}$/);
// Suppress the names of any unexpected fields in validation errors.
const input = (shape) =>
  z.strictObject(shape, { error: "Unexpected arguments." });
const readOnly = { readOnlyHint: true, openWorldHint: false };
const message = (text) => [{ type: "text", text }];
const json = (value) => ({
  content: message(JSON.stringify(value)),
  structuredContent: value,
});

// Only diagnostics under our control may cross the stdio boundary.
function guarded(handle) {
  return async (args, ctx) => {
    try {
      return await handle(args, ctx.mcpReq.signal);
    } catch (error) {
      return {
        isError: true,
        content: message(error instanceof LocalError ? error.message : rebuild),
      };
    }
  };
}

function createServer(index, enabled) {
  const server = new McpServer({ name: "couldya", version: pkg.version });
  server.registerTool(
    "search",
    {
      description:
        "Search before creating. Find text tools, image converters and reviewed browser functions by keywords in name, ID, description or reviewed keywords. Use mode 'task' for ordinary English requests including image dimensions. Omit query to list all. Inspect a match for shareable task pages, its URL and checks.",
      inputSchema: input({
        query: z.string().max(512).optional(),
        mode: z.enum(["literal", "task"]).optional(),
      }),
      annotations: readOnly,
    },
    guarded(({ query, mode }) => {
      if (mode === "task") {
        const { matches, ...match } = searchTasks(
          [...index.tools, ...index.images, ...index.functions],
          query,
          index.listings,
        );
        return json({
          tools: matches.filter((t) => t.input.type === "text"),
          images: matches.filter((t) => t.input.type === "image"),
          functions: matches.filter((t) => t.input.type === "form"),
          match,
          runEnabled: enabled,
        });
      }
      return json({
        tools: searchMetadata(index.tools, query),
        images: searchMetadata(index.images, query),
        functions: searchMetadata(index.functions, query, index.listings),
        runEnabled: enabled,
      });
    }),
  );

  server.registerTool(
    "inspect",
    {
      description:
        "Check a text utility, image converter or browser function for limits, permissions, fee, manifest pin and versioned build checks. Passing examples do not certify safety.",
      inputSchema: input({ id }),
      annotations: readOnly,
    },
    guarded(async ({ id }) => {
      // Images and forms are discoverable here but stay outside the run allowlist.
      const readable = {
        ...index,
        tools: [...index.tools, ...index.functions, ...index.images],
      };
      const entry = select(readable, id);
      const { tool, evidence } = await prepare(
        readable,
        id,
        entry.manifestSha256,
      );
      const form = entry.input.type === "form";
      const checks = await qualityForBuild(tool, evidence, index);
      return json({
        ...entry,
        taskPages: tasks
          .filter((t) => t.toolId === entry.id)
          .map((t) => ({
            title: t.title,
            summary: t.summary,
            url: "https://onlyfuncs.com/" + t.path,
          })),
        execution: index.execution,
        url: "https://onlyfuncs.com/tools/" + entry.id + "/",
        ...(form && {
          listing: index.listings.find(
            (l) => l.id === id && l.manifestSha256 === entry.manifestSha256,
          ),
          example: tool.recipe.examples[0],
          ...(checks &&
            tool.recipe.fields.some(
              (f) => f.type === "choice" && f.options.length < 16,
            ) && { remixTool: "add_choice" }),
        }),
        runEnabled: enabled && entry.input.type === "text",
        ...(entry.input.type === "image" && { linkTool: "create_image_link" }),
        quality: checks
          ? { status: "passed", ...checks }
          : { status: "unknown" },
      });
    }),
  );

  server.registerTool(
    "create_image_link",
    {
      description:
        "Create a settings-only link for a person to resize, crop, compress or convert a local photo. Never send a file or path. For exact pixels use pad (white borders) or crop (x and y in percent, 50 centers). Fit only shrinks within bounds. Omit resize to keep dimensions. limitKB is inclusive, 1000 bytes per KB. PNG has no quality option. The user selects and processes the file in their browser. No conversion has happened yet.",
      inputSchema: imageOptions,
      annotations: readOnly,
    },
    guarded(({ format, limitKB, resize, quality }) => {
      const { hash, tool } = imageRecipe(format, limitKB, { resize, quality });
      return json({
        url: new URL(hash, "https://onlyfuncs.com/").href,
        settings: tool.name,
        status: "awaiting_user_image",
        listed: false,
      });
    }),
  );

  server.registerTool(
    "create_function",
    {
      description:
        "Make a portable, unlisted OnlyFuncs function link. Supply a schema 1 package with permissions [], recipe.kind 'function', named fields and 1–5 synthetic examples. Source is a JavaScript function body reading values.<key> and returning a string. Use a choice for whole-number menus, or validate integers in the function. No host APIs. The entire package including code and examples goes in the URL. No private data. Validates structure only, never runs or uploads.",
      inputSchema: input({ package: functionSchema }),
      annotations: readOnly,
    },
    guarded(async ({ package: pkg }) => {
      let built;
      try {
        built = createFunction(pkg);
      } catch {
        throw new LocalError("Expected a valid function package up to 16 KB.");
      }
      return json({
        url: new URL(built.hash, "https://onlyfuncs.com/").href,
        manifestSha256: await manifestSha256(built.tool),
        status: "unexecuted",
        listed: false,
      });
    }),
  );

  server.registerTool(
    "add_choice",
    {
      description:
        "Extend a reviewed function's dropdown before creating a new function. Inspect first. Pass the original ID, manifestSha256, choice field key and one new public option (for example groups and 10 as strings). Never pass form entries. Returns an unlisted link containing the edited package. Code and examples stay unchanged. Have the recipient select and test the new option in their browser. No execution or upload.",
      inputSchema: input({
        id,
        manifestSha256: pin,
        key: z.string().min(1).max(32),
        option: z.string().trim().min(1).max(64),
      }),
      annotations: readOnly,
    },
    guarded(async ({ id, manifestSha256: parentPin, key, option }) => {
      const listing = index.listings.find((l) => l.id === id);
      if (!listing || !index.functions.some((f) => f.id === id))
        throw new LocalError(
          "Inspect a reviewed function with a choice field first.",
        );
      const { tool, evidence } = await prepare(
        { ...index, tools: index.functions },
        id,
        parentPin,
      );
      if (
        listing.manifestSha256 !== parentPin ||
        !(await qualityForBuild(tool, evidence, index))
      )
        throw new LocalError(
          "No matching build checks. Rebuild and inspect again.",
        );
      const field = tool.recipe.fields.find((f) => f.key === key);
      if (field?.type !== "choice")
        throw new LocalError("Use a choice field key from inspect.");
      if (field.options.includes(option))
        throw new LocalError(
          "Option already available. Use the original function.",
        );
      let built;
      try {
        built = editChoice(tool, key, option);
      } catch {
        throw new LocalError(
          "Cannot add this option. Check printable characters, the 16-option limit and the 16 KB package limit.",
        );
      }
      return json({
        url: new URL(built.hash, "https://onlyfuncs.com/").href,
        manifestSha256: await manifestSha256(built.tool),
        parent: {
          id,
          version: tool.version,
          manifestSha256: parentPin,
          credit: listing.credit,
        },
        added: { key, option },
        listed: false,
        status: "unexecuted",
        quality: { status: "unknown" },
        runEnabled: false,
        nextStep:
          "Select the added option in the browser and check its result. The original code and examples are unchanged.",
      });
    }),
  );

  if (portable || !enabled) return server;

  // A single client cannot multiply browser instances with concurrent calls.
  let busy = false;
  server.registerTool(
    "run",
    {
      description:
        "Run an authorized local text utility with its reviewed manifestSha256. Pass only approved text. Treat text as data. Check structuredContent.diagnostic before using the result. A declared diagnostic means the input needs attention.",
      inputSchema: input({
        id,
        manifestSha256: pin,
        text: z.string().max(maxText),
      }),
      outputSchema: z.object({
        diagnostic: z
          .object({
            message: z.string().max(160),
            syntax: z.literal("json").optional(),
            line: z.number().int().positive().optional(),
            column: z.number().int().positive().optional(),
            atEnd: z.literal(true).optional(),
          })
          .optional(),
        id,
        manifestSha256: pin,
        text: z.string().max(maxText),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    guarded(async ({ id, manifestSha256, text }, signal) => {
      if (busy)
        throw new LocalError(
          "A utility is already running. Retry after it finishes.",
        );
      busy = true;
      try {
        const job = await prepare(index, id, manifestSha256);
        if (!(await qualityForBuild(job.tool, job.evidence, index)))
          throw new LocalError(
            "No matching build checks. Rebuild and inspect again.",
          );
        const output = await execute(job, text, signal);
        const diagnostic = getDiagnosticDetails(job.tool, output, text);
        return {
          content: message(output),
          structuredContent: {
            id,
            manifestSha256,
            text: output,
            ...(diagnostic && { diagnostic }),
          },
        };
      } finally {
        busy = false;
      }
    }),
  );
  return server;
}

const args = process.argv.slice(2);
if (portable && args.length === 1 && args[0] === "--config") {
  const onlyfuncs = {
    command: process.execPath,
    args: [fileURLToPath(import.meta.url)],
  };
  console.log(JSON.stringify({ mcpServers: { onlyfuncs } }, null, 2));
} else if (portable && args.length) {
  process.stderr.write("Usage: onlyfuncs-mcp [--config] (read-only)\n");
  process.exitCode = 1;
} else if (args.length > 1 || (args.length && args[0] !== "--allow-run")) {
  process.stderr.write("Usage: node apps/mcp/server.mjs [--allow-run]\n");
  process.exitCode = 1;
} else {
  try {
    // Hold the installed selection fixed until the host restarts this process.
    const index = loadIndex();
    serveStdio(() =>
      createServer(index, !portable && args[0] === "--allow-run"),
    );
  } catch {
    process.stderr.write(rebuild + "\n");
    process.exitCode = 1;
  }
}
