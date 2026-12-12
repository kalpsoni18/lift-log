# Adds the LiftLogWidget extension to the Xcode project that `expo prebuild` generated. Safe to run twice. Run from the app root.
require 'xcodeproj'

project = Xcodeproj::Project.open('ios/LiftLogv2.xcodeproj')
app = project.targets.find { |t| t.name == 'LiftLogv2' } or abort('LiftLogv2 target not found')
if project.targets.any? { |t| t.name == 'LiftLogWidget' }
  puts 'Widget target already there'
  exit 0
end

widget = project.new_target(:app_extension, 'LiftLogWidget', :ios, '16.4')
group = project.main_group.new_group('LiftLogWidget', 'LiftLogWidget')
widget.source_build_phase.add_file_reference(group.new_reference('LiftLogWidget.swift'))
group.new_reference('Info.plist')
group.new_reference('LiftLogWidget.entitlements')
widget.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'com.kalpsoni.liftlog.v2.widget'
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['INFOPLIST_FILE'] = 'LiftLogWidget/Info.plist'
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['CODE_SIGN_ENTITLEMENTS'] = 'LiftLogWidget/LiftLogWidget.entitlements'
  s['SWIFT_VERSION'] = '5.0'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '16.4'
  s['SKIP_INSTALL'] = 'YES'
  s['APPLICATION_EXTENSION_API_ONLY'] = 'YES'
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
end
%w[WidgetKit SwiftUI].each { |fw| widget.add_system_framework(fw) }

app.add_dependency(widget)
embed = app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.symbol_dst_subfolder_spec = :plug_ins
bf = embed.add_file_reference(widget.product_reference, true)
bf.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
project.save
puts 'Widget target added'
