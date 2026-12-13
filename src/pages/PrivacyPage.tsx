import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui-kit/PageHeader'
import { BRAND } from '@/config/brand'
import { cn } from '@/lib/utils'

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHeader
        eyebrow="Privacy"
        title="Privacy notice"
        description="A plain summary of what data this practice application reads and why."
      />

      <div className="space-y-4">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="font-heading text-xl font-medium">
              Google sign-in data
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>{BRAND.privacySummary}</p>
            <p>
              Your profile record stores only your display name, graduation
              year, target role, and server-managed role and plan.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="font-heading text-xl font-medium">
              No third-party trackers
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-muted-foreground">
            <p>
              No third-party advertising scripts, tracking pixels, or external
              font CDNs are loaded in this application. Fonts and UI assets are
              self-hosted.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/login"
          className={cn(buttonVariants({ variant: 'default' }), 'min-h-11')}
        >
          Back to sign in
        </Link>
        <Link
          to="/"
          className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
        >
          Home
        </Link>
      </div>
    </div>
  )
}
