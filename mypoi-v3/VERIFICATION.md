# MyPOI v3 verification

- All 44 inherited parser and calculation tests passed.
- The build reproduced the checked-in bundle and the HTML integrity value.
- A local file opened in Microsoft Edge fetched the published engine from GitHub on Analyse. An incorrect integrity value was rejected, a subsequent retry succeeded, and another analysis reused the loaded engine.
- For a synthetic two-passenger overnight itinerary, v2 and v3 produced identical form values and all five clipboard payloads. The browser test substituted the internal port service, contact responses and clipboard API. It exercised passenger switching and observed HTTPS GET requests without PNR data.
- Managed office browser policy, the external bookmarklet, live internal services and the real clipboard destination still require workplace acceptance.

## Engine 1.0.1

- Isolate bookings and message-level itinerary fallback between UNH messages. Explicit non-PNRGOV message types are skipped. Fragment parsing remains supported.
- Leave a DOCS record unassigned when its explicit reference is missing from the booking or conflicts with the referenced traveller. Warn for manual review.
- Use only the selected locator's creation date and exclude bags explicitly assigned to a different flight.
- Six new synthetic regression tests cover these changes. Cancellation-only updates, check-in TRI correlation and sender-specific date or route policy need separate cases.

## Engine 1.0.2 (Case #2)

- Baseline revision `4f7f91de819579a7794f1087cdd7893f9e4cb604` contained engine 1.0.1 with Git blob SHA `8cc540fca2a9ba9013fa30484897d9b3f3941a45`. All 50 v3 tests passed in Node.js 24.22.3. Four of the 12 new tests failed on that engine.
- Engine 1.0.2 passed all 62 v3 tests and the build check reproduced the bundle and SHA-384 pin. All 44 v2 tests also passed. The new tests cover both record orders, duplicate reference tokens and record copies, conflicting passport numbers, issuers and expiry dates, absent corroboration, genuine DOCS names with title-like endings and Case #1 reference rejection.
- Chromium 156.0.8078.79 reproduced the warning and blank document fields on 1.0.1. On 1.0.2 it showed Alice, TEST0001, 12/01/1990, Female and New Zealand without the false warning, including in reverse record order. A conflicting expiry still triggered the warning and a mismatched explicit reference was still rejected.
- Chromium rejected altered engine bytes before execution, then accepted the original bytes on retry and reused the loaded engine. Both versions produced byte-identical output for all five clipboard actions on an unaffected two-passenger fixture, including the 29-field POI prefix, raw PNR and separator. Passenger switching passed, and observed data requests were GETs with no PNR data.
- Chromium policy blocked file navigation in this environment. The browser test served the unmodified HTML through an intercepted loopback URL and provided local fixtures for GitHub responses, internal ports, contacts and clipboard writes. Managed Edge with the local file, bookmarklet, internal services and real clipboard still needs workplace acceptance. The earlier five-passenger comparison was supplied from an adapted environment and was outside this native run.
