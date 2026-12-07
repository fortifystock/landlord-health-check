# The Landlord Portfolio Health Check — Fortify Stock Ltd

A free lead-magnet assessment for residential landlords in England. It is plain HTML, CSS and JavaScript with one serverless function, and needs no build step.

```
index.html                 the page
css/styles.css             all styling
js/config.js               EDIT THIS: questions, scoring thresholds, advice, services, branding, copy
js/scoring.js              deterministic scoring engine (shared by the page and the server)
js/app.js                  user interface
netlify/functions/submit-assessment.mjs   secure submission endpoint (/api/submit-assessment)
netlify.toml               Netlify settings and security headers
privacy-policy.html        PLACEHOLDER: replace it, or point brand.privacyPolicyUrl to your real policy
tools/test-scoring.js      run `npm test` after editing config.js
tools/build-artifact.py    builds a single-file prototype (no backend) into dist/
```

## Editing content
Everything lives in `js/config.js`:
- **Questions**: 6 unscored profile questions and 20 scored questions, 4 per category. Every scored question needs exactly 5 options, best first, scored 4, 3, 2, 1, 0. `variants` show different wording for certain profiles, for example landlords with a fully managing agent.
- **Scoring**: category score = points ÷ 16 × 100. The overall score is the average of the five categories, so each one is worth 20 points. Bands are set in `bands` (overall) and `categoryBands` (per category).
- **Services**: each one has a `when` rule and is only shown when the rule is met. If no rule matches, the report says no outside support appears to be needed.
- **Branding**: `brand` holds the name, colours, contact details, privacy URL and booking URL. Set `showPrices: true` to show the "from" prices.

Run `npm test` afterwards to check that the structure is still valid.

## Deploying to Netlify
1. Put this folder in a GitHub repository. You can also use drag-and-drop, but Git is needed for the function's dependency to install.
2. In Netlify, go to **Add new project → Import from Git** and pick the repository. Leave the build command empty and set the publish directory to `.`. Netlify will read `netlify.toml`.
3. Under **Site configuration → Environment variables**, set `ALLOWED_ORIGIN` to your live URL (for example `https://healthcheck.fortifystock.com`).
4. Deploy. Under **Domain management**, add a subdomain such as `healthcheck.fortifystock.com`; Netlify issues HTTPS automatically.
5. Test it with your own email address before you publicise it.

To test locally: `npm install`, then `npx netlify dev`, then open the URL it prints.

## How submissions are captured securely
- The browser sends the answers to `/api/submit-assessment`. The **server recalculates** the scores and recommended services from the raw answers, so the stored results cannot be tampered with.
- Submissions are saved in a **private Netlify Blobs store** called `assessment-submissions`. It is not publicly readable: only server-side code and your Netlify account can access it. You can view it in the Netlify dashboard (Blobs) or with `npx netlify blobs:list assessment-submissions`.
- Each record contains: contact details, the consent wording and timestamp, marketing consent (true or false), profile answers, portfolio size, all answers, category and overall scores, priorities and recommended services.
- The page reports success **only** if the record was actually stored, and it only says a report was emailed if the email platform confirmed it.
- Protection: a size limit, origin check, honeypot field and validation. No personal data is kept in the browser's storage.
- Check where Netlify stores this data, and reflect it in your privacy policy (international transfers). If you need UK or EU-only storage, swap the Blobs call for a UK- or EU-hosted database, such as Supabase in an EU region, using a server-side key.

## Connecting an email platform (Brevo, built in)
Brevo is supported out of the box. Its UK-friendly pricing includes transactional email.
1. Create a Brevo account, verify your sending domain (`fortifystock.com`) and a sender address.
2. Create two lists: **Health check reports** (everyone) and **Marketing** (consented only).
3. Under **Contacts → Settings → Contact attributes**, create: `HC_SCORE`, `HC_COMPLIANCE`, `HC_TIME`, `HC_FINANCIAL`, `HC_SYSTEMS`, `HC_SUSTAINABILITY` (number); `HC_BAND`, `HC_PORTFOLIO_SIZE`, `HC_SERVICES`, `HC_DATE` (text); `HC_MARKETING_CONSENT` (boolean).
4. Add these Netlify environment variables: `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `BREVO_REPORT_LIST_ID`, `BREVO_MARKETING_LIST_ID`, and optionally `NOTIFY_EMAIL` (to be told about each new lead) and `BREVO_TEMPLATE_ID` (to use your own designed template instead of the built-in report email).
5. Redeploy. Each submission then emails the personalised report, creates or updates the contact, and adds them to the Marketing list **only** if they ticked the box. Build any nurture sequence in Brevo as an automation triggered by the Marketing list, never the reports list.

**Other platforms** (MailerLite, Kit, ActiveCampaign, HubSpot, a CRM or Google Sheets): set `AUTOMATION_WEBHOOK_URL` (and `AUTOMATION_WEBHOOK_SECRET`) to a Zapier, Make or n8n webhook. It receives the full record, so you can route it anywhere. Check the secret header in your workflow, and keep the marketing-consent field driving which list or tag is applied.

## Before going live
- Replace the privacy policy placeholder and set `brand.privacyPolicyUrl` and `brand.bookingUrl`.
- Have the question wording and disclaimer reviewed against your own compliance position. Rules change: review `config.js` whenever legislation does (for example, when the PRS Database and Landlord Ombudsman go live).
- Agree a retention period and delete old records accordingly.
