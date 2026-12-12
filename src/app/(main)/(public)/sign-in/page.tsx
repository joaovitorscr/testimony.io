import { ArrowUpRightIcon } from "lucide-react"
import Image from "next/image"

import { ThemeMenu } from "@/components/theme"
import { env } from "@/env"

import { LoginForm } from "./_components/login-form"

/** The proxy redirects signed-in visitors before this public page renders. */
export const dynamic = "force-static"

const QUEUE = [
  {
    name: "Maya R.",
    role: "Founder, Tidepool",
    status: "Approved",
    live: true,
  },
  { name: "Daniel K.", role: "Staff engineer", status: "Pending", live: false },
  { name: "Priya S.", role: "Head of Support", status: "Approved", live: true },
]

export default function LoginPage() {
  return (
    <main className="flex min-h-svh w-full flex-col bg-background">
      <header className="mx-auto flex w-full max-w-[1300px] items-center justify-between px-4 py-5 sm:px-8">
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
        <div className="flex items-center gap-2 sm:gap-4">
          <a
            href="https://github.com/joaovitorscr/testimony.io"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Open source
            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
          </a>
          <ThemeMenu />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1300px] flex-1 grid-cols-1 items-center gap-10 px-4 pb-10 sm:px-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-16">
        <LoginForm devPassword={env.NODE_ENV === "development"} />

        <section
          aria-label="Product preview"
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
                testimony.io/testimonials
              </span>
            </div>

            <div className="flex flex-col gap-6 bg-panel p-5 sm:p-8">
              <figure className="flex flex-col gap-3">
                <blockquote className="font-serif text-quote leading-quote tracking-snug text-balance text-foreground">
                  “We pasted one link into our onboarding email. A week later
                  the landing page had twelve real quotes on it.”
                </blockquote>
                <figcaption className="font-mono text-label tracking-label text-muted-foreground uppercase">
                  Maya R. — Tidepool
                </figcaption>
              </figure>

              <div className="flex flex-col">
                <p className="border-b border-border pb-2 font-mono text-label font-medium tracking-label text-muted-foreground uppercase">
                  Review queue
                </p>
                <ul>
                  {QUEUE.map(({ name, role, status, live }) => (
                    <li
                      key={name}
                      className="flex items-center justify-between gap-4 border-b border-border py-3 last:border-b-0"
                    >
                      <span className="min-w-0 truncate text-sm text-foreground">
                        {name}{" "}
                        <span className="text-muted-foreground">· {role}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-sm bg-muted px-1.5 py-0.5 font-mono text-label text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className={
                            live
                              ? "size-1.5 rounded-full bg-success"
                              : "size-1.5 rounded-full bg-muted-foreground/40"
                          }
                        />
                        {status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
