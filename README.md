# Persona Mail

A Neo-Brutalism temporary inbox interface built with Next.js App Router and TypeScript.

## Features
- Generate one temporary address
- View and auto-refresh inbox
- Read message text safely (email HTML is not rendered)
- Delete a message
- Basic OTP-like number detection from subjects
- Responsive layout

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Provider integration and important limitations

The server adapter in `app/api/email/route.ts` calls the Emailnator endpoints supplied for this project. It deliberately does not expose bulk generation. Provider access, response formats, availability, and permission to use these endpoints must be verified before launch. Emailnator's published terms prohibit scraping at scale and say free inboxes are public/shared. Do not launch this as a high-volume public proxy without written permission or an approved API plan.

The included in-memory rate limiter is best-effort only and is not durable across serverless instances. Before public production use, add a durable rate limit/WAF, abuse monitoring, and provider-approved access controls. Do not use temporary inboxes for sensitive accounts.

## Deploy

Import this repository into Vercel and deploy with the default Next.js settings. No environment variables are required for this initial adapter. A custom domain is optional.
