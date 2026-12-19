# Haru Employee Portal

This React and TypeScript application uses Vite and MSAL Browser for single-tenant Microsoft Entra sign-in. The Express API in `backend/` authorizes each request and serves fictional department records and announcements. There is no demo authentication.

## Run locally

Use Node.js 22.12+ or 20.19+ and npm. In both `frontend/` and `backend/`, run `npm ci`. In each folder copy `.env.example` to `.env.local` only if the local file is missing. Both files are ignored by Git.

Start the services from the repository root in separate terminals.

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm run dev
```

The API binds to loopback. It needs network access to Microsoft discovery and signing-key endpoints. [Health](http://127.0.0.1:3001/api/health) should return only `{"status":"ok"}`. Opening [the profile API](http://127.0.0.1:3001/api/profile) directly without a bearer token should return HTTP 401.

| Setting in frontend/.env.local | Value from Haru Employee Portal |
| --- | --- |
| VITE_ENTRA_CLIENT_ID | Application (client) ID from the registration overview |
| VITE_ENTRA_TENANT_ID | Directory (tenant) ID from the registration overview |
| VITE_ENTRA_REDIRECT_URI | http://localhost:5173 |
| VITE_API_ORIGIN | http://127.0.0.1:3001 |
| VITE_API_SCOPE | api://192c0442-d2b0-48fe-9bed-46b823c39ff8/access_as_user |

| Setting in backend/.env.local | Value |
| --- | --- |
| ENTRA_TENANT_ID | Same directory ID as the portal |
| ENTRA_API_CLIENT_ID | 192c0442-d2b0-48fe-9bed-46b823c39ff8 |
| ENTRA_FRONTEND_CLIENT_ID | 174eda85-250d-4c44-b2e7-958f303d64ea |
| FRONTEND_ORIGIN | http://localhost:5173 |
| PORT | 3001 |

Haru Employee API must issue v2 access tokens and expose the delegated scope above. Haru Employee Portal needs that delegated permission and the required tenant consent. Keep assignment required on both enterprise applications. Assign department roles on the API service principal as well as the portal. An assignment on the portal alone does not grant API access.

Use the existing single-tenant registration. The redirect URI must match the **Single-page application** platform entry. In Enterprise applications, keep **Assignment required** set to **Yes** and assign users or groups to the app roles below. Entra enforces assignment at sign-in. The portal cannot set or verify this directory policy. Leave implicit grants disabled.

Git ignores `.env.local`. Vite publishes client-side variables in the bundle. Never put passwords, client secrets or private keys in them.

Open [the portal](http://localhost:5173) and select **Sign in with Microsoft**. Restart Vite after changing settings. Port 5173 must be available. For a production preview stop the dev server first, then run `npm run build` and `npm run preview -- --port 5173 --strictPort`.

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

In both folders run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Backend tests use Supertest, temporary RSA key pairs and a local JWKS in the test process. The running service never loads the test keys. Run `npm run start:local` in `backend/` to serve the compiled API instead of the development watcher. Vitest and React Testing Library use synthetic claims and a mocked MSAL client. They do not use credentials or alter tenant assignments.

### Security verification — 19 December 2026

**Live Microsoft Entra verification.** Eunjin Kim (Lab) was the only real account tested. The signed-in portal and MSAL verification page both identified Eunjin. The dashboard showed IT and Admin. Direct visits to those pages succeeded. HR and Finance showed 403 Access Denied. Microsoft sign-out returned to login. Reloading and opening /it required sign-in, and MSAL reported no active account. These observations cover an authenticated session and logout. A separately witnessed fresh credential or MFA challenge was not verified. Session clearing does not establish immediate revocation of previously issued bearer tokens.

**Simulated backend verification.** James, Emma and Noah have no available logins. Their names label automated scenarios only. Each test gives the same synthetic identity one signed role, calls Profile and all four department endpoints through Express, and checks the announcement filter. The results do not establish real directory assignments, authentication, browser navigation, MFA or logout for those accounts.

| Scenario | Evidence | Profile | IT | HR | Finance | Admin | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eunjin Kim (Lab) | Live API, Microsoft access token | 200 | 200 | 403 | 403 | 200 | Pass |
| James Wilson | Simulated IT.Access | 200 | 200 | 403 | 403 | 403 | Pass |
| Emma Lee | Simulated HR.Access | 200 | 403 | 200 | 403 | 403 | Pass |
| Noah Smith | Simulated Finance.Access | 200 | 403 | 403 | 200 | 403 | Pass |

**Live negative checks.** Health returned HTTP 200. All five protected endpoints returned HTTP 401 both without a bearer token and with a malformed token. The local [verification page](http://localhost:5173/tests/live.html) uses the current MSAL session to check API responses independently of the sidebar. It is excluded from the production build.

**Automated checks.** 35 frontend and 27 backend tests passed. Both projects passed lint, TypeScript checks and production builds. These suites run independently of the live tenant.

## Server-side authorization

The browser uses the ID token for navigation only. For API calls `frontend/src/ApiData.tsx` requests the delegated scope with MSAL `acquireTokenSilent`. If interaction is required, **Continue with Microsoft** starts a redirect and restores the current path. Only the resulting access token goes into the Authorization bearer header. The API never relies on client-supplied identity fields or role headers.

At startup the API loads the tenant's OpenID configuration and checks the issuer and Microsoft JWKS origin. JOSE caches the remote signing keys and handles rotation. Each protected request checks RS256 signature, issuer, API audience, expiry, not-before, tenant, version 2.0, authorized portal client, user object ID and subject. The portal and API must have distinct client IDs. A portal ID token fails the API audience check. Only delegated requests containing the exact `access_as_user` scope pass. See [Microsoft's access token claims reference](https://learn.microsoft.com/en-us/entra/identity-platform/access-token-claims-reference).

| GET endpoint | Permission beyond the delegated scope |
| --- | --- |
| /api/health | Public, no token needed |
| /api/profile | Own profile only. Announcements filtered by API roles |
| /api/it | IT.Access |
| /api/hr | HR.Access |
| /api/finance | Finance.Access |
| /api/admin | Portal.Admin |

Missing or invalid credentials return HTTP 401. Insufficient scope or department permissions return HTTP 403. Roles combine without an admin override. A valid delegated user without department roles can read only their own profile and receives no announcements. The frontend can hide links but cannot grant permissions. A visible link followed by an API 403 can indicate that portal and API role assignments differ. Check both, then obtain a fresh token.

CORS allows the configured portal origin only. Non-browser callers must also authenticate. No client secret is required. Never paste tokens into logs or tickets. Before introducing real records, enforce ownership and record-level permissions using the verified tenant and user object ID. Use HTTPS outside local development.

## Local packaging and deployment prerequisites

Publishing requires a manual workflow dispatch. Local development and packaging do not require a deployment.

1. **Origins and identity.** Set the final HTTPS origins without trailing slashes. Register the portal origin as a SPA redirect URI on Haru Employee Portal. Keep the local URI for development. Preserve the tenant, existing app IDs, assignment policy and delegated scope.
2. **API package.** From the repository root run `.\scripts\prepare-api.ps1` in PowerShell. It produces `backend/dist/haru-api.zip` with package manifests, TypeScript configuration and API source at the ZIP root. It omits tests, environment files, dependencies and build output. This source package requires a remote build.
3. **App Service.** Use a supported Linux Node.js runtime compatible with the project, enable HTTPS Only, and set `SCM_DO_BUILD_DURING_DEPLOYMENT=true` for [ZIP build automation](https://learn.microsoft.com/en-us/azure/app-service/deploy-zip). Install build dependencies and run `npm run build`. Use `npm start` to launch the compiled server. Provide the three backend Entra settings above and set `FRONTEND_ORIGIN` to the exact portal HTTPS origin in App Service. Let [App Service supply PORT](https://learn.microsoft.com/en-us/azure/app-service/configure-language-nodejs). The server uses `WEBSITE_SITE_NAME` to detect hosted execution and listen on all interfaces there. Keep local execution on loopback. Use /api/health for health checks and leave CORS enforcement to Express.
4. **Portal build.** Provide the five public Vite variables in the build environment. For local validation copy `frontend/.env.azure.example` to the ignored `frontend/.env.azure.local` and supply the real portal and API origins. Use `frontend` as the app location, `npm run build:azure` as the build command and `dist` as the output location. Publish only that build. The ordinary local build may contain loopback URLs.
5. **Release checks.** Verify HTTPS, CORS, direct navigation fallback, the registered redirect, sign-in and sign-out with Eunjin, and the live API status codes above after hosting. Keep sample data until record-level checks are implemented.

Local preparation passed the Azure build guard checks using non-routable HTTPS origins and the API ZIP contents were inspected. A separate local instance of the compiled API started with environment settings alone and returned 200 for health and 401 for an unsigned IT request. Live Azure hosting, remote build, final hostnames and production redirects remain unverified.

## Phase 3 · Azure staging

### Architecture and cost proposal

The React bundle runs in Azure Static Web Apps. The browser signs in to the existing single-tenant portal registration using MSAL with PKCE. It calls the separate Linux App Service API over HTTPS. Express enforces delegated access and department roles. The frontend contains public client settings only. No database, paid monitoring, custom domain or premium Entra license is included.

| Resource | Proposed location | Tier | Estimated monthly base cost |
| --- | --- | --- | --- |
| Resource group and GitHub managed identity | Australia Southeast | Resource management and OIDC | A$0 |
| Haru Employee Portal | East Asia | [Static Web Apps Free](https://azure.microsoft.com/en-gb/pricing/details/app-service/static/) | A$0 |
| Haru Employee API and hosting plan | Australia Southeast | [Linux App Service F1](https://azure.microsoft.com/en-us/pricing/details/app-service/linux/) | A$0 |

The estimate assumes free quotas and standard public-repository GitHub runners. The portal is distributed globally. On 19 December 2026 Azure listed neither Australian region for Static Web Apps. East Asia requires approval. Australia East is the fallback for Linux F1 only. F1 is for lab use with 60 CPU minutes per day and no SLA. Stop if quota or policy would require paid hosting.

### Provisioning and identity

1. Confirm subscription, provider availability and cost approval. The proposed group is `rg-haru-iam-lab`. Register Microsoft.Web and Microsoft.ManagedIdentity if necessary. Check free quota and review a resource-group what-if before creating hosting resources.
2. Protect the GitHub `production` environment so only main can deploy. Review changes to the workflow before merging. Compile `infra/main.bicep` and use a resource-group deployment with parameters `apiRegion`, `staticRegion`, `entraTenantId`, `portalClientId` and `apiClientId`. The template allows Free and F1 only. It assigns Website Contributor on the API and Contributor on the static site to a dedicated managed identity. Its federated subject is `repo:jinyorjin@163690685/azure-enterprise-iam@1500409280:environment:production`.
3. Read `redirectAndLogoutUri` and `apiOrigin` from deployment outputs. Append the portal HTTPS origin to the existing **SPA** redirect URI list. Preserve `http://localhost:5173`. MSAL uses the same portal origin for redirect and post-logout. The separate Entra front-channel logout endpoint is unused. No redirect belongs on the API registration.
4. Bicep sets the three backend Entra IDs and the exact portal origin in `FRONTEND_ORIGIN`. Express handles CORS. Do not enable wildcard platform CORS. App Service supplies the port. Keep the local environment files unchanged.

### GitHub Actions

Pushes and pull requests to main run verification only. For deployment use the **Verify and deploy Haru** workflow on main, explicitly enable the deployment checkbox and complete any environment review. Set the following GitHub environment variables in `production`.

| Variables | Source |
| --- | --- |
| AZURE_CLIENT_ID | Managed identity output githubClientId |
| AZURE_SUBSCRIPTION_ID, AZURE_TENANT_ID | Azure subscription and its directory |
| AZURE_RESOURCE_GROUP | Approved group name |
| AZURE_WEBAPP_NAME, AZURE_STATIC_APP_NAME | Deployment outputs apiName and portalName |
| ENTRA_TENANT_ID, PORTAL_CLIENT_ID, API_CLIENT_ID | Existing application directory and public registration IDs |

The workflow authenticates with GitHub OIDC, reads the default hostnames, builds the SPA and deploys the API source ZIP with App Service build automation. It checks API health and anonymous rejection before uploading the portal. The Static Web Apps action receives a runtime deployment token from the Azure CLI, masked within the job. Never store it in the repository, workflow files or artifacts.

### Verification status

On 19 December 2026, local verification passed 35 frontend and 27 backend tests, lint, both type checks and builds, the local HTTP 200/401 checks, Bicep compilation and actionlint. Azure CLI confirmed a matching subscription tenant, the localhost SPA redirect and the four API roles with v2 access tokens. The approved deployment must still be tested for HTTPS, SPA fallback, Microsoft login, CORS, authenticated 200/403 responses, anonymous 401 responses and logout. The local results above are not hosted test results.
