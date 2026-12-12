import { describe, expect, test } from "vitest"

import { api } from "./_generated/api"
import { COLLECT_LIMITS, DEFAULT_GUIDED_QUESTIONS } from "./lib/collect"
import { acmeProject, review, setupBackend, signInAs } from "./test.setup"

describe("guided questions", () => {
  test("only members can change the questions", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { projectId } = await acmeProject(backend)
    const { as, userId } = await signInAs(backend)
    const args = { projectId, questions: DEFAULT_GUIDED_QUESTIONS }
    await expect(
      backend.mutation(api.projects.setGuidedQuestions, args)
    ).rejects.toThrow("Not signed in")
    await expect(
      as.mutation(api.projects.setGuidedQuestions, args)
    ).rejects.toThrow("Project not found")

    await backend.run(async (ctx) =>
      ctx.db.insert("members", { projectId, userId, role: "member" })
    )
    await as.mutation(api.projects.setGuidedQuestions, args)
    await expect(as.query(api.projects.current, {})).resolves.toMatchObject({
      guidedQuestions: DEFAULT_GUIDED_QUESTIONS,
    })
  })

  test("off by default, private while paused, independent of the headline", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId, slug } = await acmeProject(backend)
    const form = async () => backend.query(api.collect.getForm, { slug })
    const prompt = "How did Acme help?"
    await owner.as.mutation(api.projects.updateCollection, {
      projectId,
      prompt,
    })
    const original = await form()
    expect(original.project).not.toHaveProperty("guidedQuestions")

    await owner.as.mutation(api.projects.updateCollection, {
      projectId,
      isCollecting: false,
    })
    const question = "x".repeat(COLLECT_LIMITS.guidedQuestions.max)
    await owner.as.mutation(api.projects.setGuidedQuestions, {
      projectId,
      questions: [`  ${question}  `],
    })
    expect(await form()).toStrictEqual({
      status: "paused",
      project: { name: "Acme" },
    })
    await owner.as.mutation(api.projects.updateCollection, {
      projectId,
      isCollecting: true,
    })
    expect(await form()).toStrictEqual({
      status: "ok",
      project: { name: "Acme", prompt, guidedQuestions: [question] },
    })
    await expect(
      backend.mutation(api.collect.submit, review)
    ).resolves.toBeNull()
    await owner.as.mutation(api.projects.setGuidedQuestions, {
      projectId,
      questions: null,
    })
    expect(await form()).toStrictEqual(original)
  })

  test.each([
    { questions: [], message: "1 to 3" },
    { questions: [...DEFAULT_GUIDED_QUESTIONS, "More?"], message: "1 to 3" },
    { questions: ["Before?", "   "], message: "line 2" },
    { questions: ["Before?", " Before? "], message: "repeats" },
    { questions: ["Before?\nAfter?"], message: "one line" },
    { questions: ["x".repeat(101)], message: "100 characters" },
  ])("rejects $questions", async ({ questions, message }) => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    await expect(
      owner.as.mutation(api.projects.setGuidedQuestions, {
        projectId,
        questions,
      })
    ).rejects.toThrow(message)
  })
})
