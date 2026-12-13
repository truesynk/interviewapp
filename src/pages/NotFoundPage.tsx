import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-12">
      <Card className="bg-card">
        <CardHeader className="space-y-2">
          <p className="eyebrow-label">404</p>
          <CardTitle className="font-heading text-2xl font-medium">
            Page not found
          </CardTitle>
          <CardDescription>
            That address does not match any screen in this application.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Link
            to="/"
            className={cn(buttonVariants({ size: 'sm' }), 'min-h-11 px-4')}
          >
            Return home
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}
