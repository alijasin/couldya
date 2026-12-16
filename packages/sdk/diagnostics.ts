import type { Tool } from "@couldya/protocol";

export type ScriptDiagnostic = {
  message: string;
  syntax?: "json";
  line?: number;
  column?: number;
  atEnd?: true;
};

/** Classify only exact matches declared by the selected script. */
export function getDiagnosticDetails(
  tool: Tool,
  result: string,
  input: string,
): ScriptDiagnostic | null {
  if (tool.recipe.kind !== "script") return null;
  const match = tool.recipe.diagnostics?.find((d) => d.text === result);
  if (!match) return null;
  if (match.syntax !== "json") return { message: match.text };

  const details: ScriptDiagnostic = { message: match.text, syntax: "json" };
  // Parser errors may quote input. Only use numeric coordinates or an end hint.
  try {
    JSON.parse(input);
  } catch (e) {
    if (e instanceof SyntaxError) {
      const pos = /\(line ([1-9]\d*) column ([1-9]\d*)\)$/.exec(e.message);
      if (
        pos &&
        Number(pos[1]) <= input.length + 1 &&
        Number(pos[2]) <= input.length + 1
      )
        return { ...details, line: Number(pos[1]), column: Number(pos[2]) };
      if (e.message === "Unexpected end of JSON input")
        return { ...details, atEnd: true };
    }
  }
  return details;
}

export function getDiagnostic(tool: Tool, result: string, input: string) {
  const details = getDiagnosticDetails(tool, result, input);
  if (!details) return null;
  if (details.line && details.column)
    return (
      details.message +
      " Check line " +
      details.line +
      ", column " +
      details.column +
      "."
    );
  if (details.atEnd) return details.message + " Check the end of the input.";
  return details.message;
}
