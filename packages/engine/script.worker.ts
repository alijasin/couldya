import variant from "@jitl/quickjs-singlefile-browser-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import { maxText } from "@couldya/protocol/limits";
import type { Job } from "@couldya/protocol";

type ScriptJob = Extract<Job, { kind: "script" | "function" }>;

async function execute(job: ScriptJob) {
  const { source } = job;
  const parameter = job.kind === "script" ? "text" : "values";
  const argument = job.kind === "script" ? job.text : job.values;
  if (typeof argument === "string" && argument.length > maxText)
    throw Error("Text is too long.");
  const engine = await newQuickJSWASMModuleFromVariant(variant);
  const vm = engine.newContext();
  try {
    vm.runtime.setMemoryLimit(8 * 1024 * 1024);
    vm.runtime.setMaxStackSize(256 * 1024);
    const deadline = performance.now() + 1000;
    vm.runtime.setInterruptHandler(() => performance.now() >= deadline);

    // Both compilation and execution happen in the guest. Register no host
    // functions or module loader. Never marshal guest objects or exceptions.
    const result = vm.evalCode(
      "(function (" +
        parameter +
        ') {\n"use strict";\n' +
        source +
        "\n})(" +
        JSON.stringify(argument) +
        ")",
      "utility.js",
      { type: "global" },
    );
    if (result.error) {
      result.error.dispose();
      throw Error(
        performance.now() >= deadline
          ? "Time limit reached."
          : "Script failed. Check its syntax, inputs and memory use.",
      );
    }
    const output = result.value;
    try {
      if (vm.typeof(output) !== "string")
        throw Error("The utility must return plain text.");
      const length = vm
        .getProp(output, "length")
        .consume((handle) => vm.getNumber(handle));
      if (!Number.isSafeInteger(length) || length > maxText)
        throw Error("Output exceeds 200,000 characters.");
      const value = vm.getString(output);
      if (value.length !== length)
        throw Error("Output contains unsupported characters.");
      return value;
    } finally {
      output.dispose();
    }
  } finally {
    vm.dispose();
  }
}

self.onmessage = async ({ data }: MessageEvent<ScriptJob>) => {
  try {
    self.postMessage({ result: await execute(data) });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Could not run script.",
    });
  }
};
