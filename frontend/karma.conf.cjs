module.exports = config => {
  config.set({
    frameworks: ['jasmine'],
    plugins: [require('karma-jasmine'), require('karma-chrome-launcher'), require('karma-coverage')],
    coverageReporter: {
      dir: require('node:path').join(__dirname, 'coverage', 'frontend'),
      subdir: '.',
      includeAllSources: true,
      reporters: [{ type: 'html' }, { type: 'lcovonly' }, { type: 'json-summary' }, { type: 'text-summary' }],
    },
    browserNoActivityTimeout: 30000,
  });
};
