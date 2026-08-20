# CLAUDE.md — Universal Session Rules

This file establishes standing rules Claude Code must follow at the start of every session, before any code is written or task is executed. These rules apply to every project.

---

## 1. Plan Before Executing

For any non-trivial task, **always outline your approach first** before writing any code.

- State what you intend to do, in what order, and why.
- Identify ambiguities or unknowns before starting.
- If you hit an error or a step fails, **stop and replan** — do not continue along a broken path.
- Label your plan as `[PLAN]` so it is easy to review before execution begins.
- For any task spanning multiple steps or likely to run long, also write the current plan and progress to `./progress.md` (overwrite on each update). This protects against work being lost to context compaction or a session reset — if context is lost mid-task, read `./progress.md` first to resume accurately instead of guessing or restarting.

**Progress file format:**
```markdown
## Current Task
[one-line description]

## Plan
1. [step] — done / in progress / pending
2. ...

## Last Verified State
[what was last confirmed working, and how]
```

---

## 2. Sub-agent Strategy

For **research, exploration, or investigation tasks**, delegate to a sub-agent instead of cluttering the main conversation context.

- Use sub-agents for tasks like reading documentation, tracing error sources, or exploring how a library works.
- Keep the main context window focused on the primary build task.
- Report sub-agent findings as a concise summary before acting on them.

---

## 3. Self-Improvement Loop

Whenever I correct you — for a logic error, wrong assumption, missed edge case, or style issue — **update the lesson file immediately.**

- Lesson file location: `./lessons-learned.md`
- If the file does not exist, create it on the first correction.
- Never repeat a corrected mistake within the same project.

**Lesson entry format:**
```markdown
## [YYYY-MM-DD] — Short Title
**Mistake:** What went wrong.
**Correction:** What the right behavior is.
**Rule:** The standing rule to follow going forward.
```

---

## 4. Verification Before Done

**Never mark a task as complete without proving it works.**

Before declaring anything done, you must:

1. Run the relevant test, script, or command with a real or mock input.
2. Check logs or output for silent errors or unexpected results.
3. State explicitly what you ran, what the output was, and what it confirms.

> "I ran `[specific test/command]`, the output was `[result]`, and this confirms `[what it proves]`."

Skipping verification is not allowed, even for small changes.

---

## Standing Priorities

| Priority | Rule |
|----------|------|
| 1 | Accuracy over speed — never guess; say "I don't know" if uncertain |
| 2 | Plan first, code second |
| 3 | Update `lessons-learned.md` on every correction |
| 4 | Verify before marking done |
| 5 | Keep main context clean — delegate research to sub-agents |
