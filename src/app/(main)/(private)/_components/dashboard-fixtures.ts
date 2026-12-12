import type { api } from "@convex/_generated/api"
import type { Doc, Id } from "@convex/_generated/dataModel"
import type { FunctionReturnType } from "convex/server"

import type { Testimonial } from "@/app/(main)/(private)/testimonials/_components/testimonial-card"
import type { ProjectSummary } from "@/components/project-context"

export const DASHBOARD_DATA_MODES = [
  "live",
  "demo",
  "worst",
  "empty",
  "one",
  "caught-up",
] as const

export type DashboardDataMode = (typeof DASHBOARD_DATA_MODES)[number]
export type DashboardFixtureMode = Exclude<DashboardDataMode, "live">

type Counts = FunctionReturnType<typeof api.testimonials.counts>
type ApprovedTestimonial = FunctionReturnType<
  typeof api.testimonials.listApproved
>[number]

export interface DashboardFixture {
  project: ProjectSummary
  counts: Counts
  pending: Testimonial[]
  approved: ApprovedTestimonial[]
  widget: Doc<"widgets"> | null
}

const FIXTURE_PROJECT_ID = "break_ui_project" as Id<"projects">
const FIXTURE_WIDGET_ID = "break_ui_widget" as Id<"widgets">

const PANORAMA_AVATAR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200" viewBox="0 0 4000 200"><rect width="4000" height="200" fill="#c9cec8"/><circle cx="2000" cy="100" r="80" fill="#f54e00"/></svg>'
  )

const TALL_AVATAR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="4000" viewBox="0 0 200 4000"><rect width="200" height="4000" fill="#ded2be"/><circle cx="100" cy="2000" r="80" fill="#3f7d4e"/></svg>'
  )

const MISSING_AVATAR = "/__break-ui-missing-avatar.png"

function makePending(
  id: string,
  creationTime: number,
  data: {
    customerName: string
    customerTitle?: string
    customerCompany?: string
    rating?: number
    text: string
    avatarUrl: string | null
  }
): Testimonial {
  return {
    _id: id as Id<"testimonials">,
    _creationTime: creationTime,
    projectId: FIXTURE_PROJECT_ID,
    status: "pending",
    tags: [],
    ...data,
  }
}

function makeApproved(
  id: string,
  creationTime: number,
  data: {
    customerName: string
    customerTitle?: string
    customerCompany?: string
    rating?: number
    text: string
    avatarUrl: string | null
  }
): ApprovedTestimonial {
  return {
    _id: id as Id<"testimonials">,
    _creationTime: creationTime,
    customerName: data.customerName,
    customerCompany: data.customerCompany,
    customerTitle: data.customerTitle,
    rating: data.rating,
    text: data.text,
    avatarUrl: data.avatarUrl,
  }
}

function makeWidget(
  overrides: Partial<
    Pick<
      Doc<"widgets">,
      "layout" | "order" | "theme" | "accentColor" | "showRating" | "showAvatar"
    >
  > = {}
): Doc<"widgets"> {
  return {
    _id: FIXTURE_WIDGET_ID,
    _creationTime: Date.UTC(2026, 9, 1, 12, 0),
    projectId: FIXTURE_PROJECT_ID,
    layout: "grid",
    order: "newest",
    theme: "light",
    accentColor: "#F54E00",
    showRating: true,
    showAvatar: true,
    ...overrides,
  }
}

const WORST_APPROVED_FILLER: ApprovedTestimonial[] = Array.from(
  { length: 97 },
  (_, index) =>
    makeApproved(
      `worst_approved_filler_${index + 4}`,
      Date.UTC(2026, 8, 1) - index * 86_400_000,
      {
        customerName: `Member ${index + 4}`,
        customerCompany: "Northwind",
        rating: index % 5 === 0 ? 4 : 5,
        text: "Reliable testimonial collection with clean defaults across our customer teams.",
        avatarUrl: null,
      }
    )
)

const LONG_QUOTE = [
  "We rolled this out across twelve regional onboarding flows during our Q3 migration and replaced four disconnected forms, two spreadsheets, and a brittle Zapier webhook chain.",
  "Within the first month, response rates nearly tripled because customers could leave a quote from their phone without creating an account. Our engineering team embedded the snippet at https://example.com/workspaces/northwind/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved with zero layout shift.",
  "Even legal and brand review signed off quickly because every quote lands in Pending first, optional job titles stay optional, and nothing publishes until a maintainer explicitly approves it.",
  "The only surprise was how many customers pasted multi-paragraph stories with links, markdown like **bold**, and entities like &amp; that still need to stay readable everywhere the widget renders.",
].join("\n\n")

const DEMO_FIXTURE: DashboardFixture = {
  project: {
    _id: FIXTURE_PROJECT_ID,
    name: "Acme Cloud",
    slug: "acme-cloud",
    isCollecting: true,
    prompt: "How has Acme Cloud helped your team ship faster?",
    role: "owner",
  },
  counts: { pending: 6, approved: 14, archived: 2, cap: 100 },
  widget: makeWidget({ layout: "grid", theme: "light" }),
  pending: [
    makePending("demo_pending_1", Date.UTC(2026, 10, 28, 14, 20), {
      customerName: "Jane Doe",
      customerTitle: "Product Manager",
      customerCompany: "Acme",
      rating: 5,
      text: "We replaced a spreadsheet and three reminder emails with one link. Customers actually answer now.",
      avatarUrl: null,
    }),
    makePending("demo_pending_2", Date.UTC(2026, 10, 27, 11, 5), {
      customerName: "Marcus Johnson",
      customerTitle: "Founder",
      customerCompany: "Linearity",
      rating: 5,
      text: "Set up in five minutes and it looks like it was built into our marketing site.",
      avatarUrl: null,
    }),
    makePending("demo_pending_3", Date.UTC(2026, 10, 25, 16, 40), {
      customerName: "Sarah Chen",
      customerTitle: "Engineering Lead",
      customerCompany: "Verve",
      rating: 4,
      text: "Clean review queue and sensible defaults. Our team approves new quotes twice a week.",
      avatarUrl: null,
    }),
    makePending("demo_pending_4", Date.UTC(2026, 10, 22, 9, 15), {
      customerName: "Emily Rodriguez",
      rating: 5,
      text: "Simple and quiet. It does one thing well without getting in the way.",
      avatarUrl: null,
    }),
  ],
  approved: [
    makeApproved("demo_approved_1", Date.UTC(2026, 10, 26, 10, 0), {
      customerName: "David Kim",
      customerTitle: "CTO",
      customerCompany: "Harbor",
      rating: 5,
      text: "The embed dropped straight into our pricing page and matched our typography on the first try.",
      avatarUrl: null,
    }),
    makeApproved("demo_approved_2", Date.UTC(2026, 10, 21, 15, 30), {
      customerName: "Hannah Patel",
      customerTitle: "Head of Growth",
      customerCompany: "Kestrel",
      rating: 5,
      text: "Zero friction for customers leaving feedback, and we stay in full control of what goes live.",
      avatarUrl: null,
    }),
    makeApproved("demo_approved_3", Date.UTC(2026, 10, 18, 8, 45), {
      customerName: "Lucas Meyer",
      customerTitle: "Designer",
      customerCompany: "Studio Nord",
      rating: 4,
      text: "Finally a testimonial widget that respects restraint and doesn't look like a noisy SaaS popup.",
      avatarUrl: null,
    }),
  ],
}

const WORST_FIXTURE: DashboardFixture = {
  project: {
    _id: FIXTURE_PROJECT_ID,
    name: "Northwind Industries International Holdings Platform",
    slug: "northwind-enterprise-platform-customer-stories-v2",
    isCollecting: false,
    prompt:
      "Tell us how Northwind improved your workflow — include a showcase link like https://example.com/workspaces/northwind-enterprise-holdings/projects/q4-migration/notes?tab=outcomes&filter=all&v=12",
    role: "owner",
  },
  counts: { pending: 100, approved: 100, archived: 14, cap: 100 },
  widget: makeWidget({ layout: "grid", theme: "dark" }),
  pending: [
    makePending("worst_pending_1", Date.UTC(2023, 10, 14, 15, 30), {
      customerName: "Aleksandra Wiśniewska-Kowalczyk",
      customerTitle:
        "Senior Principal Product Design Engineer, Platform Infrastructure & Developer Experience",
      customerCompany: "Northwind Industries International Holdings GmbH",
      rating: 5,
      text: LONG_QUOTE,
      avatarUrl: PANORAMA_AVATAR,
    }),
    makePending("worst_pending_2", Date.UTC(2025, 11, 31, 23, 30), {
      customerName: "🦊 Fox",
      text: "Checking literal rendering of <script>alert(1)</script>, &amp;, and **bold** inside a short quote.",
      avatarUrl: MISSING_AVATAR,
    }),
    makePending("worst_pending_3", Date.UTC(2026, 10, 28, 12, 0), {
      customerName: "نور الهدى عبد الرحمن",
      customerTitle: "Leiterin Benachrichtigungseinstellungen",
      customerCompany: "شركة النجم الساطع للبرمجيات",
      rating: 4,
      text: "نستخدم هذه المنصة لجمع آراء عملائنا منذ ستة أشهر وكانت التجربة سلسة للغاية مع فريقنا الموزع.",
      avatarUrl: null,
    }),
    makePending("worst_pending_4", Date.UTC(2026, 10, 27, 9, 15), {
      customerName: "J",
      customerTitle: "Founder",
      rating: 1,
      text: "Line one\nLine two\nLine three\nLine four — checking multiline clamping, tall avatars, and one-letter names.",
      avatarUrl: TALL_AVATAR,
    }),
  ],
  approved: [
    makeApproved("worst_approved_1", Date.UTC(2024, 0, 5, 18, 0), {
      customerName: "👩🏽‍💻 Priya",
      customerTitle: "Staff Infrastructure Engineer",
      customerCompany:
        "bartholomew.fitzgerald@northwind-industries-holdings.example.com",
      rating: 5,
      text: LONG_QUOTE,
      avatarUrl: MISSING_AVATAR,
    }),
    makeApproved("worst_approved_2", Date.UTC(2025, 5, 19, 11, 20), {
      customerName: "Christopher Alexander Montgomery III",
      customerTitle: "VP of Developer Relations & Community Engineering",
      customerCompany: "Oberhauser-Wettstein Systems",
      rating: 5,
      text: "Đặng Thị Ngọc Hân recommended this after our Q3 rollout — zero layout shift, crisp defaults, and reliable embed caching.",
      avatarUrl: null,
    }),
    makeApproved("worst_approved_3", Date.UTC(2026, 10, 28, 8, 10), {
      customerName: "Đặng Thị Ngọc Hân",
      customerTitle: "Product Design Lead",
      customerCompany: "Paramètres de confidentialité et de sécurité",
      text: "First paragraph with stacked diacritics: Đặng Thị Ngọc Hân.\nSecond paragraph after a newline to verify line-break handling.",
      avatarUrl: null,
    }),
    ...WORST_APPROVED_FILLER,
  ],
}

const EMPTY_FIXTURE: DashboardFixture = {
  project: {
    _id: FIXTURE_PROJECT_ID,
    name: "New Workspace",
    slug: "northwind-enterprise-platform-customer-stories-v2",
    isCollecting: true,
    prompt:
      "What changed for your team after switching to Northwind, and what would you tell another engineering leader considering it for Q4?",
    role: "owner",
  },
  counts: { pending: 0, approved: 0, archived: 0, cap: 100 },
  widget: makeWidget({ layout: "grid", theme: "light" }),
  pending: [],
  approved: [],
}

const ONE_FIXTURE: DashboardFixture = {
  project: {
    _id: FIXTURE_PROJECT_ID,
    name: "Solo App",
    slug: "solo",
    isCollecting: true,
    prompt: "How is it going?",
    role: "owner",
  },
  counts: { pending: 1, approved: 1, archived: 0, cap: 100 },
  widget: makeWidget({ layout: "list", theme: "light" }),
  pending: [
    makePending("one_pending_1", Date.UTC(2026, 10, 28, 16, 0), {
      customerName: "Jo",
      rating: 5,
      text: "Fastest setup I have used this year.",
      avatarUrl: null,
    }),
  ],
  approved: [
    makeApproved("one_approved_1", Date.UTC(2026, 10, 27, 13, 0), {
      customerName: "王秀英",
      rating: 5,
      text: "简洁好用，五分钟就完成了配置并嵌入到我们的官网。",
      avatarUrl: null,
    }),
  ],
}

const CAUGHT_UP_FIXTURE: DashboardFixture = {
  project: {
    _id: FIXTURE_PROJECT_ID,
    name: "Dark Widget Test",
    slug: "dark-widget-empty",
    isCollecting: true,
    prompt: undefined,
    role: "owner",
  },
  counts: { pending: 0, approved: 0, archived: 3, cap: 100 },
  widget: makeWidget({ layout: "grid", theme: "dark" }),
  pending: [],
  approved: [],
}

/** Dev-only datasets for exercising the dashboard under demo, worst-case, and boundary states. */
export const DASHBOARD_FIXTURES: Record<
  DashboardFixtureMode,
  DashboardFixture
> = {
  demo: DEMO_FIXTURE,
  worst: WORST_FIXTURE,
  empty: EMPTY_FIXTURE,
  one: ONE_FIXTURE,
  "caught-up": CAUGHT_UP_FIXTURE,
}
