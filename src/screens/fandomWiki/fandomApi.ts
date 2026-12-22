const FANDOM_URL = /^https:\/\/([a-z0-9-]+\.)+fandom\.com(\/|$)/i;

export const isFandomUrl = (url: string) => FANDOM_URL.test(url);

export const fandomSearchUrl = (novelName: string) =>
  `https://community.fandom.com/wiki/Special:SearchCommunity?query=${encodeURIComponent(novelName)}`;

export const fandomSlugCandidates = (novelName: string): string[] => {
  const words =
    novelName
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s*[([].*$/, '')
      .match(/[a-z0-9]+/g) ?? [];
  const withoutArticle = words[0] === 'the' ? words.slice(1) : [];
  const slugs = [
    words.join(''),
    words.join('-'),
    withoutArticle.join(''),
    withoutArticle.join('-'),
  ];
  return [...new Set(slugs.filter(slug => slug.length > 1))];
};

type SiteInfoResponse = {
  query?: { general?: { base?: string; mainpage?: string } };
};

const getWikiMainPage = async (slug: string) => {
  try {
    const res = await fetch(
      `https://${slug}.fandom.com/api.php?action=query&meta=siteinfo&siprop=general&format=json`,
    );
    if (!res.ok) {
      return undefined;
    }
    const data: SiteInfoResponse = await res.json();
    const base = data.query?.general?.base;
    return base && isFandomUrl(base) ? base : undefined;
  } catch {
    return undefined;
  }
};

export const findFandomWiki = async (novelName: string) => {
  for (const slug of fandomSlugCandidates(novelName)) {
    const url = await getWikiMainPage(slug);
    if (url) {
      return url;
    }
  }
  return undefined;
};

const FANDOM_PAGE_URL =
  /^(https:\/\/(?:[a-z0-9-]+\.)+fandom\.com)(\/[a-z]{2,3}(?:-[a-z]+)?)?(?:\/wiki\/([^?#]+))?\/?(?:[?#].*)?$/i;

export interface FandomPageRef {
  /** Wiki root including the language path, e.g. `https://x.fandom.com/es`. */
  wikiUrl: string;
  /** Page title; the wiki's main page when missing. */
  title?: string;
}

export const parseFandomUrl = (url: string): FandomPageRef | undefined => {
  const match = url.match(FANDOM_PAGE_URL);
  if (!match) {
    return undefined;
  }
  const [, origin, lang = '', path] = match;
  let title: string | undefined;
  if (path) {
    try {
      title = decodeURIComponent(path).replace(/_/g, ' ');
    } catch {
      return undefined;
    }
  }
  return { wikiUrl: (origin + lang).toLowerCase(), title };
};

export const fandomPageUrl = (wikiUrl: string, title: string) =>
  `${wikiUrl}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))
    .replace(/%2F/g, '/')
    .replace(/%3A/g, ':')}`;

// Fandom ships placeholder `src`s and swaps in `data-src` with its own script,
// and the <noscript> copies would show twice since scripts are off here.
// Gallery thumbnails are tiny, so they get a size fit for the image strip.
const showLazyImages = (html: string) =>
  html
    .replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
    .replace(/<img\b[^>]*>/g, tag => {
      const dataSrc = tag.match(/\sdata-src="([^"]+)"/)?.[1];
      const shown = dataSrc
        ? tag.replace(/\ssrc="[^"]*"/, ` src="${dataSrc}"`)
        : tag;
      return /\sclass="[^"]*\bthumbimage\b/.test(shown)
        ? shown.replace(/scale-to-width-down\/\d+/g, 'scale-to-width-down/400')
        : shown;
    });

export interface FandomImage {
  url: string;
  name?: string;
  caption?: string;
}

export interface FandomPage {
  title: string;
  url: string;
  html: string;
  images: FandomImage[];
}

export const isFandomImageUrl = (url: string) =>
  /^https:\/\/(static|vignette)\.wikia\.nocookie\.net\//i.test(url);

const fullImageUrl = (url: string) =>
  url.replace(/\/revision\/latest\/[^?]*/, '/revision/latest');

const imageKey = (url: string) => fullImageUrl(url).split('?')[0];

const decodeHtml = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const attribute = (tag: string, name: string) => {
  const value = tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  return value ? decodeHtml(value) : undefined;
};

// Icons are tiny and not worth opening full screen.
const MIN_IMAGE_WIDTH = 48;

const extractImages = (html: string) => {
  const images: FandomImage[] = [];
  const seen = new Set<string>();
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    const src = attribute(tag, 'src');
    const width = Number(attribute(tag, 'width'));
    if (!src || !isFandomImageUrl(src) || width < MIN_IMAGE_WIDTH) {
      continue;
    }
    const key = imageKey(src);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    images.push({
      url: fullImageUrl(src),
      name: attribute(tag, 'data-image-name'),
      caption: attribute(tag, 'data-caption') ?? attribute(tag, 'alt'),
    });
  }
  return images;
};

/** Index in `images` of the image a link points to, or -1. */
export const findFandomImageIndex = (images: FandomImage[], url: string) => {
  if (isFandomImageUrl(url)) {
    const key = imageKey(url);
    return images.findIndex(image => imageKey(image.url) === key);
  }
  const name = parseFandomUrl(url)?.title?.match(/^File:(.+)$/)?.[1];
  return name ? images.findIndex(image => image.name === name) : -1;
};

type ParseResponse = {
  parse?: { title: string; text: string };
  error?: { info?: string };
};

const fetchJson = async <T>(url: string): Promise<T> => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
};

export const fetchFandomPage = async (url: string): Promise<FandomPage> => {
  const ref = parseFandomUrl(url);
  if (!ref) {
    throw new Error(`Not a Fandom wiki page: ${url}`);
  }
  const api = `${ref.wikiUrl}/api.php`;
  let title = ref.title;
  if (!title) {
    const info = await fetchJson<SiteInfoResponse>(
      `${api}?action=query&meta=siteinfo&siprop=general&format=json`,
    );
    title = info.query?.general?.mainpage;
    if (!title) {
      throw new Error(`Not a Fandom wiki: ${url}`);
    }
  }
  const data = await fetchJson<ParseResponse>(
    `${api}?action=parse&page=${encodeURIComponent(title)}&prop=text&redirects=1&disableeditsection=1&format=json&formatversion=2`,
  );
  if (!data.parse) {
    throw new Error(data.error?.info ?? `Page not found: ${title}`);
  }
  const html = showLazyImages(data.parse.text);
  return {
    title: data.parse.title,
    url: fandomPageUrl(ref.wikiUrl, data.parse.title),
    html,
    images: extractImages(html),
  };
};
