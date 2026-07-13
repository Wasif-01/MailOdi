# MailOdi Google OAuth Verification Package

Last updated: 13 July 2026

## App Identity

| Field | Value |
| --- | --- |
| App name | MailOdi |
| Production domain | https://www.mailodi.com |
| Support email | support@mailodi.com |
| Homepage URL | https://www.mailodi.com |
| Privacy Policy URL | https://www.mailodi.com/privacy |
| Terms of Service URL | https://www.mailodi.com/terms |
| Data Deletion URL | https://www.mailodi.com/data-deletion |
| Authorized domain | mailodi.com |
| Production redirect URI | https://www.mailodi.com/api/gmail/callback |

## Requested OAuth Scopes

### Non-sensitive scopes

- `openid`
- `https://www.googleapis.com/auth/userinfo.email`
- `https://www.googleapis.com/auth/userinfo.profile`

These scopes identify the signed-in Google user and support the OAuth account connection flow.

### Restricted scope

- `https://www.googleapis.com/auth/gmail.readonly`

MailOdi requests Gmail read-only access only. MailOdi does not request send, compose, modify, delete, label, archive, or forwarding permissions.

## Gmail Readonly Justification

MailOdi uses the Gmail read-only scope to retrieve the signed-in user's email metadata and message content for user-facing features including priority classification, deadline and commitment detection, follow-up identification, sender-risk warnings, and editable reply-draft suggestions.

MailOdi does not send, delete, forward, label, archive, or otherwise modify Gmail messages. Users explicitly connect their Gmail account, can disconnect it at any time, and can export or delete the Gmail-derived data stored by MailOdi.

Narrower Gmail scopes are insufficient because MailOdi must list recent inbox messages and read their subject, sender, snippet, labels, and relevant content in order to provide these features.

## Why Narrower Scopes Are Insufficient

- MailOdi must list recent inbox messages to detect what arrived and keep the priority inbox current.
- MailOdi must read message metadata such as sender, subject, labels, timestamps, and thread/message IDs to rank priority and prevent duplicate imports.
- MailOdi must read snippets and relevant body content to detect deadlines, commitments, follow-ups, sender-risk cues, and reply context.
- Profile-only or email-only scopes cannot access Gmail message data.
- Gmail metadata-only access is not enough for commitment extraction, deadline wording, sender-risk warnings, or editable reply-draft suggestions.

## User Controls and Data Handling

- Users explicitly connect Gmail through Google OAuth.
- Users can disconnect Gmail from MailOdi settings or Google Account permissions.
- Users can export MailOdi-held data from settings.
- Users can delete MailOdi-held data from settings or request deletion through support@mailodi.com.
- MailOdi stores OAuth tokens encrypted server-side.
- MailOdi does not sell Gmail data.
- MailOdi does not use Gmail data for advertising.
- MailOdi does not send Gmail content to PostHog analytics.
- MailOdi does not intentionally send Gmail subject, snippet, body, sender, or reply draft content to analytics tooling.

## Reviewer Notes

MailOdi is an email operations assistant for users who want a safer priority inbox. The product connects to Gmail with read-only access, imports recent inbox messages, ranks what needs attention, detects commitments and deadlines, flags risky or unknown senders, and creates editable reply drafts that the user reviews manually.

MailOdi currently uses read-only Gmail access. It cannot send, delete, forward, archive, label, or modify Gmail messages. Reply drafts are displayed to the user for review and manual sending outside MailOdi.

The production app is available at https://www.mailodi.com. Public trust pages are available without login:

- Homepage: https://www.mailodi.com
- Privacy Policy: https://www.mailodi.com/privacy
- Terms of Service: https://www.mailodi.com/terms
- Contact: https://www.mailodi.com/contact
- Refund Policy: https://www.mailodi.com/refund
- Data Deletion: https://www.mailodi.com/data-deletion

## Demo Video Checklist

Record a concise screen capture showing:

1. Open https://www.mailodi.com.
2. Show the homepage and Gmail permission explanation.
3. Open Privacy Policy and confirm Gmail read-only, Limited Use, export, disconnect, and deletion language.
4. Open Terms of Service and Data Deletion pages.
5. Sign in to MailOdi.
6. Open the dashboard.
7. Click Connect Gmail.
8. Show Google OAuth consent screen with MailOdi branding and requested Gmail read-only permission.
9. Approve access.
10. Return to https://www.mailodi.com/dashboard.
11. Show MailOdi displaying priority emails, commitments, sender-risk checks, and editable reply drafts.
12. Open Settings.
13. Show Disconnect Gmail, Export MailOdi data, and Delete MailOdi data controls.
14. Explain that MailOdi cannot send, delete, forward, archive, label, or modify Gmail messages.

## Final Pre-submission Checklist

- [ ] App name is MailOdi in Google Cloud OAuth Branding.
- [ ] User support email is support@mailodi.com.
- [ ] Developer contact email includes support@mailodi.com.
- [ ] App logo is uploaded and matches MailOdi branding.
- [ ] Homepage is https://www.mailodi.com.
- [ ] Privacy Policy is https://www.mailodi.com/privacy.
- [ ] Terms of Service is https://www.mailodi.com/terms.
- [ ] Data deletion instructions are public at https://www.mailodi.com/data-deletion.
- [ ] Authorized domain includes mailodi.com.
- [ ] Production redirect URI is https://www.mailodi.com/api/gmail/callback.
- [ ] OAuth scopes include only required non-sensitive identity scopes and gmail.readonly.
- [ ] Public pages consistently use MailOdi spelling.
- [ ] Public pages consistently use support@mailodi.com.
- [ ] Demo video is recorded.
- [ ] Reviewer notes are ready.
- [ ] Localhost and temporary Vercel OAuth redirects are either removed from the production OAuth client or intentionally documented as temporary backup/testing entries.
