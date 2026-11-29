import base from './Tool.module.css'

interface LinkedSource {
  title: string
  url: string
}

/**
 * Makes the "根拠：" line for a tool's own list of sources. Nothing is shown
 * for an empty list, so a finding without sources gets no bare label.
 */
export function createSourceLinks<Id extends string>(
  sources: Record<Id, LinkedSource>,
) {
  return function SourceLinks({ ids }: { ids: Id[] }) {
    if (ids.length === 0) return null
    return (
      <p className={base.sources}>
        根拠：
        {ids.map((id, i) => (
          <span key={id}>
            {i > 0 && '、'}
            <a
              href={sources[id].url}
              target="_blank"
              rel="noopener noreferrer"
              aria-describedby="new-tab-note"
            >
              {sources[id].title}
            </a>
          </span>
        ))}
      </p>
    )
  }
}
