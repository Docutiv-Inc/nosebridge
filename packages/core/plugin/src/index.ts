import {
  AndroidConfig,
  type ConfigPlugin,
  createRunOncePlugin,
  withAndroidManifest,
  withEntitlementsPlist,
  withGradleProperties,
  withInfoPlist,
  withPodfileProperties,
  withXcodeProject,
} from 'expo/config-plugins';

type JSONValue = boolean | number | string | null | JSONValue[] | { [key: string]: JSONValue };

export interface NosebridgePluginProps {
  /**
   * URL scheme Meta AI uses to return to your app after registration and permission requests.
   * Defaults to the app's `scheme`.
   */
  urlScheme?: string;
  /** App ID from the Wearables Developer Center. Defaults to `"0"` (Developer Mode). */
  metaAppId?: string;
  /** Client token from the Wearables Developer Center. Defaults to `"0"` (Developer Mode). */
  clientToken?: string;
  /** Apple Developer Team ID. Defaults to `ios.appleTeamId`, then `$(DEVELOPMENT_TEAM)`. */
  teamId?: string;
  /** Opt out of Meta's SDK analytics and crash reporting. */
  analyticsOptOut?: boolean;
  bluetoothUsageDescription?: string;
  /** Pin a different DAT SDK version than the one this release was built against. */
  datVersion?: { ios?: string; android?: string };
}

export interface NosebridgeCameraPluginProps {
  localNetworkUsageDescription?: string;
}

export interface NosebridgeMicrophonePluginProps {
  microphoneUsageDescription?: string;
}

const DEFAULT_BLUETOOTH = 'Connects to your Meta AI glasses.';
const DEFAULT_LOCAL_NETWORK =
  'Finds and connects to your Meta AI glasses over Wi-Fi to stream video.';
const DEFAULT_MICROPHONE = 'Uses the microphone on your Meta AI glasses.';
const IOS_DEPLOYMENT_TARGET = '17.2';
const EMBED_PHASE_NAME = '[Nosebridge] Embed DAT frameworks';
const EMBED_SCRIPT = [
  'set -e',
  'DEST="${TARGET_BUILD_DIR}/${FRAMEWORKS_FOLDER_PATH}"',
  'BINARIES="${TARGET_BUILD_DIR}/${EXECUTABLE_PATH}"',
  'DEBUG_DYLIB="${TARGET_BUILD_DIR}/${EXECUTABLE_FOLDER_PATH}/${EXECUTABLE_NAME}.debug.dylib"',
  '[ -f "$DEBUG_DYLIB" ] && BINARIES="$BINARIES $DEBUG_DYLIB"',
  '# Only frameworks the app actually links (keeps MockDevice out of apps that do not use it).',
  'LINKED=$(for b in $BINARIES; do otool -L "$b"; done | grep -o "MWDAT[A-Za-z]*\\.framework" | sort -u)',
  'mkdir -p "$DEST"',
  'for fw in $LINKED; do',
  '  SRC="${BUILT_PRODUCTS_DIR}/$fw"',
  '  [ -d "$SRC" ] || { echo "warning: [Nosebridge] $fw not found in ${BUILT_PRODUCTS_DIR}"; continue; }',
  '  rsync -a --delete --exclude Headers --exclude PrivateHeaders --exclude Modules "$SRC" "$DEST/"',
  '  if [ "${CODE_SIGNING_ALLOWED}" != "NO" ] && [ -n "${EXPANDED_CODE_SIGN_IDENTITY}" ]; then',
  '    codesign --force --sign "${EXPANDED_CODE_SIGN_IDENTITY}" --preserve-metadata=identifier,entitlements "$DEST/$fw"',
  '  fi',
  'done',
].join('\n');
const ANDROID_MIN_SDK = 29;

function addUnique(list: unknown, ...values: string[]): string[] {
  const result = Array.isArray(list) ? [...(list as string[])] : [];
  for (const value of values) {
    if (!result.includes(value)) result.push(value);
  }
  return result;
}

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function resolveScheme(
  config: { scheme?: string | string[] },
  props: NosebridgePluginProps,
): string {
  const fromConfig = Array.isArray(config.scheme) ? config.scheme[0] : config.scheme;
  const scheme = props.urlScheme ?? fromConfig;
  if (!scheme) {
    throw new Error(
      '[@nosebridge/core] Set `scheme` in your app config or pass `urlScheme` to the plugin: Meta AI needs it to return to your app.',
    );
  }
  return scheme.replace(/:\/\/$/, '');
}

const withNosebridgeIos: ConfigPlugin<NosebridgePluginProps> = (config, props) => {
  const scheme = resolveScheme(config, props);

  config = withInfoPlist(config, (cfg) => {
    const plist = cfg.modResults;

    const urlTypes = plist.CFBundleURLTypes ?? [];
    if (!urlTypes.some((t) => t.CFBundleURLSchemes?.includes(scheme))) {
      urlTypes.push({ CFBundleURLSchemes: [scheme] });
    }
    plist.CFBundleURLTypes = urlTypes;

    const mwdat: Record<string, JSONValue> = {
      ...((plist.MWDAT as Record<string, JSONValue> | undefined) ?? {}),
    };
    mwdat.AppLinkURLScheme = `${scheme}://`;
    mwdat.MetaAppID = props.metaAppId ?? '0';
    mwdat.ClientToken = props.clientToken ?? '0';
    mwdat.TeamID = props.teamId ?? cfg.ios?.appleTeamId ?? '$(DEVELOPMENT_TEAM)';
    if (props.analyticsOptOut !== undefined) {
      mwdat.Analytics = { OptOut: props.analyticsOptOut };
    }
    plist.MWDAT = mwdat;

    // Bluetooth LE carries session control and Display content.
    plist.UIBackgroundModes = addUnique(
      plist.UIBackgroundModes,
      'processing',
      'bluetooth-central',
      'bluetooth-peripheral',
    ).filter((mode) => mode !== 'external-accessory');
    plist.NSBluetoothAlwaysUsageDescription =
      props.bluetoothUsageDescription ??
      (plist.NSBluetoothAlwaysUsageDescription as string | undefined) ??
      DEFAULT_BLUETOOTH;

    // The Bluetooth Classic path can make App Review ask for an MFi PPID Meta can't provide.
    const accessories = plist.UISupportedExternalAccessoryProtocols as string[] | undefined;
    if (accessories) {
      const remaining = accessories.filter((p) => p !== 'com.meta.ar.wearable');
      if (remaining.length > 0) plist.UISupportedExternalAccessoryProtocols = remaining;
      else delete plist.UISupportedExternalAccessoryProtocols;
    }
    return cfg;
  });

  // The app target must target at least the DAT SDK's minimum to import its modules.
  config = withXcodeProject(config, (cfg) => {
    const configurations = cfg.modResults.pbxXCBuildConfigurationSection() as Record<
      string,
      { buildSettings?: Record<string, string> } | string
    >;
    for (const entry of Object.values(configurations)) {
      if (typeof entry !== 'object' || !entry.buildSettings) continue;
      const current = entry.buildSettings.IPHONEOS_DEPLOYMENT_TARGET;
      if (current && compareVersions(current.replace(/"/g, ''), IOS_DEPLOYMENT_TARGET) < 0) {
        entry.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = IOS_DEPLOYMENT_TARGET;
      }
    }
    return cfg;
  });

  // Meta's DAT frameworks are dynamic. React Native's Swift package integration links them into
  // the app but doesn't copy them into the bundle, so the app would crash at launch with
  // "Library not loaded: @rpath/MWDATCore.framework". Embed (and sign) the ones the app links.
  config = withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const phases = project.hash.project.objects.PBXShellScriptBuildPhase as
      | Record<string, { name?: string } | string>
      | undefined;
    const exists = Object.values(phases ?? {}).some(
      (phase) => typeof phase === 'object' && phase.name?.includes(EMBED_PHASE_NAME),
    );
    if (!exists) {
      project.addBuildPhase(
        [],
        'PBXShellScriptBuildPhase',
        EMBED_PHASE_NAME,
        project.getFirstTarget().uuid,
        {
          shellPath: '/bin/sh',
          shellScript: EMBED_SCRIPT,
        },
      );
    }
    return cfg;
  });

  config = withPodfileProperties(config, (cfg) => {
    const current = cfg.modResults['ios.deploymentTarget'] as string | undefined;
    if (!current || compareVersions(current, IOS_DEPLOYMENT_TARGET) < 0) {
      cfg.modResults['ios.deploymentTarget'] = IOS_DEPLOYMENT_TARGET;
    }
    if (props.datVersion?.ios) {
      cfg.modResults['nosebridge.datVersion'] = props.datVersion.ios;
    }
    return cfg;
  });

  return config;
};

const withNosebridgeAndroid: ConfigPlugin<NosebridgePluginProps> = (config, props) => {
  const scheme = resolveScheme(config, props);

  config = AndroidConfig.Permissions.withPermissions(config, [
    'android.permission.BLUETOOTH',
    'android.permission.BLUETOOTH_CONNECT',
    'android.permission.INTERNET',
  ]);

  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      'com.meta.wearable.mwdat.APPLICATION_ID',
      props.metaAppId ?? '0',
    );
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      'com.meta.wearable.mwdat.CLIENT_TOKEN',
      props.clientToken ?? '0',
    );

    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(manifest);
    const filters = activity['intent-filter'] ?? [];
    const hasScheme = filters.some((filter) =>
      filter.data?.some((data) => data.$['android:scheme'] === scheme),
    );
    if (!hasScheme) {
      filters.push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.DEFAULT' } },
          { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
        ],
        data: [{ $: { 'android:scheme': scheme } }],
      });
      activity['intent-filter'] = filters;
    }
    return cfg;
  });

  config = withGradleProperties(config, (cfg) => {
    const setProperty = (key: string, value: string) => {
      cfg.modResults = cfg.modResults.filter(
        (item) => !(item.type === 'property' && item.key === key),
      );
      cfg.modResults.push({ type: 'property', key, value });
    };
    const minSdk = cfg.modResults.find(
      (item) => item.type === 'property' && item.key === 'android.minSdkVersion',
    );
    if (!minSdk || (minSdk.type === 'property' && Number(minSdk.value) < ANDROID_MIN_SDK)) {
      setProperty('android.minSdkVersion', String(ANDROID_MIN_SDK));
    }
    if (props.datVersion?.android) {
      setProperty('nosebridge.datVersion', props.datVersion.android);
    }
    return cfg;
  });

  return config;
};

const withNosebridge: ConfigPlugin<NosebridgePluginProps | undefined> = (config, props = {}) => {
  config = withNosebridgeIos(config, props);
  config = withNosebridgeAndroid(config, props);
  return config;
};

/**
 * Wi-Fi entries the camera stream needs on iOS. Applied by the `@nosebridge/camera` plugin.
 */
export const withNosebridgeCamera: ConfigPlugin<NosebridgeCameraPluginProps | undefined> = (
  config,
  props = {},
) => {
  config = withInfoPlist(config, (cfg) => {
    const plist = cfg.modResults;
    plist.NSLocalNetworkUsageDescription =
      props.localNetworkUsageDescription ??
      (plist.NSLocalNetworkUsageDescription as string | undefined) ??
      DEFAULT_LOCAL_NETWORK;
    plist.NSBonjourServices = addUnique(plist.NSBonjourServices, '_bonjour._tcp');
    return cfg;
  });
  // The phone joins a Wi-Fi network hosted by the glasses.
  config = withEntitlementsPlist(config, (cfg) => {
    cfg.modResults['com.apple.developer.networking.HotspotConfiguration'] = true;
    cfg.modResults['com.apple.developer.networking.wifi-info'] = true;
    return cfg;
  });
  return config;
};

/** Microphone entries for speech and audio streaming. */
export const withNosebridgeMicrophone: ConfigPlugin<NosebridgeMicrophonePluginProps | undefined> = (
  config,
  props = {},
) => {
  return withInfoPlist(config, (cfg) => {
    const plist = cfg.modResults;
    plist.NSMicrophoneUsageDescription =
      props.microphoneUsageDescription ??
      (plist.NSMicrophoneUsageDescription as string | undefined) ??
      DEFAULT_MICROPHONE;
    plist.UIBackgroundModes = addUnique(plist.UIBackgroundModes, 'audio');
    return cfg;
  });
};

const pkg = require('../../package.json') as { name: string; version: string };

export default createRunOncePlugin(withNosebridge, pkg.name, pkg.version);
