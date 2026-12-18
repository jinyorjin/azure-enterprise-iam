# Haru Employee Portal

This React and TypeScript application uses Vite and MSAL Browser for single-tenant Microsoft Entra sign-in. The portal displays sample department records. It has no backend or demo authentication.

## Run locally

Use Node.js 22.12+ or 20.19+ and npm. From the repository root, run `cd frontend` and `npm ci`. Copy `.env.example` to `.env.local` only if the local file is missing.

| Setting in frontend/.env.local | Value from Haru Employee Portal |
| --- | --- |
| VITE_ENTRA_CLIENT_ID | Application (client) ID from the registration overview |
| VITE_ENTRA_TENANT_ID | Directory (tenant) ID from the registration overview |
| VITE_ENTRA_REDIRECT_URI | http://localhost:5173 |

Use the existing single-tenant registration. The redirect URI must match the **Single-page application** platform entry. In Enterprise applications, keep **Assignment required** set to **Yes** and assign users or groups to the app roles below. Entra enforces assignment at sign-in. The portal cannot set or verify this directory policy. Leave implicit grants disabled.

Git ignores `.env.local`. Vite publishes client-side variables in the bundle. Never put passwords, client secrets or private keys in them.

Run `npm run dev`, open [the portal](http://localhost:5173) and select **Sign in with Microsoft**. Restart Vite after changing settings. Port 5173 must be available. For a production preview stop the dev server first, then run `npm run build` and `npm run preview -- --port 5173 --strictPort`.

## Authentication and session lifecycle

1. `src/auth.ts` configures the tenant-specific Microsoft authority. MSAL Browser uses OpenID Connect and the OAuth 2.0 authorization code flow with PKCE. The requested identity scopes are `openid`, `profile` and `email`. No Graph call is required.
2. `src/AuthGate.tsx` waits for MSAL initialization and redirect processing before mounting the portal. The app checks the account tenant, ID token tenant, audience and expiry. An invalid or missing session cannot display protected pages.
3. MSAL caches the account in tab-scoped session storage. The portal checks expiry on a timer and when the page resumes. **Sign out** hides the portal, clears the active account and calls MSAL logout with the account. Complete the Microsoft redirect to finish signing out. Other tabs may retain their sessions.
4. The header and profile use the returned account name, initials and username. The email claim is optional. If absent, the profile says so and shows the username separately. Identity fields never grant permissions.

## Route policy

React Router uses browser history. Vite serves the application shell on direct page requests. The Static Web Apps navigation fallback rewrites non-asset and non-API routes to index.html. MSAL returns to the registered root, then the portal restores the requested local path from application state before applying the same role checks. Unknown paths display 404 Not Found after sign-in.

`src/App.tsx` matches exact values from the ID token's `roles` array. The same list controls sidebar links, dashboard cards, department announcements and direct URL paths. Multiple roles combine. Admin grants only the Admin page. A missing, malformed or unrecognized role list grants no department access.

| Route | Required role |
| --- | --- |
| /, /profile | Any signed-in user |
| /it | IT.Access |
| /hr | HR.Access |
| /finance | Finance.Access |
| /admin | Portal.Admin |

A signed-in user who follows a restricted link sees **403 Access Denied** and a link back to the dashboard. Signed-out visitors see sign-in. After changing assignments, sign out and back in for fresh claims. The portal does not poll the directory for changes.

## Verification

From `frontend/`, run `npm run lint`, `npm test` and `npm run build`. Vitest and React Testing Library use synthetic claims and a mocked MSAL client. They do not use credentials or alter tenant assignments.

For live verification use separate browser sessions. Check Profile, permitted pages, direct links to denied pages and sign-out. The expected lab assignments below are a manual test plan only.

| Lab account | Allowed departments | Example denied link |
| --- | --- | --- |
| Eunjin Kim (Lab) | IT, Admin | [Finance](http://localhost:5173/finance) |
| James Wilson | IT | [Admin](http://localhost:5173/admin) |
| Emma Lee | HR | [IT](http://localhost:5173/it) |
| Noah Smith | Finance | [HR](http://localhost:5173/hr) |

## Backend authorization required before using sensitive data

**The browser cannot enforce data security.** A user can inspect the JavaScript bundle, change UI state or call an API directly. The 403 and 404 views are client-side pages. A static host can return the SPA shell with HTTP 200 for these paths. Keep real employee records out of the bundle.

For the next phase:

- Expose a protected API with its own audience, delegated scopes and API app roles. Configure assignments for that resource. SPA ID token roles do not automatically appear in an API access token.
- Have MSAL acquire an access token for the API and send it over HTTPS as a bearer token. Never accept an ID token, browser-provided role list or email as API authorization.
- Use supported server middleware with tenant-specific OpenID metadata and rotating signing keys. Validate the signature, issuer, tenant, audience and lifetime. For delegated calls check the required scope and user context, and restrict client applications where appropriate.
- Deny by default. Enforce required API roles for each operation plus record-level permissions using the tenant and stable user object ID. Return HTTP 401 for absent or invalid tokens and 403 for insufficient permissions. Test direct requests independently of the UI. Audit denials without logging tokens.

See Microsoft's [app role guidance](https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-app-roles-in-apps) and [claims validation guidance](https://learn.microsoft.com/en-us/entra/identity-platform/claims-validation).

## Future Azure Static Web Apps build

Use `frontend` as the app location, `npm run build` as the build command and `dist` as the output location. Supply the public IDs and the registered HTTPS site origin at build time. Vite copies `public/staticwebapp.config.json` to the output root. No deployment is required for local development.
