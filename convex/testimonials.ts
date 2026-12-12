import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { type MutationCtx, mutation, type QueryCtx, query } from "./_generated/server";
import { requireMember, trimToOptional } from "./lib/access";
import { COLLECT_LIMITS } from "./lib/collect";
import { submissionFields, vStatus } from "./schema";

export const experimental_reuseContext = true;

const PUBLIC_LIMIT = 100;
const submission = v.object(submissionFields);

export function pendingSubmission(args: typeof submission.type) {
  const customerName = args.customerName.trim();
  const text = args.text.trim();
  const { name, text: textLimits, detail } = COLLECT_LIMITS;
  if (customerName.length === 0 || customerName.length > name.max) {
    throw new ConvexError("Please enter a name");
  }
  if (text.length < textLimits.min || text.length > textLimits.max) {
    throw new ConvexError(
      `Testimonial must be between ${textLimits.min} and ${textLimits.max} characters`,
    );
  }
  if (
    args.rating !== undefined &&
    (!Number.isInteger(args.rating) || args.rating < 1 || args.rating > 5)
  ) {
    throw new ConvexError("Rating must be between 1 and 5");
  }
  return {
    customerName,
    customerCompany: trimToOptional(args.customerCompany, detail.max),
    customerTitle: trimToOptional(args.customerTitle, detail.max),
    rating: args.rating,
    text,
    status: "pending" as const,
  };
}

export const addManual = mutation({
  args: {
    projectId: v.id("projects"),
    ...submissionFields,
    source: v.optional(v.string()),
    permissionConfirmed: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireMember(ctx, args.projectId);
    if (!args.permissionConfirmed) {
      throw new ConvexError("Confirm you have permission to publish this testimonial");
    }
    const source = args.source?.trim() || undefined;
    if (source && source.length > COLLECT_LIMITS.source.max) {
      throw new ConvexError(`Source must be at most ${COLLECT_LIMITS.source.max} characters`);
    }
    await ctx.db.insert("testimonials", {
      projectId: args.projectId,
      ...pendingSubmission(args),
      manualEntry: { source, permissionConfirmedBy: userId },
    });
    return null;
  },
});

export async function withAvatarUrl(ctx: QueryCtx, testimonial: Doc<"testimonials">) {
  return {
    ...testimonial,
    avatarUrl: testimonial.avatarStorageId
      ? await ctx.storage.getUrl(testimonial.avatarStorageId)
      : null,
  };
}

/** Approved testimonials as the public widget shows them, at most 100. */
export async function listPublic(
  ctx: QueryCtx,
  projectId: Id<"projects">,
  order: "newest" | "oldest",
  { limit = PUBLIC_LIMIT }: { limit?: number } = {},
) {
  const group = (featured: true | undefined) =>
    ctx.db
      .query("testimonials")
      .withIndex("by_project_status_featured", (q) =>
        q.eq("projectId", projectId).eq("status", "approved").eq("featured", featured),
      )
      .order(order === "oldest" ? "asc" : "desc");
  const testimonials = await group(true).take(limit);
  if (testimonials.length < limit) {
    testimonials.push(...(await group(undefined).take(limit - testimonials.length)));
  }
  return Promise.all(
    testimonials.map(async (testimonial) => {
      const { avatarUrl } = await withAvatarUrl(ctx, testimonial);
      return {
        _id: testimonial._id,
        _creationTime: testimonial._creationTime,
        customerName: testimonial.customerName,
        customerCompany: testimonial.customerCompany,
        customerTitle: testimonial.customerTitle,
        rating: testimonial.rating,
        text: testimonial.text,
        avatarUrl,
      };
    }),
  );
}

/** One review tab of the project, newest first. */
export const list = query({
  args: {
    projectId: v.id("projects"),
    status: vStatus,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { projectId, status, paginationOpts }) => {
    await requireMember(ctx, projectId);
    const result = await ctx.db
      .query("testimonials")
      .withIndex("by_project_and_status", (q) => q.eq("projectId", projectId).eq("status", status))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (testimonial) => withAvatarUrl(ctx, testimonial)),
      ),
    };
  },
});

const COUNT_CAP = 100;

/** Testimonials per status, each capped at 100 so the query stays cheap. */
export const counts = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, { projectId }) => {
    await requireMember(ctx, projectId);
    const count = async (status: Doc<"testimonials">["status"]) => {
      const rows = await ctx.db
        .query("testimonials")
        .withIndex("by_project_and_status", (q) =>
          q.eq("projectId", projectId).eq("status", status),
        )
        .take(COUNT_CAP);
      return rows.length;
    };
    const [pending, approved, archived] = await Promise.all([
      count("pending"),
      count("approved"),
      count("archived"),
    ]);
    return { pending, approved, archived, cap: COUNT_CAP };
  },
});

/** Approved testimonials as the widget shows them. Used by the preview. */
export const listApproved = query({
  args: {
    projectId: v.id("projects"),
    order: v.union(v.literal("newest"), v.literal("oldest")),
    snapshot: v.optional(v.boolean()),
  },
  handler: async (ctx, { projectId, order, snapshot }) => {
    await requireMember(ctx, projectId);
    return listPublic(ctx, projectId, order, { limit: snapshot ? 2 : PUBLIC_LIMIT });
  },
});

async function getOwnedTestimonial(ctx: MutationCtx, id: Id<"testimonials">) {
  const testimonial = await ctx.db.get("testimonials", id);
  if (testimonial === null) {
    throw new ConvexError("Testimonial not found");
  }
  await requireMember(ctx, testimonial.projectId);
  return testimonial;
}

export const setFeatured = mutation({
  args: { id: v.id("testimonials"), featured: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, featured }) => {
    const testimonial = await getOwnedTestimonial(ctx, id);
    if (testimonial.status !== "approved") {
      throw new ConvexError("Only approved testimonials can be featured");
    }
    await ctx.db.patch("testimonials", id, { featured: featured ? true : undefined });
    return null;
  },
});

/** Moves a testimonial between pending, approved (public), and archived. */
export const setStatus = mutation({
  args: { id: v.id("testimonials"), status: vStatus },
  returns: v.null(),
  handler: async (ctx, { id, status }) => {
    const testimonial = await getOwnedTestimonial(ctx, id);
    await ctx.db.patch("testimonials", id, {
      status,
      featured: status === "approved" ? testimonial.featured : undefined,
    });
    return null;
  },
});

/** Deletes an archived testimonial and its photo for good. */
export const remove = mutation({
  args: { id: v.id("testimonials") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const testimonial = await getOwnedTestimonial(ctx, id);
    if (testimonial.status !== "archived") {
      throw new ConvexError("Archive the testimonial before deleting it");
    }
    if (testimonial.avatarStorageId) {
      await ctx.storage.delete(testimonial.avatarStorageId);
    }
    await ctx.db.delete("testimonials", id);
    return null;
  },
});
