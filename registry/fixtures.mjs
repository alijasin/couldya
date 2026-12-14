// Maintainer-owned cases. Only synthetic data may appear in these fixtures.
export const fixtures = {
  "word-counter": [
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
