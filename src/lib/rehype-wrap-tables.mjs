// Wraps every Markdown table in <div class="art-table-wrap"> so wide tables
// scroll horizontally on narrow screens instead of overflowing the article.
// The table itself keeps display: table, preserving its semantics for
// screen readers.
//
// The wrapper is a named, focusable region so keyboard users can scroll it
// (axe: scrollable-region-focusable). It is named after the heading the table
// sits under. Empty header cells (the corner of a two-way table) become <td>:
// a <th> with no text names nothing (axe: empty-table-header).

const HEADINGS = new Set(['h2', 'h3', 'h4'])

/** @param {import('hast').Node} node */
function textOf(node) {
  if (node.type === 'text')
    return /** @type {import('hast').Text} */ (node).value
  if ('children' in node) {
    return /** @type {import('hast').Parent} */ (node).children
      .map(textOf)
      .join('')
  }
  return ''
}

/** @param {import('hast').Element} node */
function demoteEmptyHeaderCells(node) {
  for (const child of node.children) {
    if (child.type !== 'element') continue
    if (child.tagName === 'th' && textOf(child).trim() === '') {
      child.tagName = 'td'
    }
    demoteEmptyHeaderCells(child)
  }
}

export default function rehypeWrapTables() {
  /** @param {import('hast').Root} tree */
  return (tree) => {
    let heading = ''
    /** @type {Map<string, number>} */
    const seen = new Map()

    // A table before the first heading is the article's summary table.
    // Two tables under one heading: number the later ones.
    function regionLabel() {
      const base = heading ? `表：${heading}` : '表：この記事の要点'
      const count = (seen.get(base) ?? 0) + 1
      seen.set(base, count)
      return count === 1 ? base : `${base}（${count}）`
    }

    /** @param {import('hast').Parent} node */
    function walk(node) {
      node.children = node.children.map((child) => {
        if (child.type !== 'element') return child
        if (HEADINGS.has(child.tagName)) {
          heading = textOf(child).trim()
          return child
        }
        if (child.tagName === 'table') {
          demoteEmptyHeaderCells(child)
          return {
            type: 'element',
            tagName: 'div',
            properties: {
              className: ['art-table-wrap'],
              role: 'region',
              ariaLabel: regionLabel(),
              tabIndex: 0,
            },
            children: [child],
          }
        }
        walk(child)
        return child
      })
    }

    walk(tree)
  }
}
