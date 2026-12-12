"use client"

import { useAuthActions } from "@convex-dev/auth/react"
import { api } from "@convex/_generated/api"
import { useConvexAuth, useQuery } from "convex/react"
import { ArrowRightIcon, LogOutIcon } from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { ProjectNameFields } from "@/components/project-name-fields"
import { RatingStars } from "@/components/rating-stars"
import { ThemeMenu } from "@/components/theme"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { useCreateProjectForm } from "@/hooks/use-create-project-form"

const STEPS = [
  {
    number: "01",
    title: "Share one link",
    detail: "Drop it in emails, docs, or your app.",
  },
  {
    number: "02",
    title: "Review quotes",
    detail: "Nothing goes live until you approve it.",
  },
  {
    number: "03",
    title: "Embed anywhere",
    detail: "Paste the widget or fetch via JSON.",
  },
]

function OnboardingHeader() {
  const router = useRouter()
  const { signOut } = useAuthActions()
  const user = useQuery(api.users.me)
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
      router.replace("/sign-in")
    } catch {
      setSigningOut(false)
    }
  }

  return (
    <header className="mx-auto flex w-full max-w-[1300px] items-center justify-between gap-4 px-4 py-5 sm:px-8">
      <Image
        src="/branding_black.svg"
        alt="Testimony.io"
        width={921}
        height={157}
        priority
        className="h-5 w-auto dark:hidden"
      />
      <Image
        src="/branding_white.svg"
        alt="Testimony.io"
        width={921}
        height={157}
        priority
        className="hidden h-5 w-auto dark:block"
      />
      <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-3">
        {user?.email !== undefined && user.email !== null && (
          <span className="hidden truncate font-mono text-label text-muted-foreground sm:inline">
            {user.email}
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={signingOut}
          onClick={() => {
            void handleSignOut()
          }}
        >
          {signingOut ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <LogOutIcon data-icon="inline-start" aria-hidden="true" />
          )}
          Sign out
        </Button>
        <ThemeMenu />
      </div>
    </header>
  )
}

function OnboardingPreview({
  projectName,
  slug,
}: {
  projectName: string
  slug: string
}) {
  const trimmedName = projectName.trim()
  const displayName = trimmedName.length > 0 ? trimmedName : "your product"
  const displaySlug = slug.length > 0 ? slug : "your-project"

  return (
    <section
      aria-label="Collection link preview"
      className="flex min-w-0 items-center justify-center rounded-md cursory-wash p-4 [overflow-wrap:anywhere] sm:p-12"
    >
      <div className="w-full max-w-[640px] overflow-hidden rounded-window bg-chrome shadow-window">
        <div className="flex h-[34px] items-center gap-3 border-b border-border px-3">
          <span aria-hidden="true" className="flex items-center gap-1.5">
            <span className="size-[9px] rounded-full bg-foreground/20" />
            <span className="size-[9px] rounded-full bg-foreground/20" />
            <span className="size-[9px] rounded-full bg-foreground/20" />
          </span>
          <span className="truncate font-mono text-label text-muted-foreground">
            testimony.io/c/{displaySlug}
          </span>
        </div>

        <div className="flex flex-col gap-6 bg-panel p-5 sm:p-8">
          <div className="flex flex-col gap-1.5">
            <p className="font-mono text-label font-medium tracking-label text-muted-foreground uppercase">
              Collection page
            </p>
            <p className="font-display text-headline-md leading-quote font-normal tracking-snug text-balance text-foreground">
              Share your experience with{" "}
              <span className="block" dir="auto">
                {displayName}
              </span>
            </p>
          </div>

          <figure className="flex flex-col gap-3 rounded-md border border-border bg-card p-5">
            <RatingStars value={5} />
            <blockquote className="font-serif text-quote leading-quote tracking-snug text-balance text-foreground">
              &ldquo;We replaced a spreadsheet and three reminder emails with
              one link.&rdquo;
            </blockquote>
            <figcaption className="font-mono text-label tracking-label text-muted-foreground uppercase">
              Sarah Chen — Product Manager
            </figcaption>
          </figure>

          <ol className="grid gap-4 border-t border-border pt-5 sm:grid-cols-3">
            {STEPS.map(({ number, title, detail }) => (
              <li key={number} className="flex flex-col gap-1">
                <span className="font-mono text-label font-medium tracking-label text-primary">
                  {number}
                </span>
                <span className="text-compact font-medium text-foreground">
                  {title}
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground">
                  {detail}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

/** Dedicated onboarding screen shown to signed-in users before they have a project. */
export function OnboardingScreen() {
  const router = useRouter()
  const { isAuthenticated } = useConvexAuth()
  const project = useQuery(api.projects.current)
  const { form, name, slug, status, onSubmit, canSubmit } =
    useCreateProjectForm((createdSlug) => {
      router.replace(`/projects/${createdSlug}`)
    })

  useEffect(() => {
    if (isAuthenticated && project !== undefined && project !== null) {
      router.replace(`/projects/${project.slug}`)
    }
  }, [isAuthenticated, project, router])

  if (project === undefined || project !== null) {
    return (
      <main className="flex min-h-svh flex-1 items-center justify-center bg-background">
        <Spinner className="size-8" />
      </main>
    )
  }

  return (
    <main className="flex min-h-svh w-full flex-col bg-background">
      <OnboardingHeader />

      <div className="mx-auto grid w-full max-w-[1300px] flex-1 grid-cols-1 items-center gap-10 px-4 pb-10 sm:px-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-16">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <p className="font-mono text-label font-medium tracking-label text-muted-foreground uppercase">
              Get started
            </p>
            <h1 className="font-display text-headline-lg leading-headline font-normal tracking-headline text-balance text-foreground">
              Create your first project.
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              You get one shareable link to collect customer testimonials and a
              widget to publish the ones you approve.
            </p>
          </div>

          <form
            id="onboarding-project-form"
            className="flex flex-col gap-6"
            onSubmit={(event) => {
              void form.handleSubmit(onSubmit)(event)
            }}
          >
            <FieldGroup>
              <ProjectNameFields
                control={form.control}
                idPrefix="onboarding-project"
                slug={slug}
                status={status}
              />
            </FieldGroup>

            <Button
              type="submit"
              size="lg"
              disabled={!canSubmit}
              className="w-full sm:w-fit sm:min-w-46"
            >
              {form.formState.isSubmitting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Creating project...
                </>
              ) : (
                <>
                  Create project
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </>
              )}
            </Button>
          </form>

          <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            The project URL becomes your collection link. You can rename the
            project later; the link stays the same.
          </p>
        </div>

        <OnboardingPreview projectName={name} slug={slug} />
      </div>
    </main>
  )
}
