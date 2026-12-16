# Request a public function listing

A link or a local save is enough for personal use. A listing adds a permanent page, a catalog entry, search and agent discovery. GitHub makes your account, pull request, package and examples public as soon as you submit them, even if the request is declined.

1. In [Couldya](https://alijasin.github.io/couldya/), preview a function and choose **Check examples**. Use one to five made-up examples. Read the source and remove private data. Keep the downloaded JSON under 16 KB with empty permissions.
2. Check the [catalog](https://alijasin.github.io/couldya/#/catalog) for similar work. For a remix, choose a new ID and copy the original ID and SHA-256 from **Remix credit** on its page. Explain what new case it solves. Near-duplicates may be better as an extra test or a search term.
3. Choose **Download package**. In a fork, add only that file at `registry/<id>.couldya.json`. [Open the registry on GitHub](https://github.com/alijasin/couldya/tree/master/registry) and use **Add file**. Leave the review records to maintainers.
4. Open a pull request. Include the task, public credit, any parent ID and digest, and explicit consent to MIT distribution and public indexing. If an agent helped, confirm that you reviewed its output and authorized this submission.

A maintainer reviews the request, checks attribution and tests additional inputs. Acceptance depends on a useful distinct task, understandable code, reproducible examples and compatible rights. Credit records the stated contributor. It does not authenticate identity.

## Propose a task page

Every approved utility gets a tool page. For a job people regularly pass to others, open **Request a public listing → Draft a task page** on the unlisted function. Enter a concrete title and two instructions. Check the generated JSON, including the package description, for private information. Paste it into the pull request description for separate review. Drafting alone sends nothing.

For an existing shared tool, use one entry from [tasks.json](registry/tasks.json) as a template. From a built checkout, run `npm run check:task < proposal.json` in a shell with stdin redirection. The checker validates one proposal against the built catalog and flags duplicate slugs and destinations. It does not publish. For a new function, the browser draft checks against the previewed package before it enters the catalog.

Maintainers should try the proposed handoff, check that the instructions and limits match the output, confirm consent, and add only distinct approved proposals to `registry/tasks.json`. Keep slugs stable. No form values, files, private links or keyword variants. A public page is eligible for discovery, with no ranking guarantee.

## Maintainer review

Use a trusted checkout of master with the [local build](README.md#verify-and-build). Inspect the diff as data. Reject unrelated changes, links, private examples, misleading metadata or missing consent. Never run a contributor's checkout, scripts or build configuration for this check. Save the single JSON file separately and run

```sh
npm run check:contribution -- path/to/candidate.couldya.json
```

This checks structure and runs the author examples in the offline browser with the local SDK. Compare the returned ID and normalized SHA-256 with the package you reviewed. Inspect the source even when all examples pass.

Add the approved file and a record in [registry/reviews.json](registry/reviews.json) together before merging. Record `consent: true` only after confirming the request. Include credit, the exact digest, optional task keywords and one to five independent tests with distinct inputs. For a remix include `"remixOf": {"id": "...", "manifestSha256": "..."}` referring to an earlier reviewed listing. Keep referenced parents available under their original IDs. Use a new ID for a derived version. Retain the pull request reference in commit history.

Run the production build and end-to-end suite. The Pages build repeats validation and both sets of bounded tests before deployment. Failed checks block publication. Passing cases describe specific behavior and cannot certify safety. An installed MCP client sees new listings after updating, rebuilding and restarting.
