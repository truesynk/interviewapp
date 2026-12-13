import { PageHeader } from '@/components/ui-kit/PageHeader'
import { RoundCard } from '@/components/ui-kit/RoundCard'
import { COMING_SOON_ROUNDS } from '@/config/brand'

export function RoundsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Expansion"
        title="Rounds"
        description="Aptitude rounds launch first. Additional interview rounds are locked until demand voting opens in a later milestone."
      />

      <section aria-labelledby="locked-rounds-heading">
        <h2 id="locked-rounds-heading" className="sr-only">
          Upcoming interview rounds
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {COMING_SOON_ROUNDS.map((round) => (
            <RoundCard
              key={round.slug}
              title={round.title}
              description={round.description}
              stageLabel={round.stageLabel}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
