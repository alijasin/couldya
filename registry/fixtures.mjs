// Maintainer-owned cases. Only synthetic data may appear in these fixtures.
import examples from "./examples.json" with { type: "json" };

const invalidJSON = "Invalid JSON. Enter one complete JSON value.";

const badQuote =
  "Invalid CSV quoting. Quote the whole field and double any quotes inside it.";
const uneven =
  "Uneven CSV rows. Give every row the same number of fields, including empty cells.";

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
  "csv-to-json": [
    {
      name: "Duplicate headers, leading zeros, large IDs and a quoted comma",
      ...examples["csv-to-json"],
    },
    {
      name: "Keeps escaped quotes and embedded CRLF in a quoted cell",
      text: '"A""B","one\r\ntwo"\r\n"",""""\r\n',
      expected: '[["A\\"B","one\\r\\ntwo"],["","\\""]]',
    },
    {
      name: "Skips an initial BOM and preserves spaces, Unicode and trailing cells",
      text: '\ufeff"🍐",  x ,\r,é,',
      expected: '[["🍐","  x ",""],["","é",""]]',
    },
    {
      name: "Keeps interior blank records without inventing a final row",
      text: "a\n\nb\n",
      expected: '[["a"],[""],["b"]]',
    },
    { name: "Empty input has zero rows", text: "", expected: "[]" },
    {
      name: "Rejects unclosed quotes",
      text: 'a,b\n1,"private',
      expected: badQuote,
    },
    {
      name: "Rejects a quote within an unquoted field",
      text: 'a"b',
      expected: badQuote,
    },
    {
      name: "Rejects characters after a closing quote",
      text: '"a"b,c',
      expected: badQuote,
    },
    { name: "Rejects a short row", text: "a,b\r\nc", expected: uneven },
    {
      name: "Rejects an extra empty column",
      text: "a,b\nc,d,",
      expected: uneven,
    },
    {
      name: "Accepts exactly 10,000 single-cell rows",
      text: "0\n".repeat(10000),
      expected: "[" + Array(10000).fill('["0"]').join(",") + "]",
    },
    {
      name: "Accepts a result exactly at the output limit",
      text: "x".repeat(199994),
      expected: '[["' + "x".repeat(199994) + '"]]',
    },
    {
      name: "Rejects excess cells without partial output",
      text: ",".repeat(10000),
      expected:
        "Too many CSV cells. Use at most 10,000 cells including headers.",
    },
    {
      name: "Rejects oversized JSON after escaping",
      text: "\\".repeat(100000),
      expected: "JSON output too large. Convert fewer rows or shorter fields.",
    },
  ],
  "duplicate-lines": [
    {
      name: "Reports first-seen items before earlier repeats",
      ...examples["duplicate-lines"],
    },
    {
      name: "Counts empty lines and mixed line endings",
      text: "\r\n A \r\n\t\rA\nA\r",
      expected: '"A" × 3 · lines 2, 4, 5',
    },
    {
      name: "Preserves case, inner spaces and Unicode composition",
      text: " A  B\nA B\na b\né\ne\u0301\n🪴\n🪴 ",
      expected: '"🪴" × 2 · lines 6, 7',
    },
    {
      name: "Quotes special characters and treats keys as text",
      text: '__proto__\na\t"b"\n__proto__\na\t"b"',
      expected: '"__proto__" × 2 · lines 1, 3\n"a\\t\\"b\\"" × 2 · lines 2, 4',
    },
    {
      name: "Ignores whitespace-only lines",
      text: "\n \n\t\n\n",
      expected: "No duplicate lines.",
    },
    {
      name: "Accepts 5,000 distinct entries",
      text: Array.from({ length: 5000 }, (_, i) => String(i)).join("\n"),
      expected: "No duplicate lines.",
    },
    {
      name: "Rejects excess entries without a partial report",
      text: "x\n".repeat(5001),
      expected: "Too many entries. Use at most 5,000 nonblank lines.",
    },
    {
      name: "Counts original lines across a full input of mostly blanks",
      text: "Z" + "\n".repeat(199998) + "Z",
      expected: '"Z" × 2 · lines 1, 199999',
    },
    {
      name: "Rejects excessive escaped output",
      text: ("a" + "\u0001".repeat(34000) + "b\n").repeat(2),
      expected: "Report too large. Use shorter entries or fewer lines.",
    },
  ],
  "duplicate-json-keys": [
    {
      name: "Reports both positions without keys or values",
      ...examples["duplicate-json-keys"],
    },
    {
      name: "Compares decoded names across mixed line endings",
      text: '{\r\n  "a" \n :1,\r\t"\\u0061":2}',
      expected: '[{"first":"2:3","repeat":"4:2"}]',
    },
    {
      name: "Keeps nested and sibling objects separate",
      text: '{"x":{"x":1},"z":[{"x":1},{"x":0}]}',
      expected: "[]",
    },
    {
      name: "Restores the parent after a nested repeat",
      text: '{"a":{\n"x":1,"x":2},\n"a":3}',
      expected:
        '[{"first":"2:1","repeat":"2:7"},{"first":"1:2","repeat":"3:1"}]',
    },
    {
      name: "Links every repeat to the first empty name",
      text: '{"":1,"":2,"":3}',
      expected:
        '[{"first":"1:2","repeat":"1:7"},{"first":"1:2","repeat":"1:12"}]',
    },
    {
      name: "Skips quoted punctuation and respects case",
      text: '{"A":"} \\"a\\":2 {","a":0}',
      expected: "[]",
    },
    {
      name: "Counts UTF-16 columns and ordinary prototype names",
      text: '{"__proto__":"😀","__proto__":2}',
      expected: '[{"first":"1:2","repeat":"1:19"}]',
    },
    { name: "Accepts one scalar", text: "true", expected: "[]" },
    {
      name: "Rejects malformed input before reporting",
      text: '{"a":1,"a":2,}',
      expected: invalidJSON,
    },
    {
      name: "Accepts exactly 3,000 keys",
      text:
        "{" +
        Array.from({ length: 3000 }, (_, i) => '"' + i + '":1').join(",") +
        "}",
      expected: "[]",
    },
    {
      name: "Rejects excess keys without a partial report",
      text: "{" + '"a":0,'.repeat(3000) + '"a":1}',
      expected: "Too many object keys. Use at most 3,000 keys.",
    },
  ],
  "json-formatter": [
    {
      name: "Public order with nested items and a large ID",
      ...examples["json-formatter"],
    },
    {
      name: "Keeps repeated numeric keys, negative zero and exponents",
      text: '{"9":-0,"2":6.02E+023,"9":1e999}',
      expected: '{\n  "9": -0,\n  "2": 6.02E+023,\n  "9": 1e999\n}',
    },
    {
      name: "Preserves string punctuation, escaped quotes, spaces and Unicode",
      text: ' ["a \\" b","end\\\\","\\u0020\\t\\n\\/","🍐  {,}:[]"] ',
      expected:
        '[\n  "a \\" b",\n  "end\\\\",\n  "\\u0020\\t\\n\\/",\n  "🍐  {,}:[]"\n]',
    },
    {
      name: "Compacts empty containers and formats adjacent values",
      text: '\t[ { \n }, [\r\n ],true,false,null,{"a":[ ]} ]',
      expected:
        '[\n  {},\n  [],\n  true,\n  false,\n  null,\n  {\n    "a": []\n  }\n]',
    },
    {
      name: "Leaves a top-level scalar intact",
      text: " \r\n-12.00E-02\t",
      expected: "-12.00E-02",
    },
    { name: "Rejects multiple values", text: "1 2", expected: invalidJSON },
    {
      name: "Rejects a trailing comma without quoting the input",
      text: '{"private":1,}',
      expected: invalidJSON,
    },
    { name: "Rejects blank input", text: "\t\n ", expected: invalidJSON },
    {
      name: "Accepts exactly 200,000 output units",
      text: '["' + "x".repeat(199992) + '"]',
      expected: '[\n  "' + "x".repeat(199992) + '"\n]',
    },
    {
      name: "Refuses one extra output unit without a partial result",
      text: '["' + "x".repeat(199993) + '"]',
      expected:
        "Formatted JSON exceeds 200,000 characters. Use a smaller or less nested value.",
    },
    {
      name: "Bounds indentation expansion",
      text: "[".repeat(32) + "0,".repeat(3200) + "1" + "]".repeat(32),
      expected:
        "Formatted JSON exceeds 200,000 characters. Use a smaller or less nested value.",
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
