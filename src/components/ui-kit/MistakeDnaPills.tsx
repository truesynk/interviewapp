import {
  AlertTriangle,
  Calculator,
  Compass,
  Eye,
  type LucideIcon,
} from 'lucide-react'
import { MISTAKE_DNA_LENSES, type MistakeDnaKey } from '@/config/brand'

const DNA_ICONS: Record<MistakeDnaKey, LucideIcon> = {
  formula: Compass,
  slip: Calculator,
  misread: Eye,
  trap: AlertTriangle,
}

export function MistakeDnaPills() {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Mistake DNA categories">
      {MISTAKE_DNA_LENSES.map((lens) => {
        const Icon = DNA_ICONS[lens.key]
        return (
          <li
            key={lens.key}
            style={{
              color: lens.color,
              backgroundColor: lens.background,
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/70 px-2.5 py-1 text-xs font-medium"
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
            <span>{lens.label}</span>
          </li>
        )
      })}
    </ul>
  )
}
