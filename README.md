# Haru Technologies | Cloud & Security Lab

I built an employee portal for a fictional company called Haru Technologies. I wanted to see what happens when someone tries to open a restricted page and how I could investigate a security alert.

[Public Demo](https://mango-hill-0f25e0d00.3.azurestaticapps.net/demo) · [Live Portal](https://mango-hill-0f25e0d00.3.azurestaticapps.net) · [GitHub Actions](https://github.com/jinyorjin/azure-enterprise-iam/actions) · [Technical notes](docs/technical-notes.md)

## Identity & Access Management

- I registered the portal and API separately in Microsoft Entra ID.
- I used MSAL for sign-in and assigned roles for IT, HR, Finance and Admin.
- I added role-based access control (RBAC) to the API. It validates access tokens and checks permissions on every protected request.
- I tested direct links and API calls. The API returned 401 for missing tokens and 403 for insufficient permissions.

![Employee dashboard with IT and Admin access](https://github.com/user-attachments/assets/fa420c5a-b17b-4bd4-89b6-15a66dfdc817)

## Azure & Deployment

- I defined the Azure infrastructure in Bicep.
- I deployed the React portal to Azure Static Web Apps and the Node.js API to App Service.
- I configured GitHub Actions to run checks before deployment and authenticate to Azure using OIDC.

![Successful GitHub Actions deployment](https://github.com/user-attachments/assets/7de7e866-0511-46dc-9281-41b3e3f4b1eb)

## Endpoint Security (EDR)

- I onboarded a Windows 11 VM to Microsoft Defender for Endpoint and checked that the sensor was active.
- Microsoft’s detection test triggered a PowerShell alert about ten minutes later.
- I investigated the incident with four KQL queries and traced PowerShell back to `cmd.exe`.
- I isolated the VM, confirmed internet access was blocked and verified it returned after release.

![Defender test incident](docs/screenshots/haru-edr-incident.jpg)

![PowerShell process timeline](docs/screenshots/haru-edr-timeline.jpg)

![Isolated device in Defender](docs/screenshots/haru-edr-isolated.jpg)

## Microsoft Sentinel (SIEM)

- I connected Azure Activity Logs and Defender XDR alerts and incidents to Sentinel.
- I wrote an analytics rule to flag changes to monitoring resources. Its first incident came from my own Sentinel setup.
- I built a workbook to track Azure activity, alerts, incidents and billable records.

![Security monitoring workbook](docs/screenshots/haru-sentinel-workbook.jpg)

![Sentinel configuration change incident](docs/screenshots/haru-sentinel-incident.jpg)

## Lab Status

- **73 automated tests passed** across the frontend (46) and backend (27).
- My Entra test account could access IT and Admin locally. I simulated the other roles.
- The public demo uses fictional data and makes no API calls. The employee portal still requires an assigned account. Full hosted sign-in testing is pending.
- Intune enrollment remains unverified.

## Tools

- React, TypeScript, Vite, Node.js and Express
- Vitest, Supertest and Gitleaks
- Azure CLI, VirtualBox and Defender Advanced Hunting
