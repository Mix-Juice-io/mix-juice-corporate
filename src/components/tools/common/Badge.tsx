import { CircleAlert, CircleCheck, CircleQuestionMark } from 'lucide-react'
import base from './Tool.module.css'

/** How a result reads: fine as it is, needs action, or depends. */
export type Tone = 'positive' | 'attention' | 'neutral'

const TONE_ICONS: Record<Tone, typeof CircleCheck> = {
  positive: CircleCheck,
  attention: CircleAlert,
  neutral: CircleQuestionMark,
}

/** A result label with an icon, so the tone is not told by color alone. */
export function Badge({ label, tone }: { label: string; tone: Tone }) {
  const Icon = TONE_ICONS[tone]
  return (
    <span className={base.badge} data-tone={tone}>
      <Icon size={16} aria-hidden="true" />
      {label}
    </span>
  )
}
