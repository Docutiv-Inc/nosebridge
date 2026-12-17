# Site hosting (Azure Static Web Apps)

The landing page (`apps/landing`, nosebridge.dev) and the docs (`apps/web`, docs.nosebridge.dev)
are static Astro builds served by two Azure Static Web Apps.

| File                                        | What it does                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| `infra/main.bicep`, `infra/main.bicepparam` | The two Static Web Apps (region, plan, names)                                    |
| `infra/bootstrap.sh`                        | One-time setup: resource group, GitHub's Azure login, its role                   |
| `.github/workflows/infra.yml`               | Applies the Bicep on `main`; shows a what-if on pull requests                    |
| `.github/workflows/sites.yml`               | Builds both sites and uploads them: production on `main`, previews on PRs, daily |
| `apps/*/public/staticwebapp.config.json`    | Headers, 404 page, trailing slashes and MIME types for each site                 |

Both workflows are skipped until the repository variables below exist, so nothing fails before
Azure is set up.

## How GitHub signs in to Azure

There are no stored secrets. GitHub Actions signs in as an Entra app through OIDC (federated
credentials that trust this repo's `main` branch and its pull requests). The app is Contributor
on the sites' resource group only. `sites.yml` then reads each Static Web App's deploy token for
the length of the run (`az staticwebapp secrets list`).

## First-time setup

1. Pick the subscription, resource group name and regions. The resource group can be in any
   region (`AZURE_LOCATION` below; ours is `canadacentral`). The Static Web Apps can only be in
   `westus2`, `centralus`, `eastus2`, `westeurope` or `eastasia`: set that in `main.bicepparam`
   (ours is `centralus`). It only stores metadata; the sites are served from Azure's global edge.
2. Sign in as someone who can create app registrations and assign roles, then run:

   ```sh
   az login
   AZURE_SUBSCRIPTION_ID=<subscription id> AZURE_RESOURCE_GROUP=<group> \
     AZURE_LOCATION=canadacentral ./infra/bootstrap.sh
   ```

3. Set the four repository variables it prints (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`,
   `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`). They aren't secrets.
4. Run **Actions › Infra › Run workflow**. Its log lists each app's default
   `*.azurestaticapps.net` hostname.
5. Run **Actions › Sites › Run workflow**. Both sites are now live on those hostnames.
6. Attach the custom domains (next section).

## Custom domains

Done once by hand, since each needs DNS records that Bicep can't create for a DNS provider
outside Azure. Get the default hostnames with:

```sh
az staticwebapp list -g <group> --query "[].{name:name, host:defaultHostname}" -o table
```

**docs.nosebridge.dev** (subdomain):

1. At your DNS provider, add `CNAME docs → <docs default hostname>`.
2. ```sh
   az staticwebapp hostname set -n nosebridge-docs -g <group> --hostname docs.nosebridge.dev
   ```

**nosebridge.dev** (apex): a bare domain can't be a CNAME, so Azure checks ownership with a TXT
record, and the domain then needs an ALIAS/ANAME record (or an Azure DNS alias record if the zone
is hosted in Azure DNS).

1. ```sh
   az staticwebapp hostname set -n nosebridge-landing -g <group> --hostname nosebridge.dev \
     --validation-method dns-txt-token --no-wait
   # The token can take a minute to appear:
   az staticwebapp hostname show -n nosebridge-landing -g <group> --hostname nosebridge.dev \
     --query validationToken -o tsv
   ```

2. Add `TXT _dnsauth → <token>`, and `ALIAS/ANAME @ → <landing default hostname>`.
3. Wait for `az staticwebapp hostname show … --query status` to read `Ready`. Azure issues the
   TLS certificates for both domains itself; until then browsers show a certificate warning.

   Azure doesn't re-check a TXT record added after the domain was created. If the status stays
   `Validating` once `dig TXT _dnsauth.nosebridge.dev` shows the token, ask it to validate again
   (the token stays the same):

   ```sh
   az rest --method put --body '{"properties":{"validationMethod":"dns-txt-token"}}' --url \
     "https://management.azure.com/subscriptions/<subscription id>/resourceGroups/<group>/providers/Microsoft.Web/staticSites/nosebridge-landing/customDomains/nosebridge.dev?api-version=2024-04-01"
   ```

For `www.nosebridge.dev`, add it the same way as the docs subdomain (CNAME to the landing
hostname), then mark `nosebridge.dev` as the default domain in the portal (Custom domains › Set
default) so `www` redirects to it.

## Notes

- **Previews**: each same-repo pull request that touches a site gets a preview URL, commented on
  the PR, and removed when the PR closes. The Free plan holds 3 previews per app, Standard 10;
  past the limit, the preview upload fails until an older PR closes. Pull requests from forks get
  no preview (GitHub gives them no Azure login).
- **Renaming an app**: change `landingName` / `docsName` in `main.bicepparam` and `SWA_NAME` in
  `sites.yml` together.
- **Docs headers**: Nimbus writes its agent-discovery headers to `dist/_headers`, a format Azure
  ignores. `apps/web/public/staticwebapp.config.json` repeats them (homepage `Link`, CORS on
  `/.well-known/*`, Markdown and text content types); keep the two in step when upgrading Nimbus.
- **IndexNow**: after each production deploy from `main`, `sites.yml` submits every URL in the
  site's sitemap to IndexNow (Bing, Yandex and others share submissions). The key lives in
  `INDEXNOW_KEY` in the workflow and in `apps/{landing,web}/public/<key>.txt`; to rotate it,
  change all three together.
- **Narrower role**: Contributor on the group is the simple choice. A custom role with
  `Microsoft.Web/staticSites/*` and `Microsoft.Resources/deployments/*` would do too.
