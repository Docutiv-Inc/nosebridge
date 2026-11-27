# Shared by every @nosebridge/* podspec: links the Meta Wearables DAT Swift package.
#
# Meta's binaries are not bundled in our npm packages. CocoaPods adds the Swift package
# (https://github.com/meta/meta-wearables-dat-ios) to the pod targets through React Native's
# `spm_dependency` helper, so Xcode downloads it from Meta when the app builds.
require 'json'
require 'shellwords'

module NosebridgeDAT
  REPOSITORY = 'https://github.com/meta/meta-wearables-dat-ios'.freeze

  # DAT Swift package products each @nosebridge package needs. Only NosebridgeCore declares the
  # Swift package (see `core_products`), so these are linked only when the package is installed.
  PACKAGE_PRODUCTS = {
    '@nosebridge/camera' => ['MWDATCamera'],
    '@nosebridge/display' => ['MWDATDisplay'],
    '@nosebridge/inputs' => ['MWDATInputs'],
    '@nosebridge/motion' => ['MWDATMotion'],
    '@nosebridge/speech' => ['MWDATSpeech'],
    '@nosebridge/mock-device' => ['MWDATMockDevice'],
  }.freeze

  # The DAT version comes from @nosebridge/core's package.json and can be overridden per app
  # with `"nosebridge.datVersion"` in ios/Podfile.properties.json (written by the config plugin).
  def self.version
    override = podfile_properties['nosebridge.datVersion']
    return override if override.is_a?(String) && !override.empty?

    core_package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))
    core_package.dig('nosebridge', 'dat', 'ios')
  end

  # React Native's `spm_dependency` builds each pod that uses a Swift package into the shared
  # products dir, and several such Swift pods there clash ("umbrella already covers this
  # directory"). So only NosebridgeCore declares the DAT package, with the products of every
  # installed @nosebridge package; the other pods find those modules in the shared products dir.
  def self.core_products
    app_root = File.dirname(Pod::Config.instance.installation_root.to_s)
    names = PACKAGE_PRODUCTS.keys
    script = "const r=[];for(const n of #{names.to_json}){try{require.resolve(n+'/package.json',{paths:[#{app_root.to_json}]});r.push(n)}catch(e){}}console.log(JSON.stringify(r))"
    installed = JSON.parse(`node -e #{Shellwords.escape(script)}`.strip)
    ['MWDATCore'] + installed.flat_map { |name| PACKAGE_PRODUCTS[name] }
  rescue StandardError => e
    Pod::UI.warn "[Nosebridge] Could not detect installed @nosebridge packages (#{e.message}); linking every DAT product"
    ['MWDATCore'] + PACKAGE_PRODUCTS.values.flatten
  end

  # Search paths for pods that import DAT modules built by NosebridgeCore's Swift package.
  DEPENDENT_XCCONFIG = {
    'SWIFT_INCLUDE_PATHS' => '$(inherited) "${PODS_CONFIGURATION_BUILD_DIR}"',
    'FRAMEWORK_SEARCH_PATHS' => '$(inherited) "${PODS_CONFIGURATION_BUILD_DIR}"',
  }.freeze

  def self.podfile_properties
    root = Pod::Config.instance.installation_root.to_s
    path = File.join(root, 'Podfile.properties.json')
    File.exist?(path) ? JSON.parse(File.read(path)) : {}
  rescue StandardError
    {}
  end

  CORE_READY_STAMP = '${PODS_CONFIGURATION_BUILD_DIR}/nosebridge-core-modulemap.stamp'.freeze

  # React Native's `spm_dependency` builds every pod that uses a Swift package straight into the
  # shared products dir, and rewrites the app's references to those pods' module maps. Pods that
  # depend on NosebridgeCore keep pointing at `<products>/NosebridgeCore/NosebridgeCore.modulemap`,
  # so this phase writes a module map there after NosebridgeCore compiles.
  def self.add_core_module_map_phase(spec)
    spec.script_phase = {
      name: 'Expose NosebridgeCore module map to dependent pods',
      execution_position: :after_compile,
      input_files: ['${DERIVED_SOURCES_DIR}/NosebridgeCore-Swift.h'],
      output_files: [CORE_READY_STAMP],
      script: <<~'SH'
        set -e
        LEGACY_DIR="${PODS_CONFIGURATION_BUILD_DIR}/NosebridgeCore"
        if [ "${CONFIGURATION_BUILD_DIR}" != "${LEGACY_DIR}" ]; then
          mkdir -p "${LEGACY_DIR}"
          cat > "${LEGACY_DIR}/NosebridgeCore.modulemap" <<MODULEMAP
        module NosebridgeCore {
          umbrella header "${PODS_ROOT}/Headers/Public/NosebridgeCore/NosebridgeCore-umbrella.h"
          export *
          module * { export * }
        }

        module NosebridgeCore.Swift {
          header "${DERIVED_SOURCES_DIR}/NosebridgeCore-Swift.h"
          requires objc
        }
        MODULEMAP
        fi
        touch "${PODS_CONFIGURATION_BUILD_DIR}/nosebridge-core-modulemap.stamp"
      SH
    }
  end

  # For pods that `import NosebridgeCore`: waits for the module map above before compiling.
  def self.depend_on_core(spec)
    spec.dependency 'NosebridgeCore'
    spec.script_phase = {
      name: 'Wait for NosebridgeCore module map',
      script: 'exit 0',
      execution_position: :before_compile,
      input_files: [CORE_READY_STAMP],
      output_files: ['${DERIVED_FILE_DIR}/nosebridge-core-ready']
    }
  end

  def self.add_dependency(spec, products)
    unless defined?(spm_dependency)
      react_native = File.dirname(
        `node --print "require.resolve('react-native/package.json', { paths: ['#{__dir__}'] })"`.strip
      )
      require File.join(react_native, 'scripts', 'react_native_pods')
    end

    spm_dependency(
      spec,
      url: REPOSITORY,
      requirement: { kind: 'exactVersion', version: version },
      products: products
    )
  end
end
