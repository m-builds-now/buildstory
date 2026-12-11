# Buildstory coordination

Buildstory turns one primary Codex session into an edited, roughly 30-second replay with a public link. MVP scope is local JSONL import, event editing and privacy review, interactive playback, publication, signed-out viewing, and owner deletion. See [AGENTS.md](AGENTS.md), [PLAN.md](PLAN.md), and [DESIGN.md](DESIGN.md) for conventions, milestone details, and visual direction.

## Worktrees and ownership

| Branch | Checkout | Owner and checkpoint |
| --- | --- | --- |
| main | C:/My Stuff/VS Code Stuff/buildstory | Desktop Codex now owns final integration and deployment. GitHub main received integrated checkpoint 68ea154 before handoff. The original checkout remains dirty and backed up in .npm-cache/pre-integration. |
| functional-mvp | Remote checkpoint | Lead engineer. Functional code 8458bf3, coordination checkpoint 60e4471. Owns parser, event validation, privacy guard, Supabase, integration, Git, and deployment. |
| mvp/integration | C:/My Stuff/VS Code Stuff/buildstory/.npm-cache/functional-mvp | Lead engineer. Combined code checkpoint 32ec3d1, based on both agent branches. |
| mvp/interactive-replay | C:/Users/Mehaan/.codex/visualizations/2026/12/11/01a2632b-a5c3-7f52-9a90-d1ced7596ecd/mvp-worktree | Desktop Codex. Frontend checkpoint 080774d. Owns homepage, editor presentation, activity map, timeline, and event inspector. Combined browser verification is pending. |

The lead engineer maintains this file. Coordinate shared type, replay prop, and RPC changes before editing them.

## Shared interfaces

- StoryDraft contains title, description, and ordered StoryEvent[]. Each event has id, kind, title, body, optional detail, and optional original ISO timestamp.
- Event kinds are prompt, change, code, command, failure, verification, and completion. Changes carry observed file paths and available diffs. Command and outcome events carry the recorded command and safe evidence where available. Unsupported records are skipped.
- parseCodexSession(text) returns events, malformedLines, and optional sessionKind for an internal log. Keep raw JSONL in the browser. ReplayPlayer consumes the same reviewed event array in preview and from Supabase in public replay. Map and timeline share selected chapter; the inspector shows that chapter's evidence.
- Publishing accepts a reviewed draft and explicit consent. Supabase uses anonymous creator auth, UUID-only public retrieval, and owner-scoped deletion. RPC signatures and event storage shape are stable.

## Verification and blockers

- The combined branch passed lint, strict types, production build, 15 unit tests and 15 browser tests. One duplicate mobile publication test was skipped. A real primary Buildstory log passed local import, edit, removal, preview and playback in desktop and mobile Edge with no outbound writes. The hosted share regression used a synthetic story and confirmed signed-out retrieval and owner deletion.
- Both Supabase migrations are applied. Hosted anonymous auth, publication, public lookup and approval-review rejection passed. The story table remains outside exposed Data API schemas.
- Real imported events drove the activity map, timeline and inspector at both viewports. The signed-out public replay used the stored synthetic events. The combined parser preserves internal-log filtering, credential redaction and privacy review.
- Vercel built 48c1275 but tried to deploy it as a static site because its framework preset was unset. The project now uses the Next.js preset and both public Supabase variables are configured for production. Desktop Codex owns production verification and subsequent pushes. Start from origin/main at 68ea154. The lead engineer will assist with read-only checks.
