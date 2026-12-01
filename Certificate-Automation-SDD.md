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

**React → n8n → certificates in Google Drive**

- React calls the n8n webhooks directly from the browser. n8n serves as the backend for recipient loading, certificate generation, and batch status.
- n8n reads recipient names from Google Sheets for review. On submission, it generates certificates from the exact recipient list confirmed in React, uploads the results to Google Drive, and returns the results or a batch ID for status lookup.
- Before connecting the live frontend, confirm browser access to the n8n webhooks, including operator authentication and cross-origin access if the frontend and n8n use different origins. Keep Google credentials in n8n and shared secrets out of the React bundle.

## Workflow and ownership

The operator enters event details, reviews recipients, confirms generation, and checks the result. Version 1 uses a single page with **Event Details**, **Recipients**, and **Results** sections and a confirmation step before submission.

Google Sheets supplies recipient names. The frontend owns form validation, recipient selection, confirmation, and feedback. The existing n8n workflow generates the certificates, saves them to Google Drive, and cleans up temporary Slides copies. When a deployment uses a fixed Sheet and Drive folder, configure them in n8n so the operator does not have to enter them for each batch.

## Requirements and acceptance criteria

| ID | Phase | Requirement | Acceptance criteria |
|---|---|---|---|
| CERT-001 | MVP | **Event details.** Collect certificate type, event date, place, and description once per batch. Offer Attendance, Completion, and any additional configured certificate types. | Leaving a required field blank or entering an invalid date shows a field-level error and blocks confirmation. Valid details are shared by every selected recipient. |
| CERT-002 | MVP | **Recipient review.** Load names from Google Sheets, show the loaded and selected counts, flag apparent duplicate names, and let the operator exclude or re-include individual rows for this batch. | With duplicate names and a blank row, matching names are flagged and remain independently selectable, while the blank row is excluded. Unchecking a row updates the selected count and leaves the Sheet unchanged. An empty selection or failed load blocks generation and provides a recovery action. |
| CERT-003 | MVP | **Batch confirmation.** Show the certificate type, event details, and selected recipient count before submission. Use a button such as **Generate 42 certificates** and disable repeat submission while the request is pending. | Reviewing 42 selected recipients displays the matching button count. Editing the details or selection requires an updated confirmation. Double-clicking creates one submission. Generation uses the reviewed names and selection even if the Sheet is edited after review. |
| CERT-004 | MVP | **Generation results.** Show submission and processing state, then show succeeded and failed counts and a link to the Google Drive output folder when those details are returned. Show affected recipient names when n8n returns individual failures. | For a batch with two successes and one failure, the UI shows those totals and the folder link. A returned row-level error identifies the affected recipient. If the status is unavailable, the UI reports that status as unknown and preserves the entered details. |
| CERT-005 | Follow-up | **One-certificate preview.** Render a sample for a selected recipient using the current details and the template used for generation. | The operator can inspect wording and the layout of a long name before submission. Changing the selected name or event details updates the preview. Previewing creates no final batch outputs. |
| CERT-006 | Follow-up | **Reuse a previous batch.** Open a previous batch and copy its type, date, place, and description into a new editable draft. Load fresh names from Google Sheets. | If the source Sheet has changed since the original batch, the new draft shows current names. The operator can edit the copied fields and must review and confirm the new batch. |
| CERT-007 | Follow-up | **Retry failed certificates.** Offer a retry for failed recipients in a completed batch using its original details and recipient snapshot. | For two successful and one failed recipient, retry processes only the failed recipient. If that retry succeeds, totals become three succeeded and zero failed, with one final output per recipient. An unresolved attempt is checked before it becomes eligible for retry. |

## Implementation sequence and integration dependencies

1. **Form.** Implement CERT-001 first. Before wiring generation, confirm the existing n8n trigger, expected field names and date format, configured certificate types, and response shape. Use sample data to verify the UI while checking the live contract.
2. **Recipient review and submission.** Implement CERT-002 and CERT-003. Expose an n8n webhook to read names from the Sheet and accept the reviewed recipient snapshot at the generation webhook. Use a recipient identifier independent of the display name so two people with identical names remain separate. Use a stable submission identifier so a repeated request cannot start a second batch. Confirm status before resubmitting when a request times out.
3. **Results.** Implement CERT-004. The integration must report batch status, available counts, and the Drive folder URL. If n8n acknowledges the request before generation finishes, use a batch identifier with a status lookup. Treat per-recipient failure details as optional in the MVP. Keep integration credentials in n8n.
4. **Follow-up features.** Implement preview once the correct template can be rendered independently. Add batch history for reuse and durable per-recipient output and failure records for retry. Confirm how those records will be stored before implementing history or retry.

## Definition of done

Run each phase’s acceptance criteria with sample recipients. For MVP acceptance, also verify a test batch end to end through Google Sheets, n8n, and Google Drive. Check the rendered names and event details, confirm the output link and counts match Drive, and confirm temporary copies are cleaned up. Record pass or fail against each requirement ID.
