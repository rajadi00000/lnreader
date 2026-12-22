import { ThemeColors } from '@theme/types';
import { FandomPage } from './fandomApi';

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const buildWikiHtml = (page: FandomPage, theme: ThemeColors) => {
  const card = theme.surfaceContainerHigh ?? theme.surface;
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'">
<style>
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 16px;
  background: ${theme.background};
  color: ${theme.onSurface};
  font-family: sans-serif;
  font-size: 16px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
a { color: ${theme.primary}; text-decoration: none; }
a.new { color: ${theme.error}; }
h1 { font-size: 1.6em; margin: 0 0 12px; }
h2 {
  font-size: 1.3em;
  margin: 24px 0 8px;
  padding-bottom: 4px;
  border-bottom: 1px solid ${theme.outlineVariant};
}
h3 { font-size: 1.1em; margin: 16px 0 6px; }
img { max-width: 100%; height: auto; }
table {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
  margin: 12px 0;
}
th, td {
  border: 1px solid ${theme.outlineVariant};
  padding: 4px 6px;
  vertical-align: top;
}
blockquote {
  margin: 12px 0;
  padding: 4px 12px;
  border-left: 4px solid ${theme.primary};
}
figure, .thumb { margin: 12px 0; text-align: center; }
figcaption, .thumbcaption, .caption {
  font-size: 0.85em;
  color: ${theme.onSurfaceVariant};
}
sup.reference { font-size: 0.75em; }
.portable-infobox {
  width: 100%;
  margin: 0 0 16px;
  border-radius: 12px;
  overflow: hidden;
  background: ${card};
}
.pi-title { margin: 0; padding: 12px; text-align: center; font-size: 1.2em; }
.pi-header {
  margin: 0;
  padding: 6px 12px;
  text-align: center;
  font-size: 1em;
  background: ${theme.secondaryContainer};
  color: ${theme.onSecondaryContainer};
}
.pi-image, .pi-media { display: block; padding: 8px; text-align: center; }
.pi-data {
  display: flex;
  gap: 12px;
  padding: 6px 12px;
  border-top: 1px solid ${theme.outlineVariant};
}
.pi-data-label { flex: 0 0 38%; margin: 0; font-size: 0.9em; }
.pi-data-value { flex: 1; min-width: 0; }
.pi-horizontal-group { width: 100%; }
.toc {
  display: inline-block;
  margin: 12px 0;
  padding: 8px 16px;
  border-radius: 12px;
  background: ${card};
}
.toc ul { list-style: none; margin: 0; padding-left: 12px; }
.navbox { font-size: 0.85em; }
.pi-image-collection, .wikia-gallery {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding: 8px;
}
.pi-image-collection > .wds-tab__content {
  display: block;
  flex: 0 0 85%;
  scroll-snap-align: center;
}
.wikia-gallery { margin: 12px 0; padding: 0 0 8px; }
.wikia-gallery-caption:empty { display: none; }
.wikia-gallery-item {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  width: auto !important;
  padding: 6px;
  border-radius: 12px;
  background: ${card};
  scroll-snap-align: start;
}
.wikia-gallery .thumb, .wikia-gallery .gallery-image-wrapper,
.wikia-gallery a.image {
  position: static !important;
  display: block;
  width: auto !important;
  height: auto !important;
}
.wikia-gallery img {
  display: block;
  width: auto;
  height: 180px;
  max-width: 70vw;
  object-fit: contain;
  border-radius: 8px;
}
.wikia-gallery .lightbox-caption {
  width: auto !important;
  max-width: 70vw;
  margin-top: 4px;
  font-size: 0.85em;
  text-align: center;
  color: ${theme.onSurfaceVariant};
}
.pi-image-collection::before, .pi-image-collection::after,
.wikia-gallery::before, .wikia-gallery::after {
  position: sticky;
  flex: 0 0 32px;
  align-self: center;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-bottom: 3px;
  border-radius: 50%;
  font-size: 26px;
  color: ${theme.onPrimary};
  background: ${theme.primary};
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
  pointer-events: none;
  opacity: 0;
  animation: linear both;
  /* Hidden when the strip can't scroll, since the timeline is then inactive. */
  animation-timeline: scroll(nearest inline);
}
.pi-image-collection::before, .wikia-gallery::before {
  content: '\\2039';
  left: 4px;
  margin-right: -40px;
  animation-name: wiki-strip-start;
}
.pi-image-collection::after, .wikia-gallery::after {
  content: '\\203A';
  right: 4px;
  margin-left: -40px;
  animation-name: wiki-strip-end;
}
@keyframes wiki-strip-start {
  0% { opacity: 0; }
  5%, 100% { opacity: 0.9; }
}
@keyframes wiki-strip-end {
  0%, 95% { opacity: 0.9; }
  100% { opacity: 0; }
}
@supports not (animation-timeline: scroll()) {
  .pi-image-collection::after, .wikia-gallery::after { opacity: 0.9; }
}
.pi-image-collection::-webkit-scrollbar, .wikia-gallery::-webkit-scrollbar {
  height: 4px;
}
.pi-image-collection::-webkit-scrollbar-thumb,
.wikia-gallery::-webkit-scrollbar-thumb {
  border-radius: 2px;
  background: ${theme.primary};
}
.mw-editsection, .noprint, .printfooter, .mw-empty-elt, .wds-tabs__wrapper,
.toctogglecheckbox, .toctogglespan { display: none; }
</style>
</head>
<body>
<h1>${escapeHtml(page.title)}</h1>
${page.html}
</body>
</html>`;
};
