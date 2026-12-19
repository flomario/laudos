# Google Drive configuration (optional)

Laudos can store report attachments in Google Drive. This is optional;
local storage works out of the box.

## 1. Create your own OAuth client

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and
   create or select a project.
2. Enable the Google Drive API.
3. Create an OAuth 2.0 client ID (Web application) and note the
   **Client ID** and **Client Secret**.

## 2. Generate a refresh token

Use the [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/)
with your own client credentials and the Drive scope used by the app
(`https://www.googleapis.com/auth/drive.file`), then exchange the
authorization code for tokens and copy the **Refresh Token**.

## 3. Choose a Drive folder

Create a folder in Google Drive for the attachments and copy its ID from
the folder URL: `https://drive.google.com/drive/folders/<FOLDER_ID>`.

## 4. Configure Laudos

Provide the values through environment variables — never commit real
credentials to the repository:

```bash
GOOGLE_CLIENT_ID=<your-client-id>
GOOGLE_CLIENT_SECRET=<your-client-secret>
GOOGLE_REFRESH_TOKEN=<your-refresh-token>
GOOGLE_FOLDER_ID=<your-folder-id>
```

Alternatively, enter them in the in-app Settings page, or run
`backend/seed_google_drive.py`, which reads the same environment variables
and stores them in the database settings.

> If a credential is ever committed or shared, treat it as compromised:
> revoke the refresh token and reset the client secret in Google Cloud
> Console, then generate new values.
