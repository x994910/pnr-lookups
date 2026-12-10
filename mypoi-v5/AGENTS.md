# MyPOI v5

Before each change, run `node tests/regression.cjs` and record the engine
version and results. After the change, repeat the same checks. For a new
engine, also run `node tests/regression.cjs pnr-engine-VERSION.js` against
the candidate bundle. Add fictional regression coverage for changed behavior.

The command runs the parser suite and the Edge workflow. Use Node.js 22 or
later and desktop Edge. Set `MYPOI_EDGE` if Edge is installed outside the
default Windows location. Use only fictional passenger data and mocked
workplace services. A passing local run does not authorize a release.
