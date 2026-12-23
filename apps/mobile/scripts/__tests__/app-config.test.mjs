import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const configure = require('../../app.config.js');
const base = require('../../app.json').expo;

test('release build cannot be downgraded by APP_ENV', () => {
  const previous = { ...process.env };
  try {
    process.env.EAS_BUILD_PROFILE = 'preview';
    process.env.APP_ENV = 'development';
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:4000';
    assert.throws(() => configure({ config: base }), /APP_ENV.*profile/);
  } finally { process.env = previous; }
});
function configureWith(env) {
  const previous = { ...process.env };
  try {
    delete process.env.EAS_BUILD_PROFILE;
    Object.assign(process.env, env);
    return configure({ config: base });
  } finally { process.env = previous; }
}

test('an https build claims the course, deck and share links of its own origin', () => {
  const { android } = configureWith({ APP_ENV: 'preview', EXPO_PUBLIC_API_URL: 'https://learn.example' });
  assert.deepEqual(android.intentFilters, [{
    action: 'VIEW',
    autoVerify: true,
    data: [
      { scheme: 'https', host: 'learn.example', pathPrefix: '/courses/' },
      { scheme: 'https', host: 'learn.example', pathPrefix: '/decks/' },
      { scheme: 'https', host: 'learn.example', pathPrefix: '/share/' },
    ],
    category: ['BROWSABLE', 'DEFAULT'],
  }]);
  assert.equal(android.package, base.android.package);
});

test('an https build claims the same origin for iOS Universal Links', () => {
  const { ios } = configureWith({ APP_ENV: 'preview', EXPO_PUBLIC_API_URL: 'https://learn.example' });
  assert.deepEqual(ios.associatedDomains, ['applinks:learn.example']);
  assert.equal(ios.bundleIdentifier, base.ios.bundleIdentifier);
});

test('a local http build claims no web links', () => {
  const { android, ios } = configureWith({ APP_ENV: 'development', EXPO_PUBLIC_API_URL: 'http://10.0.2.2:4000' });
  assert.equal(android.intentFilters, undefined);
  assert.equal(ios.associatedDomains, undefined);
});

test('channels and update target agree with the checked-in project', () => {
  const eas = require('../../eas.json');
  for (const environment of ['development', 'preview', 'production']) {
    assert.equal(eas.build[environment].channel, environment);
    assert.equal(eas.build[environment].env.APP_ENV, environment);
  }
  assert.equal(base.updates.url, `https://u.expo.dev/${base.extra.eas.projectId}`);
  assert.equal(base.runtimeVersion.policy, 'fingerprint');
});

test('source maps go to Sentry only when organization and project are both set', () => {
  const env = { APP_ENV: 'preview', EXPO_PUBLIC_API_URL: 'https://learn.example' };
  const sentry = (extra) => configureWith({ ...env, SENTRY_ORG: '', SENTRY_PROJECT: '', ...extra }).plugins
    .filter((plugin) => plugin[0] === '@sentry/react-native/expo');
  assert.deepEqual(sentry({}), []);
  assert.deepEqual(sentry({ SENTRY_ORG: 'uit' }), []);
  assert.deepEqual(sentry({ SENTRY_ORG: 'uit', SENTRY_PROJECT: 'learn' }),
    [['@sentry/react-native/expo', { organization: 'uit', project: 'learn' }]]);
});
