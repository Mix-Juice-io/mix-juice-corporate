// Post-build checks on dist/ that the type checker and linter cannot see.
// Run after `npm run build`; exits non-zero with a list of problems.
//
//   (a) Every internal href/src resolves to a file in dist/. Page links must
//       end with "/" because astro.config uses trailingSlash: 'always'.
//       In-page "#id" links point to an element on the page, and ids are
//       unique per page (table of contents anchors depend on both).
//   (b) Each article page shows 1-3 related articles, none pointing to itself.
//   (c) Every data-track-event names only allowed GA4 events and carries
//       data-track-surface and data-track-cta-id (see src/scripts/click-tracking.ts).
//   (d) The 404 page does not load GA4 (bots probing nonexistent paths would
//       be counted as page views).
//   (e) Every sitemap URL under /articles/ and /tools/ has a lastmod, and each
//       entry in src/lib/page-lastmod.mjs is a sitemap URL with that date.
//   (f) A page with BreadcrumbList JSON-LD shows the same trail: the same
//       names, links to the same URLs, and the last item is the page itself.
//   (g) Each topic section on /articles/ lists at most 7 articles. Past that,
//       the agreed next step is topic pages (/articles/topic/<id>/): show the
//       newest 6 per topic on the index and link to the topic page.
//   (h) Microsoft Clarity records what a page shows. The contact page and the
//       404 page never load it, and on every other page each React island
//       (where visitors type) sits directly inside data-clarity-mask="True".
//   (i) Each scrolling table wrapper (.art-table-wrap) is a named, focusable
//       region so keyboard users can scroll it, and no <th> is empty
//       (axe: scrollable-region-focusable, empty-table-header).
//   (j) No element has the class "undefined", which is what a CSS module
//       reference without a matching rule renders inside a template string.
//       Islands are checked as server-rendered only.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { PAGE_LASTMOD } from '../src/lib/page-lastmod.mjs'

const DIST = 'dist'
const SITE_ORIGIN = 'https://mix-juice.io'

// Click events reported to GA4. Add new names here deliberately: GA4 accepts
// any name, so a typo would silently create a new, unmeasured event.
const ALLOWED_CLICK_EVENTS = new Set([
  'mix_cta_click',
  'mix_lp_cta_click',
  'mix_outbound_shopify_app',
])

const RELATED_MIN = 1
const RELATED_MAX = 3

function listHtml(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return listHtml(path)
    return name.endsWith('.html') ? [path] : []
  })
}

// Start tags with their attributes. Inline <script>/<style> bodies are dropped
// first so code inside them is not mistaken for markup.
function startTags(html) {
  const stripped = html.replace(
    /(<(script|style)\b[^>]*>)[\s\S]*?(<\/\2>)/gi,
    '$1$3',
  )
  const tagRe =
    /<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g
  const attrRe = /([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
  const tags = []
  for (const [, name, rawAttrs] of stripped.matchAll(tagRe)) {
    const attrs = {}
    for (const m of (rawAttrs ?? '').matchAll(attrRe)) {
      attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? ''
    }
    tags.push({ name: name.toLowerCase(), attrs })
  }
  return tags
}

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

// Returns the dist-relative URL path for internal references, or null for
// external, protocol, and fragment-only references.
function internalPath(raw, pageUrlPath) {
  const value = decodeEntities(raw.trim())
  if (!value || value.startsWith('#') || value.startsWith('//')) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith(SITE_ORIGIN)) {
    return null
  }
  const url = new URL(value, SITE_ORIGIN + pageUrlPath)
  if (url.origin !== SITE_ORIGIN) return null
  return decodeURIComponent(url.pathname)
}

function resolvesInDist(urlPath) {
  if (urlPath.endsWith('/')) {
    return existsSync(join(DIST, urlPath, 'index.html'))
  }
  return existsSync(join(DIST, urlPath)) && extname(urlPath) !== ''
}

function pageUrlPath(file) {
  const rel = relative(DIST, file).split(sep).join('/')
  return '/' + rel.replace(/(^|\/)index\.html$/, '$1')
}

const problems = []
const report = (file, message) =>
  problems.push(`${relative(DIST, file).split(sep).join('/')}: ${message}`)

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run `npm run build` first.')
  process.exit(1)
}

const files = listHtml(DIST)
let linkCount = 0
let trackCount = 0
let articleCount = 0

for (const file of files) {
  const html = readFileSync(file, 'utf8')
  const tags = startTags(html)
  const urlPath = pageUrlPath(file)

  // (a) in-page anchors and unique ids
  const ids = tags.filter(({ attrs }) => attrs.id).map(({ attrs }) => attrs.id)
  const idSet = new Set(ids)
  for (const id of idSet) {
    if (ids.indexOf(id) !== ids.lastIndexOf(id))
      report(file, `duplicate id "${id}"`)
  }
  for (const { name, attrs } of tags) {
    if (name !== 'a' || !attrs.href?.startsWith('#') || attrs.href === '#')
      continue
    linkCount++
    const id = decodeURIComponent(decodeEntities(attrs.href.slice(1)))
    if (!idSet.has(id)) report(file, `<a> ${attrs.href} has no matching id`)
  }

  // (a) internal links and assets
  for (const { name, attrs } of tags) {
    const refs = []
    if (attrs.href !== undefined && (name === 'a' || name === 'link')) {
      refs.push(attrs.href)
    }
    if (attrs.src !== undefined) refs.push(attrs.src)
    if (attrs.srcset !== undefined) {
      refs.push(...attrs.srcset.split(',').map((s) => s.trim().split(/\s+/)[0]))
    }
    for (const ref of refs) {
      const target = internalPath(ref, urlPath)
      if (target === null) continue
      linkCount++
      if (!resolvesInDist(target)) {
        const hint =
          !target.endsWith('/') && extname(target) === ''
            ? ' (page links need a trailing slash)'
            : ''
        report(file, `<${name}> ${ref} does not resolve${hint}`)
      }
    }
  }

  // (b) related articles on article pages
  const articleMatch = urlPath.match(/^\/articles\/([^/]+)\/$/)
  if (articleMatch) {
    articleCount++
    const related = tags.filter(
      ({ name, attrs }) =>
        name === 'a' &&
        (attrs.class ?? '').split(/\s+/).includes('art-related-card'),
    )
    if (related.length < RELATED_MIN || related.length > RELATED_MAX) {
      report(
        file,
        `expected ${RELATED_MIN}-${RELATED_MAX} related articles, found ${related.length}`,
      )
    }
    for (const { attrs } of related) {
      if (internalPath(attrs.href ?? '', urlPath) === urlPath) {
        report(file, 'related articles include the article itself')
      }
    }
  }

  // (c) click tracking attributes
  for (const { name, attrs } of tags) {
    if (attrs['data-track-event'] === undefined) continue
    trackCount++
    const label = `<${name} data-track-event="${attrs['data-track-event']}">`
    const events = attrs['data-track-event']
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (events.length === 0) report(file, `${label} has no event name`)
    for (const event of events) {
      if (!ALLOWED_CLICK_EVENTS.has(event)) {
        report(file, `${label} uses unknown event "${event}"`)
      }
    }
    for (const required of ['data-track-surface', 'data-track-cta-id']) {
      if (!attrs[required]) report(file, `${label} is missing ${required}`)
    }
  }

  // (i) table wrappers can be scrolled by keyboard; header cells have text
  for (const { attrs } of tags) {
    if (!(attrs.class ?? '').split(/\s+/).includes('art-table-wrap')) continue
    if (
      attrs.role !== 'region' ||
      attrs.tabindex !== '0' ||
      !attrs['aria-label']?.trim()
    ) {
      report(
        file,
        '.art-table-wrap needs role="region", tabindex="0" and an aria-label',
      )
    }
  }
  if (/<th\b[^>]*>\s*<\/th>/.test(html)) {
    report(file, 'empty <th>; give it text or make it a <td>')
  }

  // (j) no class name "undefined" (a CSS module class with no rule)
  for (const { name, attrs } of tags) {
    if ((attrs.class ?? '').split(/\s+/).includes('undefined')) {
      report(file, `<${name}> has class "undefined"; the CSS rule is missing`)
    }
  }
}

// (f) visible breadcrumbs match BreadcrumbList JSON-LD
function breadcrumbProblems(html, urlPath) {
  const out = []
  const lists = [
    ...html.matchAll(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    ),
  ]
    .map((m) => JSON.parse(m[1]))
    .filter((data) => data['@type'] === 'BreadcrumbList')
  if (lists.length === 0) return out
  const nav = html.match(/<nav class="art-crumbs"[^>]*>([\s\S]*?)<\/nav>/)
  if (!nav) return ['has BreadcrumbList JSON-LD but no visible breadcrumbs']
  const shown = [...nav[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => {
    const href = m[1].match(/<a href="([^"]*)"/)?.[1]
    const text = decodeEntities(
      m[1]
        .replace(/<span class="art-crumbs-sep"[\s\S]*?<\/span>/, '')
        .replace(/<[^>]+>/g, ''),
    ).trim()
    return { text, path: href === undefined ? urlPath : href }
  })
  const listed = lists[0].itemListElement.map((item) => ({
    text: item.name,
    path: new URL(item.item).pathname,
  }))
  if (JSON.stringify(shown) !== JSON.stringify(listed)) {
    out.push(
      `breadcrumbs differ from BreadcrumbList: shown ${JSON.stringify(shown)}, JSON-LD ${JSON.stringify(listed)}`,
    )
  }
  return out
}
let breadcrumbCount = 0
for (const file of files) {
  const html = readFileSync(file, 'utf8')
  if (!html.includes('"BreadcrumbList"')) continue
  breadcrumbCount++
  for (const message of breadcrumbProblems(html, pageUrlPath(file))) {
    report(file, message)
  }
}
if (breadcrumbCount === 0) {
  problems.push('no pages with BreadcrumbList found')
}

// (g) topic sections on the article index stay short
const TOPIC_SECTION_MAX = 7
const articleIndex = join(DIST, 'articles', 'index.html')
if (existsSync(articleIndex)) {
  const html = readFileSync(articleIndex, 'utf8')
  let topicSections = 0
  for (const m of html.matchAll(
    /<section class="art-topic" id="topic-([a-z]+)"[\s\S]*?<\/section>/g,
  )) {
    topicSections++
    const count = (m[0].match(/class="art-item"/g) ?? []).length
    if (count > TOPIC_SECTION_MAX) {
      report(
        articleIndex,
        `topic "${m[1]}" lists ${count} articles (max ${TOPIC_SECTION_MAX}); time to add topic pages /articles/topic/<id>/ (see src/lib/article-topics.ts)`,
      )
    }
  }
  if (topicSections === 0) report(articleIndex, 'no topic sections found')
}

if (articleCount === 0) {
  problems.push('no article pages found under dist/articles/')
}

// (d) no GA4 on the 404 page
const notFound = join(DIST, '404.html')
if (!existsSync(notFound)) {
  problems.push('404.html not found in dist/')
} else if (
  readFileSync(notFound, 'utf8').includes('googletagmanager.com/gtag/js')
) {
  report(notFound, 'loads GA4; the 404 page must not be measured')
}

// (h) Clarity stays away from what visitors type
const CLARITY_TAG = 'clarity.ms/tag/'
const NO_CLARITY_PAGES = new Set([
  join(DIST, '404.html'),
  join(DIST, 'contact', 'index.html'),
])
for (const file of files) {
  const html = readFileSync(file, 'utf8')
  if (NO_CLARITY_PAGES.has(file)) {
    if (html.includes(CLARITY_TAG)) {
      report(file, 'loads Clarity; this page must not be recorded')
    }
    continue
  }
  // Astro puts its hydration <style>/<script> before the first island.
  const markup = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
  const islands = markup.match(/<astro-island\b/g)?.length ?? 0
  const masked =
    markup.match(
      /<[a-z][\w-]*\b[^>]*\sdata-clarity-mask="True"[^>]*>\s*<astro-island\b/g,
    )?.length ?? 0
  if (islands !== masked) {
    report(
      file,
      `${islands - masked} island(s) outside data-clarity-mask="True"; wrap each one so Clarity does not record what visitors type`,
    )
  }
}

// (e) sitemap lastmod
const sitemapLastmod = new Map() // URL path -> lastmod, or null when absent
for (const name of readdirSync(DIST)) {
  if (!/^sitemap-\d+\.xml$/.test(name)) continue
  const xml = readFileSync(join(DIST, name), 'utf8')
  for (const [, entry] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = entry.match(/<loc>([^<]+)<\/loc>/)?.[1]
    if (!loc) continue
    const lastmod = entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? null
    sitemapLastmod.set(decodeURIComponent(new URL(loc).pathname), lastmod)
  }
}
if (sitemapLastmod.size === 0) {
  problems.push('no URLs found in dist/sitemap-*.xml')
}
for (const [path, lastmod] of sitemapLastmod) {
  if (lastmod === null && /^\/(articles|tools)\//.test(path)) {
    problems.push(
      `sitemap: ${path} has no lastmod (add it to src/lib/page-lastmod.mjs)`,
    )
  }
}
for (const [path, date] of Object.entries(PAGE_LASTMOD)) {
  if (!sitemapLastmod.has(path)) {
    problems.push(`src/lib/page-lastmod.mjs: ${path} is not in the sitemap`)
  } else if (sitemapLastmod.get(path)?.slice(0, 10) !== date) {
    problems.push(
      `sitemap: ${path} lastmod is ${sitemapLastmod.get(path)}, expected ${date}`,
    )
  }
}

console.log(
  `verify-dist: ${files.length} pages, ${linkCount} internal references, ` +
    `${articleCount} articles, ${trackCount} tracked elements, ` +
    `${sitemapLastmod.size} sitemap URLs`,
)
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):`)
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
console.log('verify-dist: OK')
