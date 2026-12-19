# Haru Technologies | Azure Enterprise IAM Lab

A personal project simulating an internal employee portal with Microsoft Entra ID, role-based access control and Azure cloud infrastructure.

[Live Portal](https://mango-hill-0f25e0d00.3.azurestaticapps.net) · [GitHub Actions](https://github.com/jinyorjin/azure-enterprise-iam/actions)

*Access is restricted to authorised Microsoft Entra users.*
<img width="1183" height="556" alt="image" src="https://github.com/user-attachments/assets/fa420c5a-b17b-4bd4-89b6-15a66dfdc817" />


## Overview

I built Haru Technologies as a fictional company to gain hands-on experience with enterprise identity management and cloud security.

Employees sign in using Microsoft Entra ID and access internal resources based on their assigned roles. The application enforces permissions on both the frontend and backend.

<img width="790" height="414" alt="Screenshot 2026-12-19 103243" src="https://github.com/user-attachments/assets/f5b1030c-2d6a-4890-9b70-ae6cbad0e314" />


## Architecture

```mermaid
flowchart TD
    User[Employee] --> Portal[Azure Static Web Apps]
    Portal <-->|Authentication| Entra[Microsoft Entra ID]
    Portal -->|HTTPS / Access Token| API[Azure App Service]
    API --> RBAC[Server-side RBAC]
    RBAC --> IT[IT]
    RBAC --> HR[HR]
    RBAC --> Finance[Finance]
    RBAC --> Admin[Admin]
    GitHub[GitHub Actions] -->|OIDC Deployment| Portal
    GitHub -->|OIDC Deployment| API
```

## Identity & Access Management

- Configured Microsoft Entra users, security groups and application roles.
- Implemented Microsoft sign-in using MSAL and OAuth 2.0 with PKCE.
- Configured separate frontend and API app registrations.
- Implemented server-side token validation and role-based access control.
- Restricted department pages, API endpoints and announcements based on user permissions.

| Department | Application Role |
|---|---|
| IT | IT.Access |
| HR | HR.Access |
| Finance | Finance.Access |
| Administration | Portal.Admin |

Unauthenticated API requests return `401 Unauthorized`. Users without the required permissions receive `403 Forbidden`.

## Azure Infrastructure

| Service | Region | Tier |
|---|---|---|
| Azure Static Web Apps | East Asia | Free |
| Azure App Service | Australia Southeast | F1 |
| Microsoft Entra ID | Global | Free |

Infrastructure is defined using Azure Bicep. The application uses HTTPS and a restricted CORS configuration.

The environment is designed to run within Azure's free-tier limits.

## CI/CD & Security

GitHub Actions runs automated tests, linting, TypeScript checks and production builds before deployment.

Azure authentication uses OIDC federation instead of long-lived deployment credentials. Production deployment is restricted to the main branch.

Both services were successfully deployed on 19 December 2026.


<img width="835" height="595" alt="Screenshot 2026-12-19 115540" src="https://github.com/user-attachments/assets/7de7e866-0511-46dc-9281-41b3e3f4b1eb" />


## Troubleshooting

During deployment, I resolved two Azure configuration issues:

- GitHub OIDC authentication failed because the federated identity subject did not match GitHub's immutable repository identifiers.
- Static Web Apps deployment failed because configuration file updates were disabled.

I corrected the federated identity configuration and updated the Static Web Apps setting using Azure CLI. The following deployment completed successfully.

<img width="592" height="278" alt="Screenshot 2026-12-19 114603" src="https://github.com/user-attachments/assets/f619e52a-5d02-494e-b461-dbd1ca87810c" />


## Testing

| Verification | Result |
|---|---|
| Frontend tests | 35 passed |
| Backend tests | 27 passed |
| Lint and TypeScript checks | Passed |
| Production builds | Passed |
| Gitleaks secret scan | Passed |
| Azure deployment | Successful |

Local testing with a real Microsoft Entra account confirmed Microsoft sign-in, sign-out, IT and Admin access, and restricted access to HR and Finance.

Other department roles were tested using simulated identities. Full hosted authentication and access testing is pending.

## Tech Stack

**Frontend:** React, TypeScript, Vite, MSAL

**Backend:** Node.js, Express, JOSE

**Cloud:** Microsoft Azure, Microsoft Entra ID, Azure Bicep

**DevOps:** GitHub Actions, Azure CLI, OIDC

**Testing:** Vitest, Supertest, Gitleaks

## Next Steps

- Windows 11 virtual machine and Microsoft Entra Join
- Microsoft Intune device management
- Microsoft Defender for Endpoint (EDR)
- Security incident investigation and KQL
- Microsoft Sentinel (SIEM)
- HARU Raspberry Pi security dashboard
<img width="558" height="505" alt="image" src="https://github.com/user-attachments/assets/17b3c120-416b-4273-a575-a756f13a08ce" />


## Author

Eunjin Kim

Computer Science | Cloud Infrastructure | Identity & Security
