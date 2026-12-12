import { ConvexError, v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { requireMember } from "./lib/access"
import { HEX_COLOR, LOGO_SIZE } from "./lib/collect"

export const experimental_reuseContext = true

export async function publicBranding(ctx: QueryCtx, project: Doc<"projects">) {
  const { accentColor, logoStorageId } = project.branding ?? {}
  return {
    accentColor: accentColor ?? null,
    logoUrl: logoStorageId ? await ctx.storage.getUrl(logoStorageId) : null,
  }
}

async function memberProject(ctx: QueryCtx, projectId: Id<"projects">) {
  await requireMember(ctx, projectId)
  const project = await ctx.db.get("projects", projectId)
  if (!project) throw new ConvexError("Project not found")
  return project
}

export const settings = query({
  args: { projectId: v.id("projects") },
  returns: v.object({
    accentColor: v.union(v.string(), v.null()),
    logoUrl: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, { projectId }) =>
    publicBranding(ctx, await memberProject(ctx, projectId)),
})

function logoFile(bytes: ArrayBuffer) {
  const png = new DataView(bytes)
  if (
    bytes.byteLength < 45 ||
    bytes.byteLength > 512 * 1024 ||
    png.getUint32(0) !== 0x89504e47 ||
    png.getUint32(4) !== 0x0d0a1a0a ||
    png.getUint32(12) !== 0x49484452 ||
    png.getUint32(16) < 1 ||
    png.getUint32(16) > LOGO_SIZE ||
    png.getUint32(20) < 1 ||
    png.getUint32(20) > LOGO_SIZE ||
    png.getUint32(bytes.byteLength - 8) !== 0x49454e44
  ) {
    throw new ConvexError("Invalid logo. Choose another image.")
  }
  return new Blob([bytes], { type: "image/png" })
}

/** Accept fresh pixels, never a caller-supplied reference to an existing file. */
export const save = mutation({
  args: {
    projectId: v.id("projects"),
    accentColor: v.union(v.string(), v.null()),
    logo: v.optional(v.union(v.bytes(), v.null())),
  },
  returns: v.null(),
  handler: async (ctx, { projectId, accentColor, logo }) => {
    const project = await memberProject(ctx, projectId)
    if (accentColor !== null && !HEX_COLOR.test(accentColor)) {
      throw new ConvexError("Use a six-digit hex color like #2456a8")
    }
    let logoStorageId = project.branding?.logoStorageId
    if (logo !== undefined) {
      const previous = logoStorageId
      logoStorageId = logo ? await ctx.storage.store(logoFile(logo)) : undefined
      if (previous) await ctx.storage.delete(previous)
    }
    await ctx.db.patch("projects", projectId, {
      branding:
        logoStorageId || accentColor
          ? { logoStorageId, accentColor: accentColor ?? undefined }
          : undefined,
    })
    return null
  },
})
