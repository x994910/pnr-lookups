# MyPOI v3

The GitHub-updating review copy uses one local HTML. On open it reads engine-latest.json from the mypoi-v3-latest branch. The manifest specifies the engine and lookup/template assets at a Git commit and their SHA-384 hashes. It checks compatibility and the exact asset bytes before loading the engine in an isolated worker. Once loaded, one release is used for the whole open page session. Close and reopen to pick up updates.

The GitHub branch is the trust source for this copy. A branch editor could change both the manifest and assets. Hashes detect inconsistent or damaged downloads. They do not provide independent authorization. Keep write access limited and review manifest updates. The engine worker has no page DOM or clipboard access and runs under a network-blocking policy. The parent handles the existing internal office lookups, clipboard and form workflow.

Engine 1.0.3 combines the TIF additional-name correction with the duplicate passport correction. See RULES.md. The pinned copies remain available for fallback. Test the new copy on the managed work computer and use the pinned fallback while workplace approval is pending.

## Interdiction email contacts

Keep each airline's To and airline-specific CC recipients on its airline row in
inter-cont.txt. Add a row such as `ALO, DXB, first@example.invalid; second@example.invalid`
to add port-wide CC recipients to every configured airline at DXB. Remove the row
when the port has no ALO coverage, or remove an individual address when the
officer changes. Commas and semicolons are supported between CC addresses.

## Future updates

1. Run `node tests/regression.cjs` before editing to capture the baseline. Change the v3 source or reference data and add synthetic regression coverage as appropriate.
2. Repeat `node tests/regression.cjs` after editing. For a new engine, build and verify the versioned bundle, then run `node tests/regression.cjs pnr-engine-VERSION.js` against it. Run `node sync-loader.cjs --check` if the loader changes.
3. Commit the reviewed files. Run node make-latest.cjs COMMIT VERSION engine-latest-next.json, then replace engine-latest.json with that generated manifest and commit it. Publish both commits. No office HTML change is needed for compatible engine or asset changes.
4. Reopen the local HTML to confirm the displayed version. For rollback, regenerate the pointer for an earlier reviewed commit and version. A missing or failed download stops analysis. Use the separate pinned fallback copy when needed.

The regression command uses Node.js 22 or later and local Edge (`MYPOI_EDGE` can override its location). It runs parser checks and opens the actual HTML with fictional input, local release assets, and mocked office services and clipboard. Record the engine version and before/after results in the Notion playbook.

## Releasing from your phone

Open this conversation in ChatGPT Work on your phone and ask Codex to use
`x994910/pnr-lookups` in the cloud. Describe the bug with a synthetic example,
ask Codex to test a new engine on `mypoi-v3-latest`, and approve advancing the
release manifest after reviewing the result. That branch is what the office
HTML follows. Engineers can commit and publish through the GitHub connection
without a desktop checkout. Close and reopen the office HTML to use a newly
published release. Never include live passenger records in the conversation or
repository.
