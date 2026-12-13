import { useState, type FormEvent } from 'react'
import { Lock, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ErrorState } from '@/components/ui-kit/ErrorState'
import { PageHeader } from '@/components/ui-kit/PageHeader'
import { ALLOWED_TARGET_ROLES } from '@/config/brand'
import { useAuth, type AuthActionResult } from '@/contexts/auth-context'
import {
  validateProfileForm,
  type ProfileFieldErrors,
  type ProfileFieldName,
} from '@/lib/profileSchema'
import type { Profile, ProfileUpdate } from '@/types/database'

interface ProfileEditorFormProps {
  profile: Profile
  onSave: (updates: ProfileUpdate) => Promise<AuthActionResult>
}

function ProfileEditorForm({ profile, onSave }: ProfileEditorFormProps) {
  const [name, setName] = useState(profile.name ?? '')
  const [gradYear, setGradYear] = useState(
    profile.grad_year ? String(profile.grad_year) : '',
  )
  const [targetRole, setTargetRole] = useState(profile.target_role ?? '')
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  function handleBlur(field: ProfileFieldName) {
    const result = validateProfileForm({
      name,
      grad_year: gradYear,
      target_role: targetRole,
    })

    setFieldErrors((prev) => ({
      ...prev,
      [field]: result.success ? undefined : result.errors[field],
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    const validation = validateProfileForm({
      name,
      grad_year: gradYear,
      target_role: targetRole,
    })

    if (!validation.success) {
      setFieldErrors(validation.errors)
      return
    }

    setFieldErrors({})
    setIsSaving(true)
    const { error } = await onSave({
      name: validation.data.name,
      grad_year: validation.data.grad_year,
      target_role: validation.data.target_role,
    })
    setIsSaving(false)

    if (error) {
      setServerError(error)
      return
    }

    toast.success('Profile saved.')
  }

  return (
    <Card className="bg-card">
      <CardHeader>
        <CardTitle className="font-heading text-xl font-medium">
          Personal details
        </CardTitle>
        <CardDescription>
          All three fields help tailor your readiness tracks.
        </CardDescription>
      </CardHeader>

      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="profile-name">Full name</Label>
              <Input
                id="profile-name"
                name="name"
                type="text"
                maxLength={80}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => handleBlur('name')}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={
                  fieldErrors.name ? 'profile-name-error' : undefined
                }
                placeholder="Your full name"
                className="min-h-11"
              />
              {fieldErrors.name && (
                <p
                  id="profile-name-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-grad-year">Graduation year</Label>
              <Input
                id="profile-grad-year"
                name="grad_year"
                type="number"
                inputMode="numeric"
                min={2000}
                max={2100}
                required
                value={gradYear}
                onChange={(e) => setGradYear(e.target.value)}
                onBlur={() => handleBlur('grad_year')}
                aria-invalid={Boolean(fieldErrors.grad_year)}
                aria-describedby={
                  fieldErrors.grad_year ? 'profile-grad-year-error' : undefined
                }
                placeholder="e.g. 2027"
                className="min-h-11 tabular-nums"
              />
              {fieldErrors.grad_year && (
                <p
                  id="profile-grad-year-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {fieldErrors.grad_year}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-target-role">Target role</Label>
              <select
                id="profile-target-role"
                name="target_role"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                onBlur={() => handleBlur('target_role')}
                aria-invalid={Boolean(fieldErrors.target_role)}
                aria-describedby={
                  fieldErrors.target_role
                    ? 'profile-target-role-error'
                    : undefined
                }
                className="h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 aria-invalid:border-destructive"
              >
                <option value="">Select a target role</option>
                {ALLOWED_TARGET_ROLES.map((roleOption) => (
                  <option key={roleOption} value={roleOption}>
                    {roleOption}
                  </option>
                ))}
              </select>
              {fieldErrors.target_role && (
                <p
                  id="profile-target-role-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {fieldErrors.target_role}
                </p>
              )}
            </div>
          </div>

          {serverError && (
            <ErrorState title="Could not save profile" message={serverError} />
          )}
        </CardContent>

        <CardFooter className="justify-between gap-3 border-t border-border bg-surface-2/40 py-4">
          <span className="text-xs text-muted-foreground">
            Changes sync directly to your student profile.
          </span>
          <Button
            type="submit"
            disabled={isSaving}
            className="min-h-11 px-5"
          >
            {isSaving ? 'Saving...' : 'Save profile'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

export function ProfilePage() {
  const {
    user,
    profile,
    isProfileLoading,
    profileError,
    isSigningOut,
    refreshProfile,
    updateProfile,
    signOut,
  } = useAuth()

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Manage your student details. Role and plan are read-only and enforced by the server."
      />

      {isProfileLoading && !profile && (
        <Card role="status" aria-live="polite" className="bg-card">
          <CardHeader className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Loading your profile...
            </p>
            <Skeleton className="h-5 w-44" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-11 w-full" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          </CardContent>
        </Card>
      )}

      {profileError && !profile && (
        <ErrorState
          title="Profile unavailable"
          message={profileError}
          onRetry={() => void refreshProfile()}
          retryLabel="Retry loading profile"
          isRetrying={isProfileLoading}
        />
      )}

      {profile && (
        <>
          <Card className="bg-card">
            <CardHeader>
              <CardTitle className="font-heading text-xl font-medium">
                Account permissions
              </CardTitle>
              <CardDescription>
                Signed in as {user?.email ?? 'Google user'}.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-2/60 px-3.5 py-2.5">
                <div>
                  <p className="text-xs text-muted-foreground">Role</p>
                  <p className="text-sm font-medium text-foreground capitalize">
                    {profile.role}
                  </p>
                </div>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-label="Role is managed by the server"
                        className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-card"
                      >
                        <Lock aria-hidden="true" className="size-4" strokeWidth={1.5} />
                      </button>
                    }
                  />
                  <TooltipContent>Managed by the server</TooltipContent>
                </Tooltip>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-2/60 px-3.5 py-2.5">
                <div>
                  <p className="text-xs text-muted-foreground">Plan</p>
                  <p className="text-sm font-medium text-foreground capitalize">
                    {profile.plan}
                  </p>
                </div>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-label="Plan is managed by the server"
                        className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-card"
                      >
                        <Lock aria-hidden="true" className="size-4" strokeWidth={1.5} />
                      </button>
                    }
                  />
                  <TooltipContent>Managed by the server</TooltipContent>
                </Tooltip>
              </div>
            </CardContent>
          </Card>

          <ProfileEditorForm
            key={`${profile.id}:${profile.updated_at}`}
            profile={profile}
            onSave={updateProfile}
          />
        </>
      )}

      <Card className="bg-surface-2/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">Session</p>
            <p className="text-xs text-muted-foreground">
              Sign out from this browser session.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={isSigningOut}
            onClick={() => void signOut()}
            className="min-h-11 gap-2 bg-card"
          >
            <LogOut aria-hidden="true" className="size-4" strokeWidth={1.5} />
            {isSigningOut ? 'Signing out...' : 'Sign out'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
