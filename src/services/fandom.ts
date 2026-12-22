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

type SiteInfoResponse = { query?: { general?: { base?: string } } };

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
