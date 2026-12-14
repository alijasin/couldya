import { z } from "zod";
export const steps = [
  "trim",
  "nonempty",
  "unique",
  "sort",
  "uppercase",
  "lowercase",
] as const;
const format = z.enum(["webp", "jpeg", "png"]);
const label = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u, "Remove invisible control characters");
const schema = z.strictObject({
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
  permissions: z.tuple([]),
  recipe: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("image"),
      formats: z
        .array(format)
        .min(1)
        .max(3)
        .refine((a) => new Set(a).size === a.length, "Remove repeated formats"),
      quality: z.number().int().min(1).max(100),
    }),
    z.strictObject({
      kind: z.literal("text"),
      steps: z.array(z.enum(steps)).min(1).max(10),
    }),
    z.strictObject({
      kind: z.literal("script"),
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
export type Format = z.infer<typeof format>;
export type Job =
  | { kind: "image"; file: File; format: Format; quality: number }
  | { kind: "script"; text: string; source: string }
  | { kind: "text"; text: string; steps: (typeof steps)[number][] };
export const maxPackage = 16384;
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
