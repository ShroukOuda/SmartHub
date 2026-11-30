// Karma configuration for SmartHub unit tests (Jasmine + ChromeHeadless).
// Added in Phase 1: the project shipped 54 `*.spec.ts` files but no test
// runner, no `test` architect in angular.json and no tsconfig.spec.json.
// `CHROME_BIN` is honoured when set. Otherwise, use a Chrome-for-Testing
// binary from the workspace cache when it exists (this environment's
// bundled Chromium at `/opt/meta-chromium` refuses to start for Karma).
// On a developer machine with Chrome on PATH, leave `CHROME_BIN` unset.
const fs = require('fs');
const path = require('path');
const cachedChrome = path.join(
  __dirname,
  '..',
  '.cache',
  'chrome-for-testing',
  'chrome-linux64',
  'chrome',
);
if (!process.env.CHROME_BIN && fs.existsSync(cachedChrome)) {
  process.env.CHROME_BIN = cachedChrome;
}

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('@angular-devkit/build-angular/plugins/karma'),
    ],
    client: {
      jasmine: {},
      clearContext: false,
    },
    jasmineHtmlReporter: {
      suppressAll: true,
    },
    reporters: ['progress', 'kjhtml'],
    browsers: ['ChromeHeadlessNoSandbox'],
    customLaunchers: {
      ChromeHeadlessNoSandbox: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      },
    },
    singleRun: true,
    restartOnFileChange: true,
  });
};
