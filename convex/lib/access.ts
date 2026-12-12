import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type Ctx = QueryCtx | MutationCtx;

/** Look up a public project by its exact, stable slug. */
export async function findProject(ctx: Ctx, slug: string) {
  if (slug.length === 0 || slug.length > 50) {
    return null;
  }
  return ctx.db
    .query("projects")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

export async function requireUserId(ctx: Ctx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) {
    throw new ConvexError("Not signed in");
  }
  return userId;
}

/** The caller's membership in `projectId`, or throws if they have none. */
export async function requireMember(ctx: Ctx, projectId: Id<"projects">) {
  const userId = await requireUserId(ctx);
  const member = await ctx.db
    .query("members")
    .withIndex("by_project_and_user", (q) => q.eq("projectId", projectId).eq("userId", userId))
    .unique();
  if (member === null) {
    throw new ConvexError("Project not found");
  }
  return { userId, member };
}

/** Trimmed `value` cut to `max` characters, or undefined when it is blank. */
export function trimToOptional(value: string | undefined, max: number) {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed.slice(0, max);
}
