// Apply only after the subscription, regions, F1 quota and cost have been approved.
targetScope = 'resourceGroup'

@allowed(['australiasoutheast', 'australiaeast'])
param apiRegion string = 'australiasoutheast'

@description('Select a supported location explicitly. East Asia requires separate regional approval.')
@allowed(['australiasoutheast', 'australiaeast', 'eastasia'])
param staticRegion string
param entraTenantId string
param portalClientId string
param apiClientId string

var suffix = uniqueString(resourceGroup().id)
var appPrefix = 'haru-${suffix}'

resource portal 'Microsoft.Web/staticSites@2024-11-01' = {
  name: 'swa-${appPrefix}'
  location: staticRegion
  sku: { name: 'Free', tier: 'Free' }
  properties: {
    stagingEnvironmentPolicy: 'Disabled'
    allowConfigFileUpdates: false
  }
}

resource plan 'Microsoft.Web/serverfarms@2024-11-01' = {
  name: 'plan-${appPrefix}'
  location: apiRegion
  kind: 'linux'
  sku: { name: 'F1', tier: 'Free' }
  properties: {
    reserved: true
  }
}

var portalOrigin = 'https://${portal.properties.defaultHostname}'

resource api 'Microsoft.Web/sites@2024-11-01' = {
  name: 'api-${appPrefix}'
  location: apiRegion
  kind: 'app,linux'
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'NODE|22-lts'
      appCommandLine: 'npm start'
      alwaysOn: false
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      scmMinTlsVersion: '1.2'
      appSettings: [
        { name: 'NPM_CONFIG_INCLUDE', value: 'dev' }
        { name: 'SCM_DO_BUILD_DURING_DEPLOYMENT', value: 'true' }
        { name: 'ENTRA_TENANT_ID', value: entraTenantId }
        { name: 'ENTRA_FRONTEND_CLIENT_ID', value: portalClientId }
        { name: 'ENTRA_API_CLIENT_ID', value: apiClientId }
        { name: 'FRONTEND_ORIGIN', value: portalOrigin }
      ]
    }
  }
}

resource scmBasicAuth 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2024-11-01' = {
  parent: api
  name: 'scm'
  properties: { allow: false }
}

resource ftpBasicAuth 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2024-11-01' = {
  parent: api
  name: 'ftp'
  properties: { allow: false }
}

resource deployer 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-${appPrefix}-github'
  location: apiRegion
}

resource github 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: deployer
  name: 'github-production'
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: 'repo:jinyorjin@163690685/azure-enterprise-iam@1500409280:environment:production'
    audiences: ['api://AzureADTokenExchange']
  }
}

// The deployment identity has no subscription or resource-group assignment.
resource apiRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: api
  name: guid(api.id, deployer.id, 'website-contributor')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'de139f84-1756-47ae-9be6-808fbbe84772')
    principalId: deployer.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource portalRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: portal
  name: guid(portal.id, deployer.id, 'contributor')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'b24988ac-6180-42a0-ab88-20f7382dd24c')
    principalId: deployer.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

output redirectAndLogoutUri string = portalOrigin
output apiOrigin string = 'https://${api.properties.defaultHostName}'
output githubClientId string = deployer.properties.clientId
output apiName string = api.name
output portalName string = portal.name
