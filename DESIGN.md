# Buildstory design

Buildstory is a cinematic creative tool for replaying Codex development sessions. Use the wordmark “Buildstory” and the tagline “GitHub shows what you built. This shows how.” Favor editorial typography, a large replay stage, intentional alignment, and restrained controls.

## References

- Borrow the clear hierarchy, fine dividers and careful alignment from [Linear](https://linear.app/).
- Learn from the compact, keyboard-friendly control presentation at [Raycast](https://www.raycast.com/).
- Use the player-first viewing hierarchy and short sharing path of [Loom](https://www.loom.com/).
- Study how distinct development events relate to a replay timeline in [AgentPlay](https://www.entelligence.ai/agentplay).

Build an original interface and wordmark. Avoid copying layouts, branding or assets from the references.

## Tokens

| Role | Value |
| --- | --- |
| Canvas | #0D0F12 |
| Surface | #16191E |
| Border | #292D35 |
| Primary text | #F1F2F4 |
| Muted text | #9298A3 |
| Accent | #B8F57A |
| Failure | #EF7777 |
| Success | #68D5A0 |

Use Geist Sans for UI and Geist Mono for recorded code, commands and timestamps. Set the wordmark at 16px semibold, hero at 56px desktop and 36px mobile, headings at 24px, body at 16px, labels at 14px and code or timestamps at 12–14px. Use 1.1 line height for display text and 1.5 for body and code. Use a 4px spacing grid, with 8px inside dense groups, 16px between related controls, 24px inside stages and 32–48px between sections. Use 1px borders, 6px control radii, 8px for fields and 10px for the stage. Reserve lime for primary actions and playback progress. Pair failure and success colors with text.

## Layout and interaction

- **Home** — Wordmark above the tagline, one sentence and a prominent JSONL drop zone with a file-picker action. Put local handling and file-location help beside the import. Keep the illustrative player or its direct entry visible in the first viewport.
- **Editor** — Editable title and description, event list and selected-event editor, followed by privacy review and preview/publish controls. On narrow screens, stack in reading order. Use explicit confirmation wording that anyone with the link can view the story.
- **Replay** — Title above a dominant stage, then segmented seek timeline and playback controls. Prompts use large editorial type. Changes show real excerpts or diffs. Commands use monospace. Failures and verification pair their color with recorded evidence. Keep playback position separate from original timestamps. Include play/pause, chapter navigation, restart, completion and a copy-link action on published stories.
- Max content width 1200px. Use 32px desktop and 16px mobile gutters, stack columns below 768px, wrap controls, and contain code overflow inside the stage. Preserve readable captions and 44px control hit areas.
- Use 150–250ms opacity, color or small-position transitions. Keep playback user-initiated. Under reduced motion, switch stages instantly. Use native semantic controls with accessible names, a visible focus ring, logical tab order and understandable seek values. Announce import and copy results without narrating every playback tick. Meet WCAG AA contrast for text and interactive states.

## Visual acceptance

Inspect real browser screenshots at 1440 x 900 and 390 x 844. Confirm first-viewport import and sample access, legible recorded content, stage dominance, no page overflow or clipped controls, and visible focus. Verify keyboard controls and reduced motion in the browser. Remove purple gradients, glassmorphism, decorative blobs, generic AI illustrations, nested dashboard panels, gratuitous pills, badges, fake metrics and testimonials.
