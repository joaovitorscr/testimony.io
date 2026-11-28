import { definePlugin, defineRule } from "@oxlint/plugins"

const DIRECTIVE =
  /^(eslint-disable|eslint-enable|oxlint-disable|oxlint-enable|prettier-ignore|oxfmt-ignore|@ts-expect-error|@ts-nocheck|@vite-ignore|[#@]__PURE__|webpack\w+:|<reference )/
const SUPPRESSION = /^(eslint|oxlint)-disable/
const LINK = /https?:\/\//
const LICENSE = /license|copyright/i

/**
 * Bans comments that narrate code. Code that needs prose should be renamed,
 * extracted, or typed until it reads plainly.
 *
 * Survivors: JSDoc (`/** … *\/`) for a function or exported contract, tool
 * directives, links to the issue or spec that forces the behavior, and
 * license headers. Lint suppressions must say why (`-- reason`), and
 * `@ts-ignore` is replaced by `@ts-expect-error <reason>`.
 */
const noComments = defineRule({
  meta: {
    messages: {
      comment:
        "Delete this comment. Make the code say it with a name, a type, or an extracted function. Keep prose only in a JSDoc or behind an issue link.",
      suppression: "Say why this rule is wrong here: `-- <reason>`.",
      tsIgnore: "Use `@ts-expect-error <reason>` instead of `@ts-ignore`.",
      tsExpectError: "Say why: `@ts-expect-error <reason>`.",
    },
  },
  create(context) {
    return {
      Program() {
        const comments = context.sourceCode.getAllComments()
        comments.forEach((comment, index) => {
          const text = comment.value.replace(/^[*/]?\s*/, "").trim()
          const report = (messageId: string) =>
            context.report({ loc: comment.loc, messageId })

          if (text.startsWith("@ts-ignore")) return report("tsIgnore")
          if (text === "@ts-expect-error") return report("tsExpectError")
          if (SUPPRESSION.test(text) && !text.includes(" -- "))
            return report("suppression")
          if (DIRECTIVE.test(text)) return
          if (comment.type === "Block" && comment.value.startsWith("*")) return
          if (LINK.test(text)) return
          if (index === 0 && LICENSE.test(text)) return
          report("comment")
        })
      },
    }
  },
})

export default definePlugin({
  meta: { name: "testimony" },
  rules: {
    "no-comments": noComments,
  },
})
