import {
  AlertTriangle,
  Calculator,
  Compass,
  Eye,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { MISTAKE_TAG_META, type MistakeTag } from './types'

const TAG_ICONS: Record<MistakeTag, LucideIcon> = {
  wrong_formula: Compass,
  calculation_slip: Calculator,
  misread: Eye,
  trap: AlertTriangle,
}

interface MistakeTagChipProps {
  tag: MistakeTag
  count?: number
  className?: string
}

export function MistakeTagChip({ tag, count, className }: MistakeTagChipProps) {
  const meta = MISTAKE_TAG_META[tag]
  const Icon = TAG_ICONS[tag]

  return (
    <span
      data-mistake-tag={tag}
      style={{
        color: meta.color,
        backgroundColor: meta.background,
      }}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-border/70 px-2.5 py-1 text-xs font-medium',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
      <span>{meta.label}</span>
      {typeof count === 'number' && (
        <span className="ml-0.5 rounded bg-card/80 px-1.5 py-0.5 font-sans text-[11px] font-semibold tabular-nums">
          {count}
        </span>
      )}
    </span>
  )
}
