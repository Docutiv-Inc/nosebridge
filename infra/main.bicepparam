// Values for infra/main.bicep. The subscription and resource group are not set here: they come
// from the GitHub repository variables AZURE_SUBSCRIPTION_ID and AZURE_RESOURCE_GROUP.
using './main.bicep'

// Static Web Apps only run in a few regions (none in Canada); Central US is the closest to the
// resource group in canadacentral. Content is served from Azure's global edge either way.
param location = 'centralus'
param sku = 'Free'

// If you rename these, change SWA_NAME in .github/workflows/sites.yml to match.
param landingName = 'nosebridge-landing'
param docsName = 'nosebridge-docs'
