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
// Editorial fields only. Runtime form values and arbitrary destinations are excluded.
export const taskPageSchema = z.strictObject({
  slug: z
    .string()
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  toolId: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(80),
  summary: z.string().trim().min(1).max(200),
  steps: z.array(z.string().trim().min(1).max(240)).min(2).max(5),
  recipeHash: z.string().max(80).optional(),
});
const format = z.enum(["webp", "jpeg", "png"]);
export const maxOutputKB = z.number().int().min(1).max(20_000);
const side = z.number().int().min(1).max(maxImageSide);
const position = z.number().int().min(0).max(100);
const dimensions = { width: side, height: side };
const withinPixelBudget = (s: { width: number; height: number }) =>
  s.width * s.height <= maxImagePixels;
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
  .refine(withinPixelBudget, "Use at most 25 megapixels.");
export const imageDimensions = z
  .strictObject(dimensions)
  .refine(withinPixelBudget);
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
const key = z
  .string()
  .regex(/^[a-z][a-zA-Z0-9_]{0,31}$/)
  .refine(
    (v) => !Object.hasOwn(Object.prototype, v) && v !== "prototype",
    "Choose a non-reserved field key.",
  );
const field = { key, label: label(64) };
const control = z.discriminatedUnion("type", [
  z.strictObject({ ...field, type: z.literal("text") }),
  z.strictObject({ ...field, type: z.literal("boolean") }),
  z
    .strictObject({
      ...field,
      type: z.literal("number"),
      min: z.number().optional(),
      max: z.number().optional(),
    })
    .refine(
      (f) => f.min === undefined || f.max === undefined || f.min <= f.max,
      "Invalid number range.",
    ),
  z.strictObject({
    ...field,
    type: z.literal("choice"),
    options: z
      .array(label(64))
      .min(2)
      .max(16)
      .refine((a) => new Set(a).size === a.length, "Duplicate choice."),
  }),
]);
export type Field = z.infer<typeof control>;
const valuesSchema = z.record(
  key,
  z.union([z.string().max(maxText), z.number(), z.boolean()]),
);
export type Values = z.infer<typeof valuesSchema>;
export const functionCases = z
  .array(
    z.strictObject({
      name: label(64),
      values: valuesSchema,
      expected: z.string().max(maxText),
    }),
  )
  .min(1)
  .max(5);
export type FunctionCase = z.infer<typeof functionCases>[number];

export function validateValues(fields: Field[], input: unknown): Values {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).length !== fields.length
  )
    throw Error("Provide exactly the declared fields.");
  const values: Values = {};
  let length = 0;
  for (const f of fields) {
    if (!Object.hasOwn(input, f.key)) throw Error("Missing field: " + f.key);
    const v = (input as Record<string, unknown>)[f.key];
    if (
      f.type === "number" &&
      typeof v === "number" &&
      Number.isFinite(v) &&
      (f.min === undefined || v >= f.min) &&
      (f.max === undefined || v <= f.max)
    ) {
      values[f.key] = v;
    } else if (f.type === "boolean" && typeof v === "boolean") {
      values[f.key] = v;
    } else if (
      typeof v === "string" &&
      (f.type === "text" || (f.type === "choice" && f.options.includes(v)))
    ) {
      length += v.length;
      if (length > maxText)
        throw Error("Combined text exceeds 200,000 characters.");
      values[f.key] = v;
    } else throw Error("Invalid value for field: " + f.key);
  }
  return values;
}

const source = z
  .string()
  .trim()
  .min(1)
  .max(12000)
  .regex(/^[^\0]+$/);
export const functionRecipe = z
  .strictObject({
    kind: z.literal("function"),
    fields: z.array(control).min(1).max(12),
    source,
    examples: functionCases,
  })
  .superRefine(({ fields, examples }, ctx) => {
    if (new Set(fields.map((f) => f.key)).size !== fields.length) {
      ctx.addIssue({ code: "custom", message: "Field keys must be unique." });
      return;
    }
    examples.forEach(({ values, name }, i) => {
      try {
        validateValues(fields, values);
      } catch {
        const mismatch = fields.find(
          (f) =>
            f.type === "choice" &&
            !f.options.some((option) => option === values[f.key]),
        );
        ctx.addIssue({
          code: "custom",
          path: ["examples", i],
          message: mismatch
            ? `Example #${i + 1} “${name}” needs a valid option for ${mismatch.key}. Check its expected result too.`
            : "Example values must match the fields.",
        });
      }
    });
  });
export type FunctionRecipe = z.infer<typeof functionRecipe>;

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
    functionRecipe,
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
      source,
    }),
  ]),
});
export type Tool = z.infer<typeof schema>;
export const functionSchema = schema.extend({ recipe: functionRecipe });
export type FunctionTool = z.infer<typeof functionSchema>;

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
  if (recipe.kind === "function")
    return {
      ...common,
      input: {
        type: "form" as const,
        fields: recipe.fields,
        maxCodeUnits: maxText,
      },
      output: { type: "text" as const },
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

// Editorial metadata travels separately from the executable manifest.
const identity = z.strictObject({
  id: schema.shape.id,
  manifestSha256: digest,
});
export const listingSchema = identity.extend({
  credit: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{C}]+$/u),
  remixOf: identity.optional(),
  keywords: z.array(label(32)).max(8).optional(),
});
export type Listing = z.infer<typeof listingSchema>;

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

// V1 reports use a strict {name, passed} shape. Keep the existing wire labels.
export const functionCheckLabels = {
  author: "Author · ",
  review: "Review · ",
} as const;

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
  | { values: Values }
  | { text: string }
  | { file: File; format?: Format; quality?: number };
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
  | { kind: "function"; values: Values; source: string }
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
