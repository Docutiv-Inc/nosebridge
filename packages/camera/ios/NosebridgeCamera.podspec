require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))
core_dir = File.dirname(
  `node --print "require.resolve('@nosebridge/core/package.json', { paths: ['#{__dir__}'] })"`.strip
)
require File.join(core_dir, 'ios', 'nosebridge_dat.rb')

Pod::Spec.new do |s|
  s.name           = 'NosebridgeCamera'
  s.version        = package['version']
  s.summary        = package['description']
  s.description    = package['description']
  s.license        = package['license']
  s.author         = 'Nosebridge contributors'
  s.homepage       = 'https://github.com/artem-simutin/nosebridge'
  s.platforms      = { :ios => '17.2' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/artem-simutin/nosebridge.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # Frame processors take worklets (react-native-worklets, an optional peer dependency).
  s.dependency 'ExpoModulesWorklets'
  NosebridgeDAT.depend_on_core(s)

  s.pod_target_xcconfig = NosebridgeDAT::DEPENDENT_XCCONFIG.merge(
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
    # Explicit module scanning of NosebridgeCore's generated header fails against Expo's
    # precompiled ExpoModulesCore, so dependent pods build with implicit modules.
    'SWIFT_ENABLE_EXPLICIT_MODULES' => 'NO'
  )

  s.source_files = '**/*.swift'
end
