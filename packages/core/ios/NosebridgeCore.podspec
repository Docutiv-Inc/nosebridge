require 'json'
require_relative 'nosebridge_dat'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'NosebridgeCore'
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
  NosebridgeDAT.add_dependency(s, NosebridgeDAT.core_products)
  NosebridgeDAT.add_core_module_map_phase(s)

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.swift'
end
