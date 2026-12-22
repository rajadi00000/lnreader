import { fandomSlugCandidates, findFandomWiki, isFandomUrl } from '../fandom';

const mockFetch = jest.fn();
global.fetch = mockFetch;

const siteInfo = (base: string) => ({
  ok: true,
  json: async () => ({ query: { general: { base } } }),
});

describe('fandom', () => {
  beforeEach(() => mockFetch.mockReset());

  it('builds subdomain candidates from the novel title', () => {
    expect(fandomSlugCandidates('The Beginning After the End')).toEqual([
      'thebeginningaftertheend',
      'the-beginning-after-the-end',
      'beginningaftertheend',
      'beginning-after-the-end',
    ]);
    expect(fandomSlugCandidates('Reverend Insanity (Gu Zhen Ren)')).toEqual([
      'reverendinsanity',
      'reverend-insanity',
    ]);
    expect(fandomSlugCandidates('全职高手')).toEqual([]);
  });

  it('only accepts https fandom.com links', () => {
    expect(isFandomUrl('https://shadowslave.fandom.com/wiki/Main')).toBe(true);
    expect(isFandomUrl('https://fandom.com.evil.example/')).toBe(false);
    expect(isFandomUrl('javascript:alert(1)')).toBe(false);
  });

  it('returns the main page of the first wiki that exists', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce(
        siteInfo('https://shadow-slave.fandom.com/wiki/Shadow_Slave_Wiki'),
      );

    await expect(findFandomWiki('Shadow Slave')).resolves.toBe(
      'https://shadow-slave.fandom.com/wiki/Shadow_Slave_Wiki',
    );
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('returns undefined when no wiki is found', async () => {
    mockFetch.mockRejectedValue(new Error('network'));

    await expect(findFandomWiki('Unknown Novel')).resolves.toBeUndefined();
  });
});
