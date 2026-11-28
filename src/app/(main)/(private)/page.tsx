import { PageHeading } from "@/components/page-heading"

import { DashboardOverview } from "./_components/dashboard-overview"

export default function DashboardPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8 lg:px-10">
        <PageHeading
          title="Dashboard"
          description="See what needs review, share your collection link, and check what's live on your site."
        />
        <DashboardOverview />
      </div>
    </div>
  )
}
