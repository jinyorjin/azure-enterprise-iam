# Haru Technologies | Technical notes

[Back to the portfolio](../README.md)

These are my December 2026 lab notes. The Windows diagnostics cover HARU-WIN11-01. I used a separate VM, HARU-EDR-01, for the Defender tests.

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

## Troubleshooting

During deployment, I resolved two Azure configuration issues:

- GitHub OIDC authentication failed because the federated identity subject did not match GitHub's immutable repository identifiers.
- Static Web Apps deployment failed because configuration file updates were disabled.

I corrected the federated identity configuration and updated the Static Web Apps setting using Azure CLI. The following deployment completed successfully.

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

## Windows 11 endpoint diagnostics

On 19 December 2026, VirtualBox reported HARU-WIN11-01 running with EFI, Secure Boot, 4 vCPUs, 4 GB RAM and NAT. The console timed out before guest inspection. The Windows edition remains unverified. The following guest results were reported manually, assuming the standard dsregcmd field order.

| Read-only check | Result |
| --- | --- |
| Local administrator | No matching Administrators SID in the current token. Treat this session as standard user. Direct group membership has not been independently checked. |
| Entra Join | AzureAdJoined YES, DomainJoined NO, DeviceAuthStatus SUCCESS, AzureAdPrt YES. The guest reports a healthy Entra join and a user PRT. Graph found no exact match for the VirtualBox label. Verify the actual hostname. |
| Intune managed devices | The expanded work or school connection showed no [Info button](https://learn.microsoft.com/en-us/windows/client-management/mdm/mdm-enrollment-of-windows-devices#info). This suggests the connection may lack MDM enrollment. Graph returned HTTP 403. Intune All devices reported no matches under the applied filter conditions. Enrollment remains unverified. Clear the search and view filters, confirm the tenant and device visibility, then compare the Windows guest hostname with the inventory and check management authority and last check-in. |
| Automatic MDM enrollment | Intune displayed a Premium subscription requirement. No Entra ID P1 or P2 entitlement was visible in the tenant query. This blocks the [Windows automatic enrollment path](https://learn.microsoft.com/en-us/intune/intune-service/fundamentals/deployment-guide-enrollment-windows). The MDM user scope and actual enrollment remain unknown. Check the signed-in user Intune license and eligibility for user-driven enrollment before making changes. |
| Tenant subscriptions | The initial query showed only Intune Plan 1. See the later P2 trial and assignment results below. |
| Defender for Endpoint | Guest report shows WinDefend running and Sense stopped. The sensor is present but inactive. The guest registry query could not find the OnboardingState value or its parent key. No numeric state was returned. Onboarding and EDR detection remain unverified. No configuration changes or test alerts were made. |

Inside the guest, run these read-only checks in a standard Windows PowerShell session. Keep identifiers and full reports private.

```powershell
hostname
whoami /groups | findstr S-1-5-32-544
dsregcmd /status | findstr /i "AzureAdJoined DomainJoined DeviceAuthStatus AzureAdPrt"
Get-CimInstance Win32_OperatingSystem | Select-Object Caption,BuildNumber
Get-Service Sense,WinDefend | Select-Object Name,Status
reg query "HKLM\SOFTWARE\Microsoft\Windows Advanced Threat Protection\Status" /v OnboardingState
```

A deny-only Administrators SID indicates a filtered token. An absent SID means the current token lacks that group. Check [join status](https://learn.microsoft.com/en-us/entra/identity/devices/troubleshoot-device-dsregcmd) separately from Intune enrollment. In Settings > Accounts > Access work or school, inspect the connected account and management information without disconnecting or forcing a sync.

Check [Microsoft onboarding diagnostics](https://learn.microsoft.com/en-us/defender-endpoint/troubleshoot-onboarding). A value of 0x1 indicates local onboarding. If Sense remains stopped, investigate sensor health and recent portal activity. A missing or inaccessible value leaves status unconfirmed.

Confirm [Defender prerequisites](https://learn.microsoft.com/en-us/defender-endpoint/minimum-requirements), including supported edition, EDR license and service connectivity. Check the Defender device inventory first. If needed, obtain approval before [onboarding](https://learn.microsoft.com/en-us/defender-endpoint/onboard-client) this VM or running the [Microsoft detection test](https://learn.microsoft.com/en-us/defender-endpoint/run-detection-test). Verify a matching alert and timestamp in the Defender portal.

## Endpoint Security — Microsoft Defender for Endpoint

I set up a Windows 11 Enterprise Evaluation VM (`HARU-EDR-01`) in VirtualBox and connected it to Microsoft Defender for Endpoint P2. Defender showed the sensor as **Active**.

![HARU-EDR-01 with an active Defender sensor](screenshots/haru-edr-sensor.jpg)

### Detection and investigation

I ran [Microsoft's EDR test](https://learn.microsoft.com/en-us/defender-endpoint/run-detection-test). Defender raised a PowerShell alert about 10 minutes later.

![First activity and alert generation times in Defender](screenshots/haru-edr-time.jpg)

I opened incident 1 and matched the alert to the test command.

![Incident 1 showing the test alert and its severity](screenshots/haru-edr-incident.jpg)

I ran four KQL queries in Advanced Hunting. The timeline showed that `cmd.exe` started PowerShell with admin rights.

![Advanced Hunting results showing the parent processes and start times in UTC](screenshots/haru-edr-timeline.jpg)

<details>
<summary>KQL queries I used in Advanced Hunting</summary>

I replaced the device and alert IDs with placeholders.

**Latest sensor report**

```kusto
DeviceInfo
| where DeviceId == "<device-id>"
| summarize arg_max(Timestamp, *) by DeviceId
| project LastReportUTC=format_datetime(Timestamp, 'yyyy-MM-dd HH:mm:ss'), DeviceName,
          OnboardingStatus, SensorHealthState, OSPlatform, OSBuild
```

**Matching the alert to the VM**

```kusto
AlertEvidence
| where DeviceId == "<device-id>" and AlertId == "<alert-id>"
| distinct DeviceName, AlertId
| join kind=inner (AlertInfo | where AlertId == "<alert-id>") on AlertId
| project AlertTimeUTC=format_datetime(Timestamp,'yyyy-MM-dd HH:mm:ss.fff'),
          Severity, DeviceName, Title, Category, DetectionSource, ServiceSource
```

**PowerShell test process**

```kusto
DeviceProcessEvents
| where DeviceId == "<device-id>"
| where FileName =~ "powershell.exe" and ProcessCommandLine contains "invoice.exe"
    and ProcessCommandLine contains "127.0.0.1/1.exe"
| project Timestamp, InitiatingProcessFileName, FileName, ProcessId,
          InitiatingProcessId, ProcessIntegrityLevel, ProcessTokenElevation
```

**Parent and child processes**

```kusto
DeviceProcessEvents
| where DeviceId == "<device-id>"
| where Timestamp between (datetime(2026-12-19 19:00:00) .. datetime(2026-12-19 20:47:01))
| where ProcessId in (9348,7584) or InitiatingProcessId == 7584 or FileName =~ "invoice.exe"
| project TimeUTC=format_datetime(Timestamp,'HH:mm:ss.fff'), Image=FileName,
          Parent=InitiatingProcessFileName, ProcessId, InitiatingProcessId
| order by TimeUTC asc
```

</details>

### Isolation and recovery

I isolated the VM in Defender. Edge could no longer open `https://example.com`, but Defender still received events.

![Defender showing HARU-EDR-01 as active and isolated](screenshots/haru-edr-isolated.jpg)

![Edge reporting blocked internet access during isolation](screenshots/haru-edr-blocked.png)

After I released the VM from isolation, the same page loaded again.

![Example Domain loaded over HTTPS after release](screenshots/haru-edr-restored.png)

## Microsoft Sentinel (SIEM)

I set up `law-haru-sentinel-lab` in Australia Southeast and connected Azure Activity Logs. In Defender XDR, I used alerts and incidents only. I left raw endpoint events and Entra ID logs off.

![Defender confirming the SIEM and XDR connection](screenshots/haru-sentinel-portal.jpg)

I built a workbook to track Azure activity, alerts and incidents. My rule checks for changes to monitoring solutions and workbooks in the lab resource group every five minutes.

![Haru workbook showing 13 Azure operations and one low-severity alert](screenshots/haru-sentinel-workbook.jpg)

The rule caught my own Sentinel setup. I traced Sentinel incident 1 (Defender incident 2) to a successful `Microsoft.OperationsManagement/solutions/write` event at 08:06:07 UTC on 20 December 2026. The workbook shows Sydney local time.

![Sentinel incident 1 in the workbook, Haru lab - Monitoring configuration changed](screenshots/haru-sentinel-incident.jpg)

I checked `_IsBillable` in KQL. All 13 Azure Activity records, one alert and one incident were non-billable.

Azure confirmed the [free trial](https://learn.microsoft.com/en-us/azure/sentinel/billing) ends on 20 January 2027 at 23:59:59 UTC. To avoid charges after the trial, I’ll keep paid data sources off and check for billable records. My A$1 monthly budget sends email alerts at A$0.01 and A$1. It doesn’t stop spending.
