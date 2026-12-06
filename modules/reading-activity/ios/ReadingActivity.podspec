# The reading room's Live Activity: the app starts, updates and ends it; the
# widget extension (targets/widget/ReadingRoomActivity.swift) draws it.
Pod::Spec.new do |s|
  s.name           = 'ReadingActivity'
  s.version        = '1.0.0'
  s.summary        = 'Live Activity for the club reading room'
  s.author         = 'Bookish'
  s.homepage       = 'https://github.com/irmakari/bookish-app'
  s.license        = { type: 'Proprietary' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
  s.source_files = '**/*.swift'
end
