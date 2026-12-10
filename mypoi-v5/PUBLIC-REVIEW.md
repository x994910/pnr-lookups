# Public v5 review pages

Open RI.html and choose Proceed to POI to transfer the current passenger once to a separate MyPOI.html window in the same folder. Both pages can also open independently.

These pages verify the public runtime through review-latest.json. The older engine-latest.json pointer continues to serve earlier clients. To check the loader and engine, run node sync-loader.cjs --check, node build.cjs 1.0.7 --check and node tests/review-worker.cjs from this directory.

The public pages start with no workplace service endpoints, score calibration or Decision options. A local deployment may supply MyPOIReviewSettings before the application script runs in each page. The optional scoring object contains a weights map keyed by checklist value and a bands array with min, max, key and label. The optional decisions array supplies the selectable strings. Unconfigured scores display a dash. Decision stays blank until an option is selected. Keep deployment settings outside the public repository.

The public worker supports shared-arrival age checks and distinct cancellation evidence. It does not include the private deployment worker or certify every deployment-specific prefill.
