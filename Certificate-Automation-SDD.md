# FrontEnd Certificate Automation — SDD specification

Scope approved for planning on 30 November 2026. Implementation and acceptance tests are pending. This document records the frontend requirements and the workflow capabilities they depend on.

## Frontend technology stack

- Use React (ReactJS) with TypeScript in strict mode. Use `.tsx` for React components and `.ts` for modules without JSX.
- Use Vite for local development and production builds on Linux.
- Define TypeScript types for event details, recipient selections, and n8n request and response payloads. Run the TypeScript type check and the Vite production build before frontend acceptance.

## UI/UX design tokens

Use the OPAT palette supplied from `app/resources/css/app.css`. The hex values below are the supplied rounded mixes. Define semantic CSS variables in `:root` and override the theme-specific values in `.dark`. Map Tailwind utilities to those variables so components use the same role names in both themes.

### Shared brand palette

| Variant | Primary orange | Secondary navy |
|---|---|---|
| Base | #F06A23 | #2F3179 |
| Tint 1 (85% base + white) | #F28044 | #4E508D |
| Tint 2 (70% base + white) | #F59765 | #6D6FA1 |
| Tone 1 (88% base + neutral) | #E67031 | #3C3D7D |
| Tone 2 (72% base + neutral) | #D87744 | #4D4E82 |
| Shade 1 (85% base + black) | #CC5A1E | #282A67 |
| Shade 2 (70% base + black) | #A84A19 | #212255 |

Neutral mix for the tone ramps is `#9B999A`.

### Theme roles and Tailwind utilities

| Role | Light | Dark | Tailwind utility |
|---|---|---|---|
| Canvas | #F3F3F4 | #12131F | `bg-canvas` |
| Surface | #FFFFFF | #1C1D2E | `bg-surface` |
| Subtle | #FAFAFA | #161724 | `bg-subtle` |
| Line | #E4E3E4 | #2E2F42 | `border-line` |
| Line strong | #B8B7B8 | #3D3E52 | `border-line-strong` |
| Ink | #1C1C2E | #F0F0F2 | `text-ink` |
| Muted | #545356 | #B5B4B5 | `text-muted` |
| Faint | #767478 | #9B999A | `text-faint` |
| Primary interactive | #F06A23 | #F06A23 | `bg-primary` |
| Primary interactive hover | #CC5A1E | #F28044 | `hover:bg-primary-hover` |
| Primary surface | #FDE7DC | #4B2E2C | `bg-primary-surface` |
| Primary on surface | #1C1C2E | #F0F0F2 | `text-primary-on-surface` |
| On primary | #FFFFFF | #FFFFFF | `text-on-primary` |
| Primary emphasis | #A84A19 | #F28044 | `text-primary-emphasis` |
| Secondary shell | #2F3179 | #282A67 | `bg-secondary` |
| Secondary shell deep | #212255 | #212255 | |
| On secondary | #F4F4F8 | #ECECF5 | `text-on-secondary` |
| On secondary muted | #DDDDE9 | #C0C0D8 | `text-on-secondary-muted` |
| OK | #137A43 | #4CCB84 | `text-ok` |
| OK soft | #E6F4EC | #10301F | `bg-ok-soft` |
| Warn | #9A5B00 | #F2B14C | `text-warn` |
| Warn soft | #FDF3E1 | #33250C | `bg-warn-soft` |
| Bad | #B42318 | #F38B82 | `text-bad` |
| Bad soft | #FDECEA | #3A1513 | `bg-bad-soft` |
| Idle | #545356 | #B5B4B5 | `text-idle` |
| Idle soft | #F0EFEF | #252636 | `bg-idle-soft` |

Use canvas for the page, surface for form panels and inputs, primary for the generation action, and primary surface for selected rows. Use semantic status colors alongside text labels for success, warnings, errors, and neutral states. Check text and control contrast in both themes during frontend acceptance, including the supplied white-on-orange button pairing.

## Integration architecture

**React → app backend → n8n → Google Slides and Google Drive**

React calls the app backend. Configure `N8N_PREVIEW_RECIPIENTS_URL`, `N8N_GENERATE_CERTIFICATES_URL`, and `N8N_WEBHOOK_TOKEN` on the server. The backend sends the token as `X-Webhook-Token` to each webhook. Google credentials stay in n8n. Use explicitly enabled mock mode locally, visibly labeled “Mock mode”, without calling either webhook or creating files.

## Workflow and ownership

Keep the existing Figma-aligned layout and form steps. Step 2 defaults to **Single recipient**. Require a full name, trim only surrounding whitespace, and preserve capitalization, punctuation, accents, and internal spacing in review and submission.

In **Batch from Google Sheets**, show Google Sheets URL, sheet tab name, name column (default A), and **Load recipients**. Keep the preview in React memory for the current form session. Clear it on source field or mode changes, including when a previous request is in flight. Ignore responses for invalidated previews. Show the 10-recipient test limit and each excluded row and reason. Keep duplicate names independently selectable by source row. Review the exact selected list with type, description, date, and place. Disable Generate while submitting.

## Requirements and acceptance criteria

| ID | Phase | Requirement | Acceptance criteria |
|---|---|---|---|
| CERT-001 | MVP | **Event details.** Collect certificate type, event date, place, and description once per batch. Offer Attendance, Completion, and any additional configured certificate types. | Leaving a required field blank or entering an invalid date shows a field-level error and blocks confirmation. Valid details are shared by every selected recipient. |
| CERT-002 | MVP | **Recipient entry and review.** Support single name entry and Google Sheets preview with a 10-recipient test limit. | Single is selected by default and rejects whitespace-only input. Batch preview skips blank rows, flags duplicate names without merging them, and identifies limit exclusions. Changing the URL, tab, or column clears the preview and requires a reload. An empty selection or failed preview blocks generation. |
| CERT-003 | MVP | **Batch confirmation.** Review event details and the exact selected recipients, and disable repeat submission while pending. | A single typed name is submitted as a list of one. Edits require fresh confirmation. Double-clicking starts one in-flight submission. Editing the Sheet after preview has no effect on generation. |
| CERT-004 | MVP | **Generation results.** Show generated, skipped, and failed outcomes, with a Drive link per successful PDF when available. | Partial success shows per-recipient outcomes and links only for available PDFs. Transport failure preserves the draft and distinguishes an unknown outcome from a confirmed failure. |
| CERT-005 | Follow-up | **One-certificate preview.** Render a sample for a selected recipient using the current details and the template used for generation. | The operator can inspect wording and the layout of a long name before submission. Changing the selected name or event details updates the preview. Previewing creates no final batch outputs. |
| CERT-006 | Follow-up | **Reuse a previous batch.** Open a previous batch and copy its type, date, place, and description into a new editable draft. Load fresh names from Google Sheets. | If the source Sheet has changed since the original batch, the new draft shows current names. The operator can edit the copied fields and must review and confirm the new batch. |
| CERT-007 | Follow-up | **Retry failed certificates.** Offer a retry for failed recipients in a completed batch using its original details and recipient snapshot. | For two successful and one failed recipient, retry processes only the failed recipient. If that retry succeeds, totals become three succeeded and zero failed, with one final output per recipient. An unresolved attempt is checked before it becomes eligible for retry. |

## App and n8n contracts

Use JSON POST requests. The following routes and field names define this handoff. The app rejects malformed requests before forwarding them. It accepts only HTTPS Google Sheets file URLs on `docs.google.com` with a `/spreadsheets/d/<id>` path, extracts the ID, and ignores query strings and fragments. Normalize the supplied column to uppercase letters, validate it as a single column, and construct an A1 range that begins at row 1 and has no ending row. Double embedded apostrophes and single-quote tab names when needed to preserve literal sheet names. The first cell must be `Name` after trimming. Source row numbers are one-based. Accept the first 10 valid names in source order and report additional eligible rows as `LIMIT_EXCEEDED`. Report empty rows returned by the read as `BLANK_NAME`. Keep duplicate names as separate rows.

### Preview Recipients

Browser → app `POST /api/recipients/preview`:

```json
{"spreadsheetUrl":"https://docs.google.com/spreadsheets/d/example_id/edit","sheetTab":"Training Attendees","nameColumn":"b"}
```

App → Preview Recipients webhook:

```json
{"spreadsheetId":"example_id","range":"'Training Attendees'!B1:B","limit":10}
```

For a simple tab and column A, an example range is `Recipients!A1:A`. The webhook returns a JSON preview. The app passes the normalized result to React and adds `mock: true` when using fixtures.

```json
{"limit":10,"recipients":[{"id":"row-2","name":"Ana Reyes","sourceRow":2},{"id":"row-4","name":"Luis Cruz","sourceRow":4}],"skipped":[{"sourceRow":3,"reason":"BLANK_NAME"}]}
```

Missing or incorrect header returns HTTP 422 with `{"error":{"code":"INVALID_NAME_HEADER","message":"The first cell in the selected column must be Name."}}`. Return clear errors for invalid URLs, unavailable sheets or tabs, and upstream failures. This webhook creates no files.

### Generate Certificates

Browser → app `POST /api/certificates/generate`:

```json
{"certificateType":"attendance","description":"Safety workshop","date":"2026-12-01","place":"Manila","recipients":[{"id":"single","name":"Ana Reyes"}]}
```

Batch recipients use the same structure and may carry `sourceRow`. Require one to ten recipients and unique recipient IDs. The app adds a request ID as shown below and sends the exact reviewed list, in order, to the Generate Certificates webhook. Keep sheet URLs and ranges out of the generation request.

```json
{"requestId":"7dc7cfe5-e9e1-4971-905d-094a6ffd5322","certificateType":"attendance","description":"Safety workshop","date":"2026-12-01","place":"Manila","recipients":[{"id":"single","name":"Ana Reyes"}]}
```

The webhook echoes the request ID and returns one outcome per submitted recipient. The app returns the result to React and marks mock responses. A mock success does not represent a PDF in Drive.

```json
{"requestId":"7dc7cfe5-e9e1-4971-905d-094a6ffd5322","results":[{"id":"single","name":"Ana Reyes","status":"generated","driveUrl":"https://drive.google.com/file/d/example_pdf/view"}]}
```

Supported statuses are `generated`, `skipped`, and `failed`. Include a human-readable `reason` for skipped or failed outcomes and a per-file `driveUrl` when available. Display preview exclusions separately from generation outcomes. Do not automatically retry a timed-out generation request with an unknown outcome.

## n8n handoff

1. **Preview Recipients.** Add a POST webhook with header authentication for `X-Webhook-Token`. Read the submitted spreadsheet ID and open-ended range with the existing Google Sheets credentials. Check the first cell for `Name`. Preserve row positions when mapping names, record skipped rows with reasons, apply the test limit, and respond once with the preview. Use only read operations.
2. **Generate Certificates.** Add a POST webhook with the same header authentication and validate the payload. Replace the generation path’s spreadsheet input with one item per submitted recipient, carrying the request ID and event fields. Map the certificate type to the configured Slides template. Reuse the existing copy, placeholder replacement, PDF export, Drive upload, and temporary-copy cleanup steps. Collect each outcome and return one JSON response after processing the submitted list. Configure the Google account to access the input Sheet, Slides template, and output folder as applicable.
3. **Local verification.** First exercise both recipient modes with mock fixtures, including source changes, duplicate rows, test-limit exclusions, and partial failure. After the n8n update, set the server-side test webhook URLs and verify one typed name produces one PDF, two sheet names produce two PDFs, and preview creates no files. Edit the Sheet after preview and verify the output names still match the reviewed list.

## Definition of done

Verify all applicable acceptance criteria, the strict TypeScript check, lint, and the Vite production build. Record mock and live results separately. CERT-005 through CERT-007 remain follow-up scope.
