# Adds the WidgetBridge plugin, App Group entitlements and the LiftLogWidget extension
# to the Xcode project that `npx cap add ios` generated. Run from the repo root.
require 'xcodeproj'

project_path = 'ios/App/App.xcodeproj'
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |t| t.name == 'App' } or abort('App target not found')

app_group = project.main_group.children.find { |g| g.respond_to?(:path) && g.path == 'App' && g.isa == 'PBXGroup' } or abort('App group not found')
%w[MainViewController.swift WidgetBridgePlugin.swift].each do |f|
  app.source_build_phase.add_file_reference(app_group.new_reference(f))
end
app_group.new_reference('App.entitlements')
app.build_configurations.each do |c|
  c.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
  c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '14.0'
end

widget = project.new_target(:app_extension, 'LiftLogWidget', :ios, '14.0')
wgroup = project.main_group.new_group('LiftLogWidget', 'LiftLogWidget')
widget.source_build_phase.add_file_reference(wgroup.new_reference('LiftLogWidget.swift'))
wgroup.new_reference('Info.plist')
wgroup.new_reference('LiftLogWidget.entitlements')
widget.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'com.kalpsoni.liftlog.widget'
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['INFOPLIST_FILE'] = 'LiftLogWidget/Info.plist'
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['CODE_SIGN_ENTITLEMENTS'] = 'LiftLogWidget/LiftLogWidget.entitlements'
  s['SWIFT_VERSION'] = '5.0'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '14.0'
  s['SKIP_INSTALL'] = 'YES'
  s['APPLICATION_EXTENSION_API_ONLY'] = 'YES'
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
end
%w[WidgetKit SwiftUI].each { |fw| widget.add_system_framework(fw) }

app.add_dependency(widget)
embed = app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.symbol_dst_subfolder_spec = :plug_ins
build_file = embed.add_file_reference(widget.product_reference, true)
build_file.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }

project.save
puts 'Widget target added'
