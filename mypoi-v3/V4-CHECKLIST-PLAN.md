# MyPOI v4 checklist implementation plan

Baseline: `mypoi-v4` at `16bbe9fa5df349cf405a16659f4056abd351ef26`.

1. Add an inline checklist immediately below Booking Details. Use native checkboxes and visible state text. Scope selections to the active record and clear prepared transfers when the record or selection changes.
2. Keep the existing Copy POI action intact. Use a separate versioned transfer for explicitly confirmed checklist choices. Reject invalid, stale or unsupported transfers before changing anything.
3. Validate the workflow against a fictional offline mock. Check both directions of the mutually exclusive pair, keyboard access, record isolation, and failure cases for missing, repeated or disabled mock controls. Verify read-back before closing the mock editor.
4. Run the parser and browser regression suite before and after changes. Compare the legacy clipboard payload with a fixture containing multiline notes. Present the diff and test evidence for review before substantial implementation.
