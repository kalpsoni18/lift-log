Pod::Spec.new do |s|
  s.name           = 'HealthBridge'
  s.version        = '1.0.0'
  s.summary        = 'Reads Apple Health workouts (read-only)'
  s.homepage       = 'https://github.com/kalpsoni18/lift-log'
  s.license        = 'MIT'
  s.author         = 'Kalp Soni'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.frameworks     = 'HealthKit'
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.{h,m,swift}'
end
