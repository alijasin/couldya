// Maintainer-owned cases. Only synthetic data may appear in these fixtures.
import examples from "./examples.json" with { type: "json" };

const invalidJSON = "Invalid JSON. Enter one complete JSON value.";

export const fixtures = {
  "compare-lists": [
    { name: "Public fruit list example", ...examples["compare-lists"] },
    {
      name: "Drops duplicates and keeps first occurrences in each group",
      text: "z\nc\nz\nb\na\nc\n\nb\ny\nc\nx\ny",
      expected:
        "Only in A (2)\nz\na\n\nOnly in B (2)\ny\nx\n\nIn both (2)\nc\nb",
    },
    {
      name: "Trims items and accepts Windows lines and repeated blank lines",
      text: "\r\n pear \r\n\t\r\n\r\npear\u00a0\r\n",
      expected: "Only in A (0)\n\nOnly in B (0)\n\nIn both (1)\npear",
    },
    {
      name: "Preserves case and internal spaces",
      text: "Tea\nred  apple\n\ntea\nred apple",
      expected:
        "Only in A (2)\nTea\nred  apple\n\nOnly in B (2)\ntea\nred apple\n\nIn both (0)",
    },
    {
      name: "Compares Unicode and special names as literal text",
      text: "🫐\r__proto__\r\rconstructor\r🫐",
      expected:
        "Only in A (1)\n__proto__\n\nOnly in B (1)\nconstructor\n\nIn both (1)\n🫐",
    },
    {
      name: "Explains a missing second list",
      text: "pear\napple\n\n ",
      expected:
        "Enter two nonempty lists, one item per line, with a blank line between the lists.",
    },
    {
      name: "Flags a third list instead of merging it",
      text: "pear\n\napple\n\nplum",
      expected:
        "Found more than two lists. Remove blank lines within each list.",
    },
  ],
  "json-minifier": [
    { name: "Public large order number example", ...examples["json-minifier"] },
    {
      name: "Preserves repeated keys, key order and number spelling",
      text: ' { "9": -0, "2": 1.2300, "9": 6.02E+023, "x": 1e999 } ',
      expected: '{"9":-0,"2":1.2300,"9":6.02E+023,"x":1e999}',
    },
    {
      name: "Preserves escapes, quoted spaces and Unicode",
      text: ' [ "a \\" b", "end\\\\", "\\u0020\\t\\n\\/", "🍐  蜜 梨" ] ',
      expected: '["a \\" b","end\\\\","\\u0020\\t\\n\\/","🍐  蜜 梨"]',
    },
    {
      name: "Removes tabs, spaces and line endings around nested values",
      text: '\r\n[\ttrue, false, \n null, { "a b" : [ ] } ]\r',
      expected: '[true,false,null,{"a b":[]}]',
    },
    { name: "Accepts a single scalar", text: " null\n", expected: "null" },
    {
      name: "Rejects multiple numbers before whitespace removal",
      text: "1 2",
      expected: invalidJSON,
    },
    {
      name: "Rejects a trailing comma without echoing input",
      text: '{"private example":1,}',
      expected: invalidJSON,
    },
    {
      name: "Rejects non-JSON whitespace outside strings",
      text: "[1,\u00a02]",
      expected: invalidJSON,
    },
    { name: "Rejects empty input", text: "", expected: invalidJSON },
  ],
  "word-counter": [
    { name: "Public six-word example", ...examples["word-counter"] },
    {
      name: "Whitespace only",
      text: " \n\t  ",
      expected: "0 words\nReading time: 0 min",
    },
    {
      name: "One word, singular",
      text: "Hello",
      expected: "1 word\nReading time: 1 min",
    },
    {
      name: "Mixed spaces, tabs and newlines",
      text: "  Zwei\tWörter\nund\u00a0mehr  ",
      expected: "4 words\nReading time: 1 min",
    },
    {
      name: "Reading time rounds up at 201 words",
      text: "word ".repeat(201),
      expected: "201 words\nReading time: 2 min",
    },
  ],
  "image-converter": [
    {
      name: "PNG retains an opaque color sample",
      format: "png",
      fill: "#ff0000",
      pixel: [255, 0, 0, 255],
    },
    {
      name: "PNG preserves transparency and dimensions",
      format: "png",
      pixel: [0, 0, 0, 0],
    },
    {
      name: "JPEG flattens transparency onto white",
      format: "jpeg",
      pixel: [255, 255, 255, 255],
    },
    {
      name: "WebP preserves transparency and dimensions",
      format: "webp",
      pixel: [0, 0, 0, 0],
    },
  ],
};
