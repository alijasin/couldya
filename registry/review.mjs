import { z } from "zod";
import {
  functionCases,
  listingSchema,
  validateValues,
} from "@couldya/protocol";
import { manifestSha256 } from "@couldya/sdk/catalog";

const review = listingSchema.extend({
  consent: z.literal(true),
  tests: functionCases,
});

// Maintainers own these records. A submitted manifest cannot grant itself a listing.
export async function reviewedListings(tools, records) {
  const pending = new Map(tools.map((tool) => [tool.id, tool]));
  if (pending.size !== tools.length) throw Error("Duplicate utility ID");
  const listings = [];
  for (const { tests, consent, ...listing } of z.array(review).parse(records)) {
    const tool = pending.get(listing.id);
    if (
      tool?.recipe.kind !== "function" ||
      (await manifestSha256(tool)) !== listing.manifestSha256
    )
      throw Error("Missing, duplicate or stale review for " + listing.id);
    const inputKey = (example) =>
      JSON.stringify(validateValues(tool.recipe.fields, example.values));
    const seen = new Set(tool.recipe.examples.map(inputKey));
    for (const example of tests) {
      const key = inputKey(example);
      if (seen.has(key))
        throw Error("Provide independent review inputs for " + listing.id);
      seen.add(key);
    }
    const parent = listing.remixOf;
    // Parents must already be reviewed, which also excludes self-references and cycles.
    if (
      parent &&
      !listings.some(
        (l) => l.id === parent.id && l.manifestSha256 === parent.manifestSha256,
      )
    )
      throw Error("Unknown or stale remix parent for " + listing.id);
    listings.push(listing);
    pending.delete(listing.id);
  }
  for (const tool of pending.values())
    if (tool.recipe.kind === "function")
      throw Error("No review for " + tool.id);
  return listings;
}
