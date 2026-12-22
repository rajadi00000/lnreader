import { useMMKVObject } from 'react-native-mmkv';
import NativeFile from '@modules/native-file';
import { getMMKVObject, MMKVStorage, setMMKVObject } from '@utils/mmkv/mmkv';
import { ROOT_STORAGE } from '@utils/Storages';
import type { BackupSource } from '@services/backup/backupSource';
import {
  FandomPage,
  fetchFandomPage,
  fetchWithTimeout,
  imageKey,
  isFandomImageUrl,
  parseFandomUrl,
} from './fandomApi';

export const SAVED_PAGES_KEY = 'FANDOM_SAVED_PAGES';
const SAVED_PAGES_DIR = `${ROOT_STORAGE}/FandomWiki`;
const SAVED_PAGES_BACKUP_INDEX = 'Pages.json';
const IMAGE_DOWNLOAD_CONCURRENCY = 4;

export interface SavedPageInfo {
  key: string;
  title: string;
  url: string;
  file: string;
  size: number;
  savedAt: number;
}

type SavedPages = Record<string, SavedPageInfo>;

const getSavedPages = () => getMMKVObject<SavedPages>(SAVED_PAGES_KEY) ?? {};

const setSavedPages = (pages: SavedPages) =>
  setMMKVObject(SAVED_PAGES_KEY, pages);

export const useSavedPages = () => {
  const [pages] = useMMKVObject<SavedPages>(SAVED_PAGES_KEY, MMKVStorage);
  return pages ?? {};
};

/** Identifies a page regardless of how its link was written. */
export const savedPageKey = (url: string) => {
  const ref = parseFandomUrl(url);
  return ref?.title ? `${ref.wikiUrl}|${ref.title}` : undefined;
};

const hash = (text: string) => {
  let value = 5381;
  for (let i = 0; i < text.length; i++) {
    value = (value * 33) ^ text.charCodeAt(i);
  }
  return (value >>> 0).toString(36);
};

const pageFileName = (key: string) => `${hash(key)}.json`;

const deleteFile = async (path: string) => {
  try {
    await NativeFile.unlink(path);
  } catch {
    // Already gone.
  }
};

const decodeAmp = (url: string) => url.replace(/&amp;/g, '&');

const toDataUri = async (url: string) => {
  const res = await fetchWithTimeout(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const type = res.headers.get('content-type') ?? 'image/png';
  const blob = await res.blob();
  const dataUri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return dataUri.replace(/^data:[^;,]*/, `data:${type}`);
};

// Images are embedded in the page so it shows fully without a connection.
const embedImages = async (page: FandomPage): Promise<FandomPage> => {
  const sources = [
    ...new Set(
      [...page.html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)]
        .map(match => match[1])
        .filter(src => isFandomImageUrl(decodeAmp(src))),
    ),
  ];
  const embedded = new Map<string, string>();
  for (let i = 0; i < sources.length; i += IMAGE_DOWNLOAD_CONCURRENCY) {
    await Promise.all(
      sources.slice(i, i + IMAGE_DOWNLOAD_CONCURRENCY).map(async src => {
        try {
          embedded.set(src, await toDataUri(decodeAmp(src)));
        } catch {
          // Left as a link; it still shows when online.
        }
      }),
    );
  }
  const html = page.html.replace(/<img\b[^>]*>/g, tag => {
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1];
    const dataUri = src ? embedded.get(src) : undefined;
    return dataUri
      ? tag
          .replace(/\ssrc="[^"]*"/, () => ` src="${dataUri}"`)
          .replace(/\ssrcset="[^"]*"/, '')
      : tag;
  });
  const byImage = new Map(
    [...embedded].map(([src, dataUri]) => [imageKey(decodeAmp(src)), dataUri]),
  );
  return {
    ...page,
    html,
    images: page.images.map(image => ({
      ...image,
      savedUrl: image.savedUrl ?? byImage.get(imageKey(image.url)),
    })),
  };
};

export const savePageOffline = async (page: FandomPage) => {
  const key = savedPageKey(page.url);
  if (!key) {
    throw new Error(`Cannot save ${page.url}`);
  }
  const offline = await embedImages(page);
  await NativeFile.mkdir(SAVED_PAGES_DIR);
  const file = `${SAVED_PAGES_DIR}/${pageFileName(key)}`;
  await NativeFile.writeFile(file, JSON.stringify(offline));
  const size = await NativeFile.fileSize(file);
  setSavedPages({
    ...getSavedPages(),
    [key]: {
      key,
      title: page.title,
      url: page.url,
      file,
      size,
      savedAt: Date.now(),
    },
  });
};

/** Copies the saved pages into `dir`, listed in an index file there. */
export const backupSavedPages = async (dir: string) => {
  const pages = Object.values(getSavedPages());
  if (pages.length === 0) {
    return;
  }
  await NativeFile.mkdir(dir);
  const backedUp: SavedPageInfo[] = [];
  for (const page of pages) {
    try {
      await NativeFile.copyFile(page.file, `${dir}/${pageFileName(page.key)}`);
      backedUp.push(page);
    } catch {
      // Its offline copy is gone; the page still opens online.
    }
  }
  await NativeFile.writeFile(
    `${dir}/${SAVED_PAGES_BACKUP_INDEX}`,
    JSON.stringify(backedUp),
  );
};

/**
 * Restores pages written by `backupSavedPages` into `dir` of a backup, next to
 * the pages already saved. Throws after restoring what it can if any fail.
 */
export const restoreSavedPages = async (source: BackupSource, dir: string) => {
  const indexPath = `${dir}/${SAVED_PAGES_BACKUP_INDEX}`;
  if (!(await source.exists(indexPath))) {
    return;
  }
  const backedUp: unknown = JSON.parse(await source.readFile(indexPath));
  if (!Array.isArray(backedUp)) {
    throw new Error('Invalid saved wiki pages');
  }
  await NativeFile.mkdir(SAVED_PAGES_DIR);
  const restored: SavedPages = {};
  let failed = false;
  for (const page of backedUp as (Partial<SavedPageInfo> | null)[]) {
    const { key: backupKey, title, url, savedAt } = page ?? {};
    const key = typeof url === 'string' ? savedPageKey(url) : undefined;
    if (
      !key ||
      typeof url !== 'string' ||
      typeof backupKey !== 'string' ||
      typeof title !== 'string'
    ) {
      failed = true;
      continue;
    }
    const file = `${SAVED_PAGES_DIR}/${pageFileName(key)}`;
    try {
      // Backup file names are hashes, so the entry cannot point outside `dir`.
      await source.takeFile(`${dir}/${pageFileName(backupKey)}`, file);
      restored[key] = {
        key,
        title,
        url,
        file,
        size: await NativeFile.fileSize(file),
        savedAt: typeof savedAt === 'number' ? savedAt : Date.now(),
      };
    } catch {
      failed = true;
    }
  }
  setSavedPages({ ...getSavedPages(), ...restored });
  if (failed) {
    throw new Error('Some saved wiki pages could not be restored');
  }
};

export const removeSavedPage = async (key: string) => {
  const { [key]: removed, ...rest } = getSavedPages();
  if (!removed) {
    return;
  }
  setSavedPages(rest);
  await deleteFile(removed.file);
};

export const removeAllSavedPages = async () => {
  const pages = Object.values(getSavedPages());
  setSavedPages({});
  await Promise.all(pages.map(page => deleteFile(page.file)));
};

const loadSavedPage = async (url: string) => {
  const key = savedPageKey(url);
  const info = key ? getSavedPages()[key] : undefined;
  if (!info) {
    return undefined;
  }
  try {
    return JSON.parse(await NativeFile.readFile(info.file)) as FandomPage;
  } catch {
    return undefined;
  }
};

/** The saved copy when there is one, so it opens instantly and offline. */
export const loadFandomPage = async (url: string) =>
  (await loadSavedPage(url)) ?? fetchFandomPage(url);

/** Fetches the live page, updating its saved copy in the background. */
export const refreshFandomPage = async (url: string) => {
  const page = await fetchFandomPage(url);
  const key = savedPageKey(page.url);
  if (key && getSavedPages()[key]) {
    savePageOffline(page).catch(() => {});
  }
  return page;
};
