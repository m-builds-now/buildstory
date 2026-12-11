# Buildstory design

Buildstory is a cinematic creative tool for replaying Codex development sessions. Use the wordmark “Buildstory” and the tagline “GitHub shows what you built. This shows how.” Favor editorial typography, a large replay stage, intentional alignment, and restrained controls.

## References

- Borrow the clear hierarchy, fine dividers and careful alignment from [Linear](https://linear.app/).
- Learn from the compact, keyboard-friendly control presentation at [Raycast](https://www.raycast.com/).
- Use the player-first viewing hierarchy and short sharing path of [Loom](https://www.loom.com/).
- Use [AgentPlay](https://www.entelligence.ai/agentplay) as the primary reference for a dark, activity-first map with an inspector. Use [Agent Timeline](https://cerlancism.github.io/agent-timeline/app/) for chronological selection and compact event detail.

Build an original interface and wordmark. Avoid copying layouts, branding or assets from the references.

## Tokens

| Role | Value |
| --- | --- |
| Canvas | #F8F7F2 |
| Surface | #EEEDE6 |
| Border | #D7D8CB |
| Primary text | #20241B |
| Muted text | #555C50 |
| Accent | #B9EF55 |
| Failure | #A52A24 |
| Success | #28603D |

Use an editorial serif for the centered home heading, Geist Sans for UI and Geist Mono for recorded code, commands and timestamps. Set the wordmark at 16px semibold, hero at 56px desktop and 36px mobile, headings at 24px, body at 16px, labels at 14px and code or timestamps at 12–14px. Use 1.1 line height for display text and 1.5 for body and code. Use a 4px spacing grid, with 8px inside dense groups, 16px between related controls, 24px inside stages and 32–48px between sections. Use 1px borders, 6px control radii, 8px for fields and 10px for the stage. Reserve lime for primary actions and playback progress. Pair failure and success colors with text.

## Layout and interaction

- **Home** — Use compact Buildstory branding and an import action. Keep the example map in the first viewport and pair the drop zone with local handling and file-location help.
- **Editor** — Editable title and description, event list and selected-event editor, followed by privacy review and preview/publish controls. On narrow screens, stack in reading order. Use explicit confirmation wording that anyone with the link can view the story.
- **Replay** — Put a deterministic SVG activity map beside an event inspector and above a synchronized chronological timeline with prompt, file, command and outcome lanes. Reveal recorded nodes progressively and highlight the selected event and its chronological connections. Show source timestamps and recorded evidence in the inspector. Use warm graph canvas #F2F3E8, dot grid #C7CDBA, inspector #FBFBF6, and Buildstory lime for the active state. Stack the inspector below the map on narrow screens.
- Max content width 1200px. Use 32px desktop and 16px mobile gutters, stack columns below 768px, wrap controls, and contain code overflow inside the stage. Preserve readable captions and 44px control hit areas.
- Use 150–250ms opacity, color or small-position transitions. Keep playback user-initiated. Under reduced motion, switch stages instantly. Use native semantic controls with accessible names, a visible focus ring, logical tab order and understandable seek values. Announce import and copy results without narrating every playback tick. Meet WCAG AA contrast for text and interactive states.

## Visual acceptance

Inspect real browser screenshots at 1440 x 900 and 390 x 844. Confirm first-viewport import and sample access, legible recorded content, stage dominance, no page overflow or clipped controls, and visible focus. Verify keyboard controls and reduced motion in the browser. Remove purple gradients, glassmorphism, decorative blobs, generic AI illustrations, nested dashboard panels, gratuitous pills, badges, fake metrics and testimonials.
