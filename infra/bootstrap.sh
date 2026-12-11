#!/usr/bin/env bash
# One-time Azure setup for the site deploys. Run it yourself, signed in with `az login` as someone
# who can create app registrations and assign roles on the subscription. Safe to run again: it
# skips whatever already exists.
#
# It creates:
#   1. the resource group,
#   2. an Entra app + service principal that GitHub Actions signs in as, with OIDC (no secret),
#   3. federated credentials trusting this repo's `main` branch and its pull requests,
#   4. a Contributor role assignment on that resource group only.
# Needs the Azure CLI (`az login`) and the GitHub CLI (`gh auth login`).
# Then it prints the four repository variables the workflows read.
#
# Usage:
#   AZURE_SUBSCRIPTION_ID=<id> AZURE_RESOURCE_GROUP=<name> ./infra/bootstrap.sh
# Optional: AZURE_LOCATION (default westeurope), GITHUB_REPO (default Docutiv-Inc/nosebridge),
# AZURE_APP_NAME (default nosebridge-github-deploy).
set -euo pipefail

: "${AZURE_SUBSCRIPTION_ID:?Set AZURE_SUBSCRIPTION_ID}"
: "${AZURE_RESOURCE_GROUP:?Set AZURE_RESOURCE_GROUP}"
location="${AZURE_LOCATION:-westeurope}"
repo="${GITHUB_REPO:-Docutiv-Inc/nosebridge}"
app_name="${AZURE_APP_NAME:-nosebridge-github-deploy}"

az account set --subscription "$AZURE_SUBSCRIPTION_ID"
tenant_id="$(az account show --query tenantId -o tsv)"

echo "Registering the Microsoft.Web resource provider"
az provider register --namespace Microsoft.Web --wait >/dev/null

echo "Resource group $AZURE_RESOURCE_GROUP ($location)"
az group create --name "$AZURE_RESOURCE_GROUP" --location "$location" \
  --tags project=nosebridge >/dev/null
rg_id="$(az group show --name "$AZURE_RESOURCE_GROUP" --query id -o tsv)"

app_id="$(az ad app list --display-name "$app_name" --query '[0].appId' -o tsv)"
if [ -z "$app_id" ]; then
  echo "Creating app registration $app_name"
  app_id="$(az ad app create --display-name "$app_name" --query appId -o tsv)"
else
  echo "App registration $app_name exists"
fi

sp_id="$(az ad sp list --filter "appId eq '$app_id'" --query '[0].id' -o tsv)"
if [ -z "$sp_id" ]; then
  echo "Creating its service principal"
  sp_id="$(az ad sp create --id "$app_id" --query id -o tsv)"
fi

# GitHub's OIDC token names what triggered the run. `main` covers pushes, the daily schedule and
# manual runs; `pull_request` covers previews (GitHub gives forks no token, so only branches of
# this repo get them).
add_credential() {
  name="$1"
  subject="$2"
  if [ -n "$(az ad app federated-credential list --id "$app_id" --query "[?name=='$name'].name" -o tsv)" ]; then
    echo "Federated credential $name exists"
    return
  fi
  echo "Adding federated credential $name ($subject)"
  az ad app federated-credential create --id "$app_id" --parameters "{
    \"name\": \"$name\",
    \"issuer\": \"https://token.actions.githubusercontent.com\",
    \"subject\": \"$subject\",
    \"audiences\": [\"api://AzureADTokenExchange\"]
  }" >/dev/null
}
add_credential github-main "repo:$repo:ref:refs/heads/main"
add_credential github-pull-requests "repo:$repo:pull_request"

# Newer repos (this one included) send the owner and repo with their numeric IDs, as
# `repo:Owner@123/name@456:…`, so the token still matches after a rename. Trust that form too.
# Needs the GitHub CLI signed in (`gh auth login`), since the repo may be private.
repo_ids="$(gh api "repos/$repo" --jq '"\(.owner.login)@\(.owner.id)/\(.name)@\(.id)"')"
add_credential github-main-ids "repo:$repo_ids:ref:refs/heads/main"
add_credential github-pull-requests-ids "repo:$repo_ids:pull_request"

# Contributor on this group only: enough to deploy main.bicep and read the apps' deploy tokens.
if [ -z "$(az role assignment list --assignee "$sp_id" --scope "$rg_id" --role Contributor --query '[0].id' -o tsv)" ]; then
  echo "Granting Contributor on $AZURE_RESOURCE_GROUP"
  az role assignment create --assignee-object-id "$sp_id" --assignee-principal-type ServicePrincipal \
    --role Contributor --scope "$rg_id" >/dev/null
else
  echo "Contributor on $AZURE_RESOURCE_GROUP already granted"
fi

cat <<EOF

Done. Set these repository variables (Settings > Secrets and variables > Actions > Variables),
or run:

  gh variable set AZURE_CLIENT_ID --repo $repo --body $app_id
  gh variable set AZURE_TENANT_ID --repo $repo --body $tenant_id
  gh variable set AZURE_SUBSCRIPTION_ID --repo $repo --body $AZURE_SUBSCRIPTION_ID
  gh variable set AZURE_RESOURCE_GROUP --repo $repo --body $AZURE_RESOURCE_GROUP

None of them is a secret. Then run the Infra workflow (Actions > Infra > Run workflow).
EOF
