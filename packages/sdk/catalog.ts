import { parsePackage, validateTool, type Tool } from "@couldya/protocol";
const prefix = "couldya:v1:";
export function createCatalog(
  data: unknown,
  options: { storage?: () => Storage } = {},
) {
  if (
    !data ||
    typeof data !== "object" ||
    !("version" in data) ||
    data.version !== 1 ||
    !("tools" in data) ||
    !Array.isArray(data.tools)
  )
    throw Error("Expected a v1 catalog.");
  const shared = new Map<string, Tool>();
  for (const entry of data.tools) {
    const tool = validateTool(entry);
    if (shared.has(tool.id)) throw Error("Duplicate utility ID: " + tool.id);
    shared.set(tool.id, tool);
  }
  function storage() {
    if (!options.storage) throw Error("Local storage is not enabled.");
    return options.storage();
  }
  function listLocal() {
    if (!options.storage) return [];
    const store = storage();
    const tools: Tool[] = [];
    for (const key of Object.keys(store)) {
      if (!key.startsWith(prefix)) continue;
      const raw = store.getItem(key);
      if (!raw) continue;
      try {
        const tool = parsePackage(raw);
        if (key === prefix + tool.id && !shared.has(tool.id)) tools.push(tool);
      } catch {
        /* Ignore corrupted entries without hiding valid tools. */
      }
    }
    return tools;
  }
  function list(local = listLocal()) {
    return [
      ...Array.from(shared.values(), (t) => structuredClone(t)),
      ...local.filter((t) => !shared.has(t.id)),
    ];
  }
  function get(id: string) {
    const found = shared.get(id) ?? listLocal().find((tool) => tool.id === id);
    if (!found) throw Error("Unknown utility: " + id);
    return structuredClone(found);
  }
  function edit(tool: Tool, previous?: Tool) {
    if (shared.has(tool.id))
      throw Error("This ID belongs to a shared utility. Use another ID.");
    const store = storage();
    const key = prefix + tool.id;
    if (store.getItem(key) !== (previous ? JSON.stringify(previous) : null))
      throw Error("The catalog changed. Refresh and retry.");
    return { store, key };
  }
  function publishLocal(entry: Tool, previous?: Tool) {
    const tool = validateTool(entry);
    const { store, key } = edit(tool, previous);
    store.setItem(key, JSON.stringify(tool));
  }
  function removeLocal(tool: Tool) {
    const { store, key } = edit(tool, tool);
    store.removeItem(key);
  }
  return {
    list,
    get,
    isShared: (id: string) => shared.has(id),
    listLocal,
    publishLocal,
    removeLocal,
  };
}
