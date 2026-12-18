
<img width="562" height="530" alt="image" src="https://github.com/user-attachments/assets/fb25b7a7-1eef-4b90-bdc9-e5d60efc9b7d" />

# Azure Enterprise IAM Lab

A local employee portal built with React, TypeScript and Vite. All employee records, department details and announcements are fictional. No Azure account or cloud resources are needed.

## Run locally

Use Node.js 22.12+ or 20.19+ with npm. From the repository root, run

```sh
cd frontend
npm ci
npm run dev
```

Open the URL Vite prints, normally http://localhost:5173/. Choose **Continue as Alex Morgan** to open the dashboard. Visit Profile, IT, HR, Finance or Admin from the navigation. The sign-out icon in the header clears the tab's demo session. Stop the server with Ctrl+C.

Run `npm run build` inside `frontend/` to type-check the app and generate `dist/`. Run `npm run preview` to preview that build.

## Authentication

Login uses a browser session flag for the demo. Every page, including the read-only Admin preview, is available to any demo user. There is no identity verification or access enforcement. Use only fictional data.

The MSAL browser and React packages are installed. `frontend/src/auth.ts` defines a configuration factory that the demo never calls. No credentials or environment files are needed to run it.

For a future Entra ID integration, copy `frontend/.env.example` to `frontend/.env.local` and supply public client and tenant IDs. Never put secrets in Vite variables. The integration will still need a registered redirect URI matching the app origin, an initialized MSAL client, a React provider and sign-in and sign-out handling. Enforce authorization on the server before exposing protected data.

## Repository layout

- `frontend/` contains the portal, styles and MSAL configuration.
- `docs/` holds documentation and screenshots.
- `scripts/` is reserved for automation.
- `terraform/` is reserved for infrastructure code.
