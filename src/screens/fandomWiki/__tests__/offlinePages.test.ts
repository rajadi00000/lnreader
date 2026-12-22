import NativeFile from '@modules/native-file';
import { MMKVStorage } from '@utils/mmkv/mmkv';
import { FandomPage } from '../fandomApi';
import {
  loadFandomPage,
  removeAllSavedPages,
  removeSavedPage,
  savedPageKey,
  savePageOffline,
} from '../offlinePages';

const mockFetch = jest.fn();
global.fetch = mockFetch;

class MockFileReader {
  result: string | null = null;
  onloadend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL() {
    this.result = 'data:application/octet-stream;base64,QUJD';
    this.onloadend?.();
  }
}
global.FileReader = MockFileReader as unknown as typeof FileReader;

const imageUrl =
  'https://static.wikia.nocookie.net/ss/images/8/87/Art.png/revision/latest/scale-to-width-down/268?cb=1';

const page: FandomPage = {
  title: 'Sunny',
  url: 'https://shadowslave.fandom.com/wiki/Sunny',
  html: `<p>Hi</p><img src="${imageUrl}" srcset="${imageUrl} 1x" alt="Art">`,
  images: [
    {
      url: 'https://static.wikia.nocookie.net/ss/images/8/87/Art.png/revision/latest?cb=1',
      name: 'Art.png',
    },
  ],
};

const files = new Map<string, string>();

describe('offline wiki pages', () => {
  beforeEach(() => {
    MMKVStorage.clearAll();
    files.clear();
    mockFetch.mockReset();
    jest.mocked(NativeFile.unlink).mockClear();
    jest
      .mocked(NativeFile.writeFile)
      .mockImplementation(async (path, content) => {
        files.set(path, content);
      });
    jest
      .mocked(NativeFile.readFile)
      .mockImplementation(async path => files.get(path) ?? '');
    jest
      .mocked(NativeFile.fileSize)
      .mockImplementation(async path => files.get(path)?.length ?? 0);
  });

  it('keys pages by wiki and title however the link is written', () => {
    expect(
      savedPageKey('https://shadowslave.fandom.com/wiki/Sunny#Abilities'),
    ).toBe(savedPageKey('https://shadowslave.fandom.com/wiki/Sunny'));
    expect(savedPageKey('https://shadowslave.fandom.com/')).toBeUndefined();
  });

  it('saves a page with its images and opens it without the network', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      headers: { get: () => 'image/png' },
      blob: async () => ({}),
    });

    await savePageOffline(page);
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error('offline'));

    const loaded = await loadFandomPage(
      'https://shadowslave.fandom.com/wiki/Sunny#Abilities',
    );

    expect(loaded.html).toBe(
      '<p>Hi</p><img src="data:image/png;base64,QUJD" alt="Art">',
    );
    expect(loaded.images[0].savedUrl).toBe('data:image/png;base64,QUJD');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('keeps an image as a link when it cannot be downloaded', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 404 });

    await savePageOffline(page);
    const loaded = await loadFandomPage(page.url);

    expect(loaded.html).toBe(page.html);
    expect(loaded.images[0].savedUrl).toBeUndefined();
  });

  it('frees the space when saved pages are removed', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 404 });
    await savePageOffline(page);
    await savePageOffline({
      ...page,
      title: 'Nephis',
      url: 'https://shadowslave.fandom.com/wiki/Nephis',
    });

    await removeSavedPage(savedPageKey(page.url)!);
    expect(NativeFile.unlink).toHaveBeenCalledTimes(1);

    await removeAllSavedPages();
    expect(NativeFile.unlink).toHaveBeenCalledTimes(2);
    expect(MMKVStorage.getString('FANDOM_SAVED_PAGES')).toBe('{}');
  });
});
