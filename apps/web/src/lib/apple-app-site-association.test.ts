import { describe, expect, it } from 'vitest';
import { appleAppSiteAssociation } from './apple-app-site-association';

describe('appleAppSiteAssociation', () => {
  it('claims course, deck and share links for the configured team', () => {
    expect(appleAppSiteAssociation(' abcde12345 ')).toEqual({
      applinks: {
        details: [
          {
            appIDs: ['ABCDE12345.com.learnapp.mobile'],
            components: [{ '/': '/courses/*' }, { '/': '/decks/*' }, { '/': '/share/*' }],
          },
        ],
      },
    });
  });

  it.each([undefined, '', 'short', 'ABCDE-12345'])('claims nothing for %j', (value) => {
    expect(appleAppSiteAssociation(value)).toEqual({ applinks: { details: [] } });
  });
});
