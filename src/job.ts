import type { Job } from "./package.ts";
export const maxImage = 20 * 1024 * 1024;
export const maxText = 200000;
export function transform(
  text: string,
  ops: Extract<Job, { kind: "text" }>["steps"],
) {
  if (text.length > maxText) throw Error("Text is too long.");
  let lines = text.split(/\r\n?|\n/);
  for (const op of ops) {
    switch (op) {
      case "trim":
        lines = lines.map((s) => s.trim());
        break;
      case "unique":
        lines = [...new Set(lines)];
        break;
      case "nonempty":
        lines = lines.filter((s) => s.trim());
        break;
      case "sort":
        lines.sort();
        break;
      case "uppercase":
        lines = lines.map((s) => s.toUpperCase());
        break;
      case "lowercase":
        lines = lines.map((s) => s.toLowerCase());
        break;
    }
  }
  return lines.join("\n");
}
