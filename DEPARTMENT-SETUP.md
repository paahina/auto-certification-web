# Certificate Automation — department setup

This guide connects the React app to your department’s n8n instance. **Preview Recipients** reads a Google Sheet. **Generate** copies one Google Slides template, fills one slide per recipient, and returns an editable deck. A staff member can open the deck and resize a long name before printing.

## 1. Prepare three Google files

Use a department-controlled Google account for the n8n connections.

1. **Template:** Create a Google Slides presentation with the certificate design on the first slide. A one-slide template is simplest. Put these exact tokens in editable text boxes: `[CERTIFICATE_TITLE]`, `[INTRO_TEXT]`, `[NAME]`, `[DESCRIPTION]`, `[DATE]`, `[PLACE]`. Static text can sit beside a token, for example `Held on [DATE]`. Copy the presentation ID between `/d/` and `/edit` in its URL.
2. **Output folder:** Create a Google Drive folder for generated decks. Copy the folder ID after `/folders/` and before any `?`. The connected account needs permission to copy the template and create files in this folder. Give staff who will adjust names edit access to the output. Public sharing is unnecessary.
3. **Test sheet:** Create a Google Sheet with a tab named `Recipients`. Put `Name` in cell A1 and two sample names in A2 and A3. The connected account needs read access. Keep its sharing URL for step 7.

## 2. Import the two workflows separately

In the department’s n8n project, create a blank workflow. Open the **⋯** menu, choose **Import from File**, select the first file below, and save. Create a **second blank workflow** and repeat for the other file. [n8n import instructions](https://docs.n8n.io/workflows/export-import/)

| File in the project root | Purpose |
| --- | --- |
| `n8n_WORKFLOWCertificates - Preview Recipients.json` | Loads names when staff click **Load recipients** |
| `n8n_WORKFLOWCertificates - Generate.shared-template.json` | Creates the editable Slides deck when staff confirm generation |

## 3. Connect the department’s credentials

Open each node listed below and select or create its credential in **Parameters**. The exported credential names refer to the original workspace. Use the department’s own connections.

| Workflow and node | What to select |
| --- | --- |
| Preview → **Preview Request Webhook** and Generate → **Generate Request** | Use the **same Header Auth** credential in both. Set the header name to `X-Webhook-Token` and the value to a new long random secret. Keep this value for step 6. |
| Preview → **Read Sheet Range** | **Google OAuth2 API** with scope `https://www.googleapis.com/auth/spreadsheets.readonly`. Allow HTTP requests to `sheets.googleapis.com` if the credential restricts domains. |
| Generate → **Copy Template** | **Google Drive OAuth2 API**. Sign in with the account from step 1. |
| Generate → **Read Template Slides**, **Duplicate Slides**, **Read Deck Slides**, **Fill Slide**, **Remove Failed Slides** | On each, select **Generic Credential Type → OAuth2 API**. Reuse one department Slides credential across all five nodes. |

**For the custom Google OAuth connections:**

1. In Google Cloud Console, select the department project. Under **APIs & Services → Library**, enable Google Sheets API, Google Drive API, and Google Slides API.
2. Configure the OAuth consent screen for the department. Under **Google Auth Platform → Clients**, create a **Web application** client. Copy the **OAuth Redirect URL** shown by each custom n8n credential into the client’s **Authorized redirect URIs**. Register each distinct URL exactly as shown. If using an external app in Testing, add the connecting account as a test user. Coordinate production consent settings with the department admin to avoid recurring test-token expiry. [n8n Google setup guide](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/)
3. Paste the Google **Client ID** and **Client Secret** into the custom credentials in n8n. For the generic Slides credential, use the values below. Save, connect the account, and approve access. Offline access allows n8n to renew expired access tokens. [Google OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server)

| Generic Slides credential field | Value |
| --- | --- |
| Grant Type | Authorization Code |
| Authorization URL | `https://accounts.google.com/o/oauth2/v2/auth` |
| Access Token URL | `https://oauth2.googleapis.com/token` |
| Scope | `https://www.googleapis.com/auth/presentations` |
| Auth URI Query Parameters | `access_type=offline&prompt=consent` |

## 4. Point Generate at the department template

Open **Generate → Config → JSON**. Replace **templateId** and **outputFolderId** with the two IDs from step 1. Set **filePrefix** to the desired naming prefix, for example `Certificates - `. Keep the existing **placeholders** object. All certificate types use this one template.

Open **Copy Template**. The export targets **My Drive**. If your output folder belongs to a Shared Drive, select that drive and verify the destination folder before testing.

## 5. Publish and copy both production URLs

Save and publish both workflows (activate them if your n8n version uses that label). Open **Preview Request Webhook**, choose **Production URL**, and copy it. Repeat for **Generate Request**.

The imported paths start with `test-`; that is part of their names. A production URL can end in `/webhook/test-generate-certificates`. The temporary listener uses `/webhook-test/`. Copy the URLs displayed by the department instance. Published production webhooks work without clicking **Execute workflow**.

## 6. Connect the web app

On the computer running the app, install Node.js 22.12 or newer with npm. In the project folder beside `package.json`, create **.env.local** with these three lines. Replace the example values.

```dotenv
N8N_PREVIEW_RECIPIENTS_URL=https://YOUR-INSTANCE/webhook/test-preview-recipients
N8N_GENERATE_CERTIFICATES_URL=https://YOUR-INSTANCE/webhook/test-generate-certificates
N8N_WEBHOOK_TOKEN=YOUR-DEPARTMENT-HEADER-AUTH-SECRET
```

Keep this file private. The app’s server adds the secret to outgoing requests. Leave the variable names exactly as shown. A missing webhook URL makes the local server return sample data for that operation.

Open a terminal in that folder and run:

```sh
npm ci
npm run dev
```

Open the local address printed in the terminal. Restart the dev server after changing the environment file. On Windows PowerShell, use `npm.cmd` if PowerShell blocks `npm.ps1`.

**Hosting for the whole department:** The included API routes run in Vite’s development server. Uploading the built `dist` folder alone will display the form but cannot forward requests. A shared deployment needs a server handling `POST /api/recipients/preview` and `POST /api/certificates/generate` with the forwarding logic from `vite.config.ts` and the same three server-side variables.

## 7. Verify the handoff

1. **One recipient:** Choose a certificate, enter a place and name, review, and generate. Click **Open editable certificate deck**. Confirm the department design, recipient name, intro, description, date, and place are present. Verify the deck is in the output folder and a staff editor can change the name’s font size.
2. **Two recipients from Sheets:** Choose **Batch from Google Sheets**, paste the test sheet URL, use tab `Recipients` and column `A`, then load both names. Generate once. Expect **one deck with two filled slides**. The current app supports up to 10 selected recipients per request.
3. **Certificate objects:** Add or edit a certificate type and refresh the app. These settings are stored in that browser’s local storage. Staff using a different browser or computer maintain their own list.

## If a check fails

| Symptom | First check |
| --- | --- |
| Webhook 404 or works only after clicking Execute | Confirm both workflows are published and the corresponding environment variable contains the department’s Production URL. Restart the app server. |
| Unauthorized at the webhook | Compare the Header Auth value with `N8N_WEBHOOK_TOKEN` and check the header name is `X-Webhook-Token`. |
| Forbidden at Copy Template | Check the account selected on **Copy Template**, the template ID, permission to copy, and write access to the destination folder and drive. |
| Expired token with no refresh token | Open the credential on the failing node. For generic OAuth, set the offline query parameters in step 3, then reconnect and approve consent. |
| Preview fails or names are missing | Check spreadsheet sharing, exact tab name, name column, and the `Name` header in row 1. |
| Success shown but no editable deck opens | Open the matching Generate execution. Check **Finalize Response → body → presentationUrl**, the configured output folder, and the staff member’s Drive access. |
