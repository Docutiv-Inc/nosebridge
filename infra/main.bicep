// Azure Static Web Apps for nosebridge.dev (apps/landing) and docs.nosebridge.dev (apps/web).
//
// Deployed into an existing resource group by .github/workflows/infra.yml (see infra/README.md).
// Only the empty hosting shells live here: GitHub Actions builds the sites and uploads the
// files (.github/workflows/sites.yml). Custom domains are attached once by hand, because they
// need DNS records first (README, "Custom domains").

targetScope = 'resourceGroup'

@description('Region that stores the apps\' metadata. Content is served from Azure\'s global edge whatever this is.')
@allowed([
  'westus2'
  'centralus'
  'eastus2'
  'westeurope'
  'eastasia'
])
param location string = 'westeurope'

@description('Free: 3 pull-request previews per app, no SLA. Standard: 10 previews, 99.95% SLA.')
@allowed([
  'Free'
  'Standard'
])
param sku string = 'Free'

@description('Static Web App for the landing page. sites.yml deploys to this name.')
param landingName string = 'nosebridge-landing'

@description('Static Web App for the docs. sites.yml deploys to this name.')
param docsName string = 'nosebridge-docs'

var sites = [
  { name: landingName, role: 'landing' }
  { name: docsName, role: 'docs' }
]

resource staticSites 'Microsoft.Web/staticSites@2024-04-01' = [
  for site in sites: {
    name: site.name
    location: location
    sku: {
      name: sku
      tier: sku
    }
    tags: {
      project: 'nosebridge'
      site: site.role
    }
    properties: {
      // Pull requests get their own preview URL (sites.yml uploads them).
      stagingEnvironmentPolicy: 'Enabled'
      // staticwebapp.config.json in each site's public/ sets headers, 404 and MIME types.
      allowConfigFileUpdates: true
      // No repositoryUrl: we upload prebuilt files from our own workflow, so Azure must not
      // add its own workflow to the repo.
    }
  }
]

@description('Default *.azurestaticapps.net hostnames: point the custom domains\' DNS records here.')
output defaultHostnames array = [
  for (site, i) in sites: {
    name: site.name
    hostname: staticSites[i].properties.defaultHostname
  }
]
