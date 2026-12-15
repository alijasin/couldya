import { z } from "zod";
import {
  maxPackage,
  maxText,
  maxImage,
  maxImagePixels,
  maxImageSide,
  imageTypes,
} from "./limits.ts";
export { maxPackage, maxText, maxImage } from "./limits.ts";
export const steps = [
  "trim",
  "nonempty",
  "unique",
  "sort",
  "uppercase",
  "lowercase",
] as const;
const format = z.enum(["webp", "jpeg", "png"]);
export const maxOutputKB = z.number().int().min(1).max(20_000);
const side = z.number().int().min(1).max(maxImageSide);
const position = z.number().int().min(0).max(100);
const dimensions = { width: side, height: side };
const resize = z
  .union([
    z.strictObject({ ...dimensions, mode: z.enum(["fit", "pad"]) }),
    z.strictObject({
      ...dimensions,
      mode: z.literal("crop"),
      x: position,
      y: position,
    }),
  ])
  .refine(
    (s) => s.width * s.height <= maxImagePixels,
    "Use at most 25 megapixels.",
  );
export type Resize = z.infer<typeof resize>;
const quality = z.number().int().min(1).max(100);
export const imageOptions = z
  .strictObject({
    format,
    limitKB: maxOutputKB.optional(),
    resize: resize.optional(),
    quality: quality.optional(),
  })
  .refine(
    (s) => s.format !== "png" || s.quality === undefined,
    "PNG has no quality setting.",
  );
const label = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u, "Remove invisible control characters");
export const schema = z.strictObject({
  schema: z.literal(1),
  id: z
    .string()
    .max(48)
    .regex(
      /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, digits and internal hyphens",
    ),
  name: label(52),
  version: z
    .string()
    .regex(
      /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/,
      "Use a version like 1.0.0",
    ),
  description: label(160),
  permissions: z.array(z.never()).max(0),
  recipe: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("image"),
      formats: z
        .array(format)
        .min(1)
        .max(3)
        .refine((a) => new Set(a).size === a.length, "Remove repeated formats")
        .meta({ uniqueItems: true }),
      quality,
      maxOutputKB: maxOutputKB.optional(),
      resize: resize.optional(),
    }),
    z.strictObject({
      kind: z.literal("text"),
      steps: z.array(z.enum(steps)).min(1).max(10),
    }),
    z.strictObject({
      kind: z.literal("script"),
      diagnostics: z
        .array(
          z.strictObject({
            text: label(160),
            syntax: z.literal("json").optional(),
          }),
        )
        .min(1)
        .max(8)
        .optional(),
      source: z
        .string()
        .trim()
        .min(1)
        .max(12000)
        .regex(/^[^\0]+$/),
    }),
  ]),
});
export type Tool = z.infer<typeof schema>;

// Explicit allowlist. Neither script source nor recipe steps belong in discovery.
export function describeTool(value: Tool) {
  const { id, version, name, description, permissions, recipe } =
    validateTool(value);
  const common = {
    id,
    version,
    name,
    description,
    permissions,
    kind: recipe.kind,
  };
  if (recipe.kind === "image") {
    return {
      ...common,
      input: {
        type: "image" as const,
        mediaTypes: imageTypes,
        maxBytes: maxImage,
        maxPixels: maxImagePixels,
        maxSide: maxImageSide,
      },
      output: {
        type: "image" as const,
        formats: recipe.formats,
        defaultFormat: recipe.formats[0],
        defaultQuality: recipe.quality,
        ...(recipe.resize && { resize: recipe.resize }),
        ...(recipe.maxOutputKB !== undefined && {
          maxOutputKB: recipe.maxOutputKB,
        }),
      },
    };
  }
  return {
    ...common,
    input: { type: "text" as const, maxCodeUnits: maxText },
    output: {
      type: "text" as const,
      ...(recipe.kind === "script" &&
        recipe.diagnostics && { diagnostics: recipe.diagnostics }),
    },
  };
}

const digest = z.string().regex(/^[a-f0-9]{64}$/);

// Keep the generator and clients on the same v1 paths and metadata.
export function discoveryEntry(tool: Tool, manifestSha256: string) {
  const metadata = describeTool(tool);
  return {
    ...metadata,
    page: "../../tools/" + metadata.id + "/",
    manifest: "./manifests/" + metadata.id + ".json",
    manifestSha256: digest.parse(manifestSha256),
  };
}
export type DiscoveryEntry = ReturnType<typeof discoveryEntry>;

export const reportSchema = z.strictObject({
  version: z.literal(1),
  runnerBuild: digest,
  sdkSha256: digest,
  browser: z.string().min(1).max(100),
  results: z.array(
    z.strictObject({
      id: schema.shape.id,
      version: schema.shape.version,
      manifestSha256: digest,
      checks: z
        .array(
          z.strictObject({
            name: label(160),
            passed: z.literal(true),
          }),
        )
        .min(1),
    }),
  ),
});
export type QualityReport = z.infer<typeof reportSchema>;
export type Format = z.infer<typeof format>;
export type Input =
  { text: string } | { file: File; format?: Format; quality?: number };
export type Job =
  | {
      kind: "image";
      file: File;
      format: Format;
      quality: number;
      maxOutputKB?: number;
      resize?: Resize;
    }
  | { kind: "script"; text: string; source: string }
  | { kind: "text"; text: string; steps: (typeof steps)[number][] };
export function packageSchema() {
  return z.toJSONSchema(schema, { io: "input" });
}
export function validateTool(data: unknown): Tool {
  const raw = JSON.stringify(data);
  if (typeof raw !== "string") throw Error("Expected a utility manifest.");
  return parsePackage(raw);
}
export function parsePackage(raw: string): Tool {
  if (new TextEncoder().encode(raw).length > maxPackage)
    throw Error("Packages must be 16 KB or smaller.");
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error(
      "Invalid JSON. Check your package for missing quotes or commas.",
    );
  }
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  if (issue.path[0] === "permissions")
    throw Error("No extra permissions allowed. Set permissions to [].");
  throw Error(
    (issue.path.join(".") || "Package") + ": " + issue.message.slice(0, 200),
  );
}
