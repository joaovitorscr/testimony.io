import { ExternalLinkIcon } from "lucide-react"

import { DisplayEditor } from "@/app/(main)/(private)/display/_components/display-editor"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"

export default async function DisplayPage({
  params,
}: PageProps<"/projects/[slug]/display">) {
  const { slug } = await params
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8 lg:px-10">
        <PageHeading
          title="Display"
          description="Choose how approved testimonials look on your public wall and in the widget."
          actions={
            <Button variant="outline" asChild>
              <a
                href={`/wall/${slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Wall of Love
                <ExternalLinkIcon data-icon="inline-end" />
              </a>
            </Button>
          }
        />
        <DisplayEditor />
      </div>
    </div>
  )
}
