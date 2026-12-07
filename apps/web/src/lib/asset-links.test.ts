import { describe, expect, it } from 'vitest';
import { assetLinks } from './asset-links';

const PLAY = Array(32).fill('AB').join(':');
const EAS = Array(32).fill('0F').join(':');

describe('assetLinks', () => {
  it('lists every configured signing certificate for the Android app', () => {
    expect(assetLinks(` ${PLAY.toLowerCase()} , ${EAS}`)).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.learnapp.mobile',
          sha256_cert_fingerprints: [PLAY, EAS],
        },
      },
    ]);
  });

  it.each([undefined, '', 'not-a-fingerprint', 'AB:CD'])('claims nothing for %j', (value) => {
    expect(assetLinks(value)).toEqual([]);
  });
});
