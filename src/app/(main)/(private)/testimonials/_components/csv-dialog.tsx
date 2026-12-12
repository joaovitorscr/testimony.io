import { api } from "@convex/_generated/api"
import { MAX_IMPORT_ROWS, type Submission } from "@convex/lib/collect"
import { useConvex, useMutation } from "convex/react"
import { ConvexError } from "convex/values"
import { DownloadIcon, FileSpreadsheetIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CSV_HEADER, downloadCsv, readCsv } from "@/lib/testimonial-csv"

import { SheetsImport } from "./sheets-import"

function ImportCsv({
  onImport,
  busy,
}: {
  onImport: (rows: Submission[], permissionConfirmed: boolean) => void
  busy: boolean
}) {
  const [rows, setRows] = useState<Submission[]>([])
  const [error, setError] = useState("")
  const [reading, setReading] = useState(false)
  const [permission, setPermission] = useState(false)

  async function selectFile(file?: File) {
    setPermission(false)
    setError("")
    setRows([])
    if (!file) return
    setReading(true)
    try {
      setRows(await readCsv(file))
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Choose a readable CSV file."
      )
    } finally {
      setReading(false)
    }
  }

  return (
    <>
      <div className="px-6 pb-5">
        <FieldGroup density="compact">
          <Field density="compact" data-invalid={!!error}>
            <FieldLabel htmlFor="testimonial-csv">CSV file</FieldLabel>
            <Input
              id="testimonial-csv"
              type="file"
              accept=".csv,text/csv"
              disabled={reading || busy}
              aria-invalid={!!error}
              aria-describedby="csv-format csv-result"

              onChange={(event) => void selectFile(event.target.files?.[0])}
            />
            <FieldDescription id="csv-format">
              Choose a UTF-8 file with up to {MAX_IMPORT_ROWS} testimonials (2
              MiB max). Quote and name are required. Leave rating blank or use
              1–5.{" "}
              <a
                download="testimonials-template.csv"
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(CSV_HEADER + "\r\n")}`}
              >
                Download template
              </a>
            </FieldDescription>
            <div id="csv-result">
              <FieldError>{error}</FieldError>
              <output className="block min-h-5 text-sm">
                {reading && "Checking file…"}
                {rows.length > 0 &&
                  `${rows.length} ${rows.length === 1 ? "testimonial" : "testimonials"} ready to add to Pending.`}
              </output>
            </div>
          </Field>
          <Field orientation="horizontal">
            <Checkbox
              id="csv-permission"
              checked={permission}
              disabled={!rows.length || busy}
              onCheckedChange={(value) => setPermission(value === true)}
            />
            <FieldLabel
              htmlFor="csv-permission"
              className="pointer-coarse:min-h-11"
            >
              I have permission to publish every testimonial and the customer
              details in this file.
            </FieldLabel>
          </Field>
        </FieldGroup>
      </div>
      <DialogFooter variant="muted">
        <DialogClose asChild>
          <Button variant="ghost" disabled={busy}>
            Cancel
          </Button>
        </DialogClose>
        <Button
          disabled={!rows.length || !permission || busy}
          onClick={() => onImport(rows, permission)}
        >
          {busy ? "Importing…" : "Add to pending"}
        </Button>
      </DialogFooter>
    </>
  )
}

export function CsvDialog({ onAdded }: { onAdded: () => void }) {
  const { project } = useProject()
  const owner = project.role === "owner"
  const convex = useConvex()
  const importCsv = useMutation(api.testimonials.importCsv)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function add(rows: Submission[], permissionConfirmed: boolean) {
    setBusy(true)
    try {
      await importCsv({ projectId: project._id, rows, permissionConfirmed })
      setOpen(false)
      onAdded()
      toast.success(
        `Added ${rows.length} ${rows.length === 1 ? "testimonial" : "testimonials"} to Pending`
      )
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Couldn't import the file. Please try again."
      )
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    setBusy(true)
    try {
      await downloadCsv(project.slug, (cursor) =>
        convex.query(api.testimonials.exportPage, {
          projectId: project._id,
          cursor,
        })
      )
      setOpen(false)
    } catch {
      toast.error("Couldn't export testimonials. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          aria-label={
            owner
              ? "CSV & Sheets, import, export or sync Google Sheets"
              : "Import or export CSV"
          }
        >
          <FileSpreadsheetIcon data-icon="inline-start" />{" "}
          {owner ? "CSV & Sheets" : "CSV"}
        </Button>
      </DialogTrigger>
      <DialogContent
        flush
        showCloseButton={!busy}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <DialogHeader flush>
          <DialogTitle>
            {owner ? "Import or export testimonials" : "Import or export CSV"}
          </DialogTitle>
          <DialogDescription>
            Use these columns in order, one testimonial per row.
            <code className="mt-1 block font-mono text-xs break-all">
              {CSV_HEADER}
            </code>
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="import" className="min-w-0">
          <TabsList aria-label="CSV action" className="mx-6">
            <TabsTrigger value="import" disabled={busy}>
              Import
            </TabsTrigger>
            {owner && (
              <TabsTrigger value="sheets" disabled={busy}>
                Google Sheets
              </TabsTrigger>
            )}
            <TabsTrigger value="export" disabled={busy}>
              Export
            </TabsTrigger>
          </TabsList>
          <TabsContent value="import">
            <ImportCsv busy={busy} onImport={add} />
          </TabsContent>
          {owner && (
            <TabsContent value="sheets">
              <SheetsImport key={project._id} />
            </TabsContent>
          )}
          <TabsContent value="export">
            <p className="px-6 pb-5 text-sm leading-relaxed">
              Download all pending, approved and archived testimonials in this
              project. Private sources, tags and permission records stay out of
              the file.
            </p>
            <DialogFooter variant="muted">
              <DialogClose asChild>
                <Button variant="ghost" disabled={busy}>
                  Cancel
                </Button>
              </DialogClose>
              <Button disabled={busy} onClick={download}>
                <DownloadIcon data-icon="inline-start" />
                {busy ? "Exporting…" : "Download CSV"}
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
