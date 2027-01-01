# Desktop OMR engine

The scanner uses OMRKit's OpenCV-based detector with the generated
`phase3_print_omr` layout (10-digit registration number, six-digit roll
number, 20 questions, A-D, 200 dpi). It preserves leading zeroes and
classifies non-six-digit or non-ASCII roll values as unclear instead of
returning them as student identities. The matching template fixture is
generated from the same sheet specification as the print engine.

Set up the scanner environment with `npm run omr:setup` from `apps/desktop`.
The Tauri scanner prefers that environment and otherwise uses `python` from
`PATH`. A scan image must carry a valid server-signed QR token; QR identity is
verified before OMRKit reads bubbles.

The scanner accepts image files only: PNG, JPEG, or WebP. PDFs are print
artifacts and are not accepted as scanner input.

Each reserved paper includes its ordered exam-set question IDs. In the desktop
print screen, provide a local JSON question bank keyed by those IDs; a paper
cannot be generated if any reserved question body is missing. The saved paper
manifest maps the sheet's 20 answer fields back to that exact question order.

After scanning, the desktop keeps the scan payload and WebP archive in its
durable outbox. Use **Sync pending scans** to upload each archive to its
authorized storage key and then submit the mapped responses. Failed uploads or
ingests remain retryable under the same scan ID.

The API must set `DESKTOP_CORS_ORIGINS` to the exact desktop webview origins
that may call it (comma-separated). HTTPS origins and loopback HTTP origins are
accepted; wildcard and non-loopback HTTP origins are rejected. Keep production
origins narrowly scoped and include local development origins only where
needed.
