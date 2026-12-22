import {
  fandomNovelKey,
  fandomPageUrl,
  fandomSlugCandidates,
  fetchFandomPage,
  findFandomImageIndex,
  findFandomWiki,
  isFandomUrl,
  parseFandomUrl,
} from '../fandomApi';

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

  it('gives a novel the same link key across sources', () => {
    expect(fandomNovelKey('The Beginning After The End (WN)')).toBe(
      fandomNovelKey('Beginning after the End'),
    );
    expect(fandomNovelKey('Shadow Slave')).not.toBe(
      fandomNovelKey('Shadow Slave 2'),
    );
    expect(fandomNovelKey(' 全职高手 ')).toBe('全职高手');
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

  it('gives up on requests that hang', async () => {
    jest.useFakeTimers();
    mockFetch.mockImplementation(
      (_url: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(new Error('Aborted'))),
        ),
    );

    const loading = fetchFandomPage('https://shadowslave.fandom.com/wiki/A');
    jest.advanceTimersByTime(15000);

    await expect(loading).rejects.toThrow('Request timed out');
    jest.useRealTimers();
  });

  it('parses wiki page links', () => {
    expect(
      parseFandomUrl('https://shadowslave.fandom.com/wiki/Sunny/History#Early'),
    ).toEqual({
      wikiUrl: 'https://shadowslave.fandom.com',
      title: 'Sunny/History',
    });
    expect(
      parseFandomUrl('https://onepiece.fandom.com/es/wiki/Monkey_D._Luffy'),
    ).toEqual({
      wikiUrl: 'https://onepiece.fandom.com/es',
      title: 'Monkey D. Luffy',
    });
    expect(parseFandomUrl('https://shadowslave.fandom.com/')).toEqual({
      wikiUrl: 'https://shadowslave.fandom.com',
      title: undefined,
    });
    expect(parseFandomUrl('https://shadowslave.fandom.com/f/p/1')).toBe(
      undefined,
    );
    expect(parseFandomUrl('https://example.com/wiki/Sunny')).toBe(undefined);
  });

  it('builds page links that parse back to the same title', () => {
    const url = fandomPageUrl('https://x.fandom.com', 'Category:Sunny/A & B?');
    expect(parseFandomUrl(url)?.title).toBe('Category:Sunny/A & B?');
  });

  it('loads the main page and swaps in lazy-loaded images', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ query: { general: { mainpage: 'Main Page' } } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          parse: {
            title: 'Main Page',
            text: '<img alt="a" src="data:image/gif;base64,x" data-src="https://img/a.png">',
          },
        }),
      });

    await expect(
      fetchFandomPage('https://shadowslave.fandom.com'),
    ).resolves.toMatchObject({
      title: 'Main Page',
      url: 'https://shadowslave.fandom.com/wiki/Main_Page',
      html: '<img alt="a" src="https://img/a.png" data-src="https://img/a.png">',
    });
    expect(mockFetch.mock.calls[1][0]).toContain('page=Main%20Page');
  });

  it('drops noscript copies and enlarges gallery thumbnails', async () => {
    const thumb =
      'https://static.wikia.nocookie.net/lotm/images/4/4d/Zhou.jpg/revision/latest/scale-to-width-down/62?cb=1';
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        parse: {
          title: 'Klein',
          text: `<noscript><img src="${thumb}"></noscript><img src="data:image/gif;base64,x" class="thumbimage lazyload" alt="Zhou" data-caption="Zhou Mingrui" data-src="${thumb}" />`,
        },
      }),
    });

    const { html, images } = await fetchFandomPage(
      'https://lotm.fandom.com/wiki/Klein',
    );

    expect(html).not.toContain('noscript');
    expect(html).toContain('scale-to-width-down/400');
    expect(images).toEqual([
      {
        url: 'https://static.wikia.nocookie.net/lotm/images/4/4d/Zhou.jpg/revision/latest?cb=1',
        name: undefined,
        caption: 'Zhou Mingrui',
      },
    ]);
  });

  it('collects page images for the viewer and finds the one tapped', async () => {
    const img = (file: string, extra = '') =>
      `<img src="https://static.wikia.nocookie.net/ss/images/${file}/revision/latest/scale-to-width-down/268?cb=1" ${extra} />`;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        parse: {
          title: 'Sunny',
          text: [
            img(
              '8/87/Art.png',
              'alt="Fan &amp; art" data-image-name="Art.png"',
            ),
            img('4/44/Icon.png', 'width="11"'),
            img('8/87/Art.png'),
            img('7/73/Card.png', 'data-image-name="Card final.png"'),
          ].join(''),
        },
      }),
    });

    const { images } = await fetchFandomPage(
      'https://shadowslave.fandom.com/wiki/Sunny',
    );

    expect(images).toEqual([
      {
        url: 'https://static.wikia.nocookie.net/ss/images/8/87/Art.png/revision/latest?cb=1',
        name: 'Art.png',
        caption: 'Fan & art',
      },
      {
        url: 'https://static.wikia.nocookie.net/ss/images/7/73/Card.png/revision/latest?cb=1',
        name: 'Card final.png',
        caption: undefined,
      },
    ]);
    expect(
      findFandomImageIndex(
        images,
        'https://static.wikia.nocookie.net/ss/images/7/73/Card.png/revision/latest?cb=2',
      ),
    ).toBe(1);
    expect(
      findFandomImageIndex(
        images,
        'https://shadowslave.fandom.com/wiki/File:Card_final.png',
      ),
    ).toBe(1);
    expect(
      findFandomImageIndex(images, 'https://shadowslave.fandom.com/wiki/Sunny'),
    ).toBe(-1);
  });

  it('reports pages the wiki does not have', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        error: { info: "The page you specified doesn't exist." },
      }),
    });

    await expect(
      fetchFandomPage('https://shadowslave.fandom.com/wiki/Nope'),
    ).rejects.toThrow("The page you specified doesn't exist.");
  });
});
