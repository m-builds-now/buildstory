import type { StoryDraft } from "./story";

const patterns = [
  {
    label: "Possible credential",
    expression: /\b(?:github_pat_[\w]+|gh[pousr]_[\w]{20,}|sk-[\w-]{16,}|sb_(?:secret|publishable)_[\w-]{12,}|AKIA[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[\w./+=-]{12,}|\b(?:api[_-]?key|auth[_-]?token|password|client[_-]?secret|access[_-]?token)\s*[:=]\s*["']?[^\s"'<>]{6,}/i,
  },
  {
    label: "Possible local path",
    expression: /(?:\b[A-Z]:[\\/](?![\s"'<>])|\/(?:Users|home|private\/var\/folders)\/[^\s"'<>]+|\\\\[\w.-]+\\[\w$.-]+|~[\\/]\.codex[\\/])/i,
  },
];

export function privacyWarnings(...fields: (string | undefined)[]): string[] {
  return patterns
    .filter(({ expression }) => fields.some((field) => field && expression.test(field)))
    .map(({ label }) => label);
}

export function hasPrivacyWarnings(story: StoryDraft): boolean {
  return privacyWarnings(story.title, story.description).length > 0 ||
    story.events.some((event) => privacyWarnings(event.title, event.body, event.detail).length > 0);
}
