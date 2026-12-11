# Buildstory implementation plan

**Goal** — A creator imports a local Codex JSONL, edits meaningful events, reviews privacy, previews, and publishes a link anyone can open. The shared player compresses a session into roughly 30 seconds and distinguishes original timestamps from playback position.

**Essential** — Homepage with a playable illustrative example and Codex file instructions, private browser import, editable story and events, explicit privacy review, preview, validated publication, public playback, link copying and owner deletion. Provide loading, empty, malformed-input and error states. Support mobile and keyboard operation throughout.

**Optional** — Playback speed, fullscreen, Shiki highlighting, and an example built from a reviewed Buildstory session.

## Milestones and acceptance

- [x] **1. Foundation and design system** — Scaffold Next.js App Router with strict TypeScript, Tailwind, local Geist fonts, and a Buildstory shell. Confirm lint, types, production build, and browser rendering at both target viewports.
- [x] **2. Homepage and illustrative replay** — Introduce the shared event model. Put the import entry, privacy notice, file-location help and labeled sample on the homepage. Verify stage treatments, play/pause, previous/next, restart, segmented seeking and completion, with mobile and keyboard coverage.
- [x] **3. Import, editor and review** — Inspect local record shapes without exposing their contents. Browser parsing yields roughly 5–12 genuine events by default, handles invalid and large inputs, and omits unsupported and sensitive content where possible. Unit-test representative record shapes and edge cases. Verify edit/remove, privacy flags, and preview, including no raw-log network requests.
- [x] **4. Supabase sharing** — Store UUID, owner, title, description, events, duration and creation time. Implement anonymous creator auth, server validation, UUID-only public retrieval, copy link, and owner-scoped deletion. Supply SQL and dashboard instructions. Verify explicit consent, unauthenticated reads, blocked enumeration and rejected unauthorized deletion.
- [x] **5. End-to-end and visual refinement** — Import, edit, preview, publish, open the link in an unauthenticated browser, and delete a story. Inspect 1440 x 900 and 390 x 844 screenshots. Run lint, types, unit tests, browser tests and production build before the final checkpoint.

## Verification log

- Milestone 1 — ESLint, strict TypeScript, and the production build passed. Both Playwright smoke tests passed in local Edge against the production server. Inspected the 1440 x 900 and 390 x 844 screenshots for legibility, gutters, wrapping and page overflow. The restricted Windows run required manual server cleanup. A rerun with normal process permissions passed and shut down cleanly.

- Milestone 2 — Playwright passed playback, chapter navigation, restart, seeking, keyboard focus and reduced motion at both target viewports. Inspected the homepage and replay screenshots.
- Milestone 3 — The parser was checked in memory against seven local Codex sessions using only event counts and types. Vitest and Playwright passed parsing, malformed- and empty-file recovery, editing, event removal, privacy flags and local preview. The browser check observed no uploads during import or review.
- Milestones 4–5 — The hosted Supabase migration and anonymous sign-ins were verified. Playwright passed import, review, preview, publish, copy, unauthenticated playback and owner deletion using a synthetic story. The hosted Data API denied anonymous access to the private schema. An isolated Postgres verification also passed non-owner deletion denial and event validation. Inspected all screens at 1440 x 900 and 390 x 844. Lint, strict TypeScript, the production build, 10 Vitest tests and 11 Playwright tests passed. The duplicate mobile publication run is skipped because the single hosted test captures both viewports.

- Functional privacy checkpoint — The real primary Buildstory log completed local-only import, edit, removal, preview and playback in desktop and mobile Edge without outbound writes. The synthetic publication check passed on hosted Supabase. The follow-up SQL guard passed both isolated Postgres checks and a hosted direct-RPC rejection check.

## Decisions

- Browser-only parsing keeps raw session data local. A normalized model supports the editor and all replay modes without coupling them to Codex record versions.
- Adopt App Router for the public page and validated publication boundary. Bundle Geist locally so builds do not fetch fonts. Add feature dependencies when a milestone needs them.
- Keep ESLint 9 while Next's React, import and accessibility lint plugins declare compatibility through 9. Revisit when they support the next major.
- Use an explicitly illustrative fixture first to verify the player independently of parser coverage.
- Keep public reads scoped to a supplied UUID. Use Supabase anonymous authentication to establish ownership without a sign-up screen.

## Blockers and known issues

- For a new Supabase instance, run supabase/migrations/202612100001_buildstory_stories.sql in SQL Editor and enable Anonymous Sign-Ins under Authentication → Sign In / Providers. Keep buildstory_private outside the Data API exposed schemas. Set BUILDSTORY_TEST_PUBLISHING=1 to run the synthetic publication smoke test on a configured test project.
- The initial worktree has a pre-existing tracked deletion and an empty untracked Python file. Keep both outside milestone checkpoints.
- Update these notes after each milestone. Record verified checks, commit each working milestone, and push it to the existing remote with required approval.

## Interactive replay checkpoint

- [x] Verify the shared editorial replay and categorized timeline with a real primary Codex session locally. Edge rendered 12 recorded events, synchronized the file inspector with selection, and played and paused without uploads.
- [x] Verify the desktop and mobile design and complete a synthetic hosted Supabase share-and-delete smoke test.

## Release workflow hotfix

- Reproduced homepage drops, draft navigation and unclear privacy blockers on production. Verified whole-workspace file drops, confirmed draft exit, direct flag review and local redaction, and clickable and copyable published URLs against a production build with hosted Supabase.
