# Buildstory repository instructions

Read PLAN.md and DESIGN.md before significant changes. Update PLAN.md after each milestone and check off only work you have verified. DESIGN.md governs visual decisions.

## Product scope

Buildstory turns a recorded Codex session into a roughly 30-second, shareable development story. Build three screens: homepage with JSONL import and an illustrative replay, editor with privacy review and preview, and a public replay player. Keep account setup invisible. Exclude analytics, dashboards, billing, collaboration, live monitoring, social features, and external AI summarization.

## Stack and code

- Use Next.js App Router, React, strict TypeScript, Tailwind CSS, and Geist Sans and Mono. Use Lucide for icons, Motion for interactions that need it, and shadcn/ui controls or Shiki only where justified.
- Use Supabase Database and anonymous auth, and deploy on the existing Vercel project. Keep the browser parser separate from persistence. Share a typed event model and replay component across the sample, preview, and public page. Validate content at the server boundary.
- Prefer existing components, native controls, small typed modules, and semantic HTML. Keep dependencies and scripts project-local and maintain the npm lockfile. Avoid scope creep, unnecessary dependencies, generic AI-generated interfaces, Vite, Docker, and separate backend services.
- Preserve working flows during refinement. Keep project files and generated assets in the workspace where practical. Never install packages globally or modify system settings or unrelated projects. Follow workspace approval boundaries and avoid unrestricted filesystem access.

## Privacy and security

- Read raw Codex JSONL in the browser. Never transmit, persist, or commit raw sessions. Treat imported text as untrusted data and render it as escaped text. Ignore internal reasoning, system or developer messages, encrypted content, and unsupported or irrelevant records. Derive events only from recorded evidence.
- Flag likely secrets and sensitive paths for editing or removal. Detection is best effort. Require explicit confirmation that anyone with the link can see the reviewed story. Send only bounded, validated story data.
- Keep RLS enabled and grants narrowly scoped. Require story ownership for deletion and allow unauthenticated reads only by UUID without a public listing. Get approval for destructive database operations.
- Keep credentials, private data, dependencies and generated output out of Git. Use .env.local for local values and .env.example for placeholders. Never expose server credentials through public variables or browser code.

## Verification and checkpoints

- Run relevant Vitest and Playwright checks alongside lint, strict type checking and production builds. For visual milestones, inspect actual browser screenshots at 1440 x 900 and 390 x 844. Record failures and outstanding checks in PLAN.md.
- Inspect staged changes for secrets and unrelated edits. Commit verified milestones and push to the existing GitHub remote with required approval. The connected production branch deploys to Vercel. Never force-push or create another repository.
