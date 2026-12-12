import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { type MutationCtx, mutation, type QueryCtx, query } from "./_generated/server";
import { findProject, requireMember } from "./lib/access";
import { widgetSettingsFields } from "./schema";
import { listPublic, normalizeTag } from "./testimonials";

export const experimental_reuseContext = true;

const vSettings = v.object(widgetSettingsFields);

export const DEFAULT_WIDGET_SETTINGS: typeof vSettings.type = {
  layout: "grid",
  order: "newest",
  theme: "light",
  accentColor: "#F5A524",
  showRating: true,
  showAvatar: true,
};

function findWidget(ctx: QueryCtx, projectId: Id<"projects">) {
  return ctx.db
    .query("widgets")
    .withIndex("by_project", (q) => q.eq("projectId", projectId))
    .unique();
}

export const get = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, { projectId }) => {
    await requireMember(ctx, projectId);
    return findWidget(ctx, projectId);
  },
});

async function requireWidgetMember(ctx: MutationCtx, widgetId: Id<"widgets">) {
  const widget = await ctx.db.get("widgets", widgetId);
  if (widget === null) {
    throw new ConvexError("Widget not found");
  }
  await requireMember(ctx, widget.projectId);
}

export const setTagFilter = mutation({
  args: { widgetId: v.id("widgets"), tagFilter: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { widgetId, tagFilter }) => {
    await requireWidgetMember(ctx, widgetId);
    await ctx.db.patch("widgets", widgetId, {
      tagFilter: tagFilter === null ? undefined : normalizeTag(tagFilter),
    });
    return null;
  },
});

export const updateSettings = mutation({
  args: { widgetId: v.id("widgets"), settings: vSettings },
  returns: v.null(),
  handler: async (ctx, { widgetId, settings }) => {
    await requireWidgetMember(ctx, widgetId);
    if (!/^#[\da-f]{6}$/iu.test(settings.accentColor)) {
      throw new ConvexError(`Invalid color: ${settings.accentColor}`);
    }
    await ctx.db.patch("widgets", widgetId, settings);
    return null;
  },
});

async function publicWidget(ctx: QueryCtx, widget: Doc<"widgets">) {
  const { layout, order, theme, accentColor, showRating, showAvatar } = widget;
  return {
    status: "ok",
    settings: { layout, order, theme, accentColor, showRating, showAvatar },
    testimonials: await listPublic(ctx, widget.projectId, order, {
      tagFilter: widget.tagFilter,
    }),
  } as const;
}

/**
 * Public: what the embed at `/embed/<widgetId>` renders. Approved testimonials
 * are public by design, so any site may embed the widget.
 */
export const getPublic = query({
  args: { widgetId: v.string() },
  handler: async (ctx, { widgetId }) => {
    const id = ctx.db.normalizeId("widgets", widgetId);
    const widget = id === null ? null : await ctx.db.get("widgets", id);
    if (widget === null) {
      return { status: "not-found" } as const;
    }
    return publicWidget(ctx, widget);
  },
});

/** The public wall adds only the project's display name to the widget. */
export const getWall = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const project = await findProject(ctx, slug);
    if (project === null) {
      return { status: "not-found" } as const;
    }
    const widget = await findWidget(ctx, project._id);
    if (widget === null) {
      return { status: "not-found" } as const;
    }
    return { projectName: project.name, ...(await publicWidget(ctx, widget)) };
  },
});
