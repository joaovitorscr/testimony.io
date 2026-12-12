import { ConvexError, v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import {
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server"
import { findProject, requireMember } from "./lib/access"
import { coveredDays, incrementViews } from "./lib/analytics"
import { viewDays, widgetSettingsFields } from "./schema"
import { listPublic, normalizeTag } from "./testimonials"

export const experimental_reuseContext = true

const vSettings = v.object(widgetSettingsFields)

export const DEFAULT_WIDGET_SETTINGS: typeof vSettings.type = {
  layout: "grid",
  order: "newest",
  theme: "light",
  accentColor: "#F5A524",
  showRating: true,
  showAvatar: true,
}

/** The project index orders by creation time, so the original widget stays first. */
function projectWidgets(ctx: QueryCtx, projectId: Id<"projects">) {
  return ctx.db
    .query("widgets")
    .withIndex("by_project", (q) => q.eq("projectId", projectId))
}

export const get = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, { projectId }) => {
    await requireMember(ctx, projectId)
    return projectWidgets(ctx, projectId).first()
  },
})

function widgetName(widget: Doc<"widgets">) {
  return widget.name ?? "Main widget"
}

export const list = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, { projectId }) => {
    await requireMember(ctx, projectId)
    const widgets = await projectWidgets(ctx, projectId).collect()
    return widgets.map((widget) => ({ ...widget, name: widgetName(widget) }))
  },
})

async function validateName(
  ctx: QueryCtx,
  projectId: Id<"projects">,
  name: string,
  except?: Id<"widgets">
) {
  const trimmed = name.trim().replace(/\s+/gu, " ")
  if (!trimmed || trimmed.length > 50) {
    throw new ConvexError("Widget name must be between 1 and 50 characters")
  }
  for await (const widget of projectWidgets(ctx, projectId)) {
    if (
      widget._id !== except &&
      widgetName(widget).toLowerCase() === trimmed.toLowerCase()
    ) {
      throw new ConvexError("That widget name is already in use")
    }
  }
  return trimmed
}

export const create = mutation({
  args: { projectId: v.id("projects"), name: v.string() },
  returns: v.id("widgets"),
  handler: async (ctx, { projectId, name }) => {
    await requireMember(ctx, projectId)
    return ctx.db.insert("widgets", {
      projectId,
      name: await validateName(ctx, projectId, name),
      ...DEFAULT_WIDGET_SETTINGS,
    })
  },
})

async function requireWidgetMember(ctx: MutationCtx, widgetId: Id<"widgets">) {
  const widget = await ctx.db.get("widgets", widgetId)
  if (widget === null) {
    throw new ConvexError("Widget not found")
  }
  await requireMember(ctx, widget.projectId)
  return widget
}

export const rename = mutation({
  args: { widgetId: v.id("widgets"), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { widgetId, name }) => {
    const widget = await requireWidgetMember(ctx, widgetId)
    await ctx.db.patch("widgets", widgetId, {
      name: await validateName(ctx, widget.projectId, name, widgetId),
    })
    return null
  },
})

export const remove = mutation({
  args: { widgetId: v.id("widgets") },
  returns: v.null(),
  handler: async (ctx, { widgetId }) => {
    const widget = await requireWidgetMember(ctx, widgetId)
    const original = await projectWidgets(ctx, widget.projectId).first()
    if (original?._id === widgetId) {
      throw new ConvexError(
        "The widget used by the wall and dashboard can't be deleted"
      )
    }
    const views = await widgetViews(ctx, widgetId)
    if (views) {
      await ctx.db.delete("widgetViews", views._id)
    }
    await ctx.db.delete("widgets", widgetId)
    return null
  },
})

export const setTagFilter = mutation({
  args: { widgetId: v.id("widgets"), tagFilter: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { widgetId, tagFilter }) => {
    await requireWidgetMember(ctx, widgetId)
    await ctx.db.patch("widgets", widgetId, {
      tagFilter: tagFilter === null ? undefined : normalizeTag(tagFilter),
    })
    return null
  },
})

export const updateSettings = mutation({
  args: { widgetId: v.id("widgets"), settings: vSettings },
  returns: v.null(),
  handler: async (ctx, { widgetId, settings }) => {
    await requireWidgetMember(ctx, widgetId)
    if (!/^#[\da-f]{6}$/iu.test(settings.accentColor)) {
      throw new ConvexError(`Invalid color: ${settings.accentColor}`)
    }
    await ctx.db.patch("widgets", widgetId, settings)
    return null
  },
})

async function publicWidget(ctx: QueryCtx, widget: Doc<"widgets">) {
  const { layout, order, theme, accentColor, showRating, showAvatar } = widget
  return {
    status: "ok",
    settings: { layout, order, theme, accentColor, showRating, showAvatar },
    testimonials: await listPublic(ctx, widget.projectId, order, {
      tagFilter: widget.tagFilter,
    }),
  } as const
}

/**
 * Public: what the embed at `/embed/<widgetId>` renders. Approved testimonials
 * are public by design, so any site may embed the widget.
 */
export const getPublic = query({
  args: { widgetId: v.string() },
  handler: async (ctx, { widgetId }) => {
    const id = ctx.db.normalizeId("widgets", widgetId)
    const widget = id === null ? null : await ctx.db.get("widgets", id)
    if (widget === null) {
      return { status: "not-found" } as const
    }
    return publicWidget(ctx, widget)
  },
})

/** The public wall adds only the project's display name to the widget. */
export const getWall = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const project = await findProject(ctx, slug)
    if (project === null) {
      return { status: "not-found" } as const
    }
    const widget = await projectWidgets(ctx, project._id).first()
    if (widget === null) {
      return { status: "not-found" } as const
    }
    return { projectName: project.name, ...(await publicWidget(ctx, widget)) }
  },
})

function widgetViews(ctx: QueryCtx, widgetId: Id<"widgets">) {
  return ctx.db
    .query("widgetViews")
    .withIndex("by_widget", (q) => q.eq("widgetId", widgetId))
    .unique()
}

/** A public iframe can add one view, with a shared write cap per widget. */
export const recordView = mutation({
  args: { widgetId: v.string() },
  returns: v.null(),
  handler: async (ctx, { widgetId }) => {
    const id = ctx.db.normalizeId("widgets", widgetId)
    if (!id || !(await ctx.db.get("widgets", id))) {
      return null
    }
    const views = await widgetViews(ctx, id)
    const now = Date.now()
    const minute = Math.floor(now / 60_000)
    const minuteCount = views?.minute === minute ? views.minuteCount + 1 : 1
    if (minuteCount > 300) {
      return null
    }

    const days = incrementViews(now, views?.days ?? [])
    const counts = { total: (views?.total ?? 0) + 1, days, minute, minuteCount }
    if (views) {
      await ctx.db.patch("widgetViews", views._id, counts)
    } else {
      await ctx.db.insert("widgetViews", { widgetId: id, ...counts })
    }
    return null
  },
})

export const getViews = query({
  args: { widgetId: v.id("widgets") },
  returns: v.union(v.null(), v.object({ total: v.number(), days: viewDays })),
  handler: async (ctx, { widgetId }) => {
    const widget = await ctx.db.get("widgets", widgetId)
    if (!widget) {
      return null
    }
    await requireMember(ctx, widget.projectId)
    const views = await widgetViews(ctx, widgetId)
    return views
      ? { total: views.total, days: coveredDays(views) }
      : { total: 0, days: [] }
  },
})
