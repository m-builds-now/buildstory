import type { StoryDraft } from "./story";

const patterns = [
  {
    label: "Possible credential",
    expression: /\b[\w.-]*(?:secret|password|token|api[_-]?key|service[_-]?role[_-]?key)[\w.-]*\s*["']?\s*[:=]\s*(?:"[^"\r\n]+"|'[^'\r\n]+'|[^\s"'<>]{6,})/i,
  },
  {
    label: "Possible credential",
    expression: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z]+ )*PRIVATE KEY-----|$)|\b[a-z][a-z\d+.-]*:\/\/[^\s/@:]+:[^\s/@]+@/i,
  },
  {
    label: "Possible credential",
    expression: /\b(?:github_pat_[\w]+|gh[pousr]_[\w]{20,}|sk-[\w-]{16,}|sb_(?:secret|publishable)_[\w-]{12,}|AKIA[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[\w./+=-]{12,}|\b(?:api[_-]?key|auth[_-]?token|password|client[_-]?secret|access[_-]?token)\s*[:=]\s*["']?[^\s"'<>]{6,}/i,
  },
  {
    label: "Possible local path",
    expression: /(?:"(?:[A-Z]:[\\/]|\\\\|\/(?:Users|home|private\/var\/folders)\/)[^"\r\n]+"|'(?:[A-Z]:[\\/]|\\\\|\/(?:Users|home|private\/var\/folders)\/)[^'\r\n]+')|(?:\\\\\?\\)?\b[A-Z]:[\\/][^\r\n"'<>|`]+|(?:\/(?:Users|home|private\/var\/folders|root)\/|\\\\[\w.-]+\\[\w$.-]+|~[\\/]\.codex[\\/])[^\s"'<>|`]*/i,
  },
];

export function privacyWarnings(...fields: (string | undefined)[]): string[] {
  return [...new Set(patterns
    .filter(({ expression }) => fields.some((field) => field && expression.test(field)))
    .map(({ label }) => label))];
}

export function redactImportedCredentials(text: string): string {
  return patterns.filter(({ label }) => label === "Possible credential").reduce((result, { expression }) =>
    result.replace(new RegExp(expression.source, expression.flags + "g"),
      "[credential redacted]"),
  text);
}

export function hasPrivacyWarnings(story: StoryDraft): boolean {
  return privacyWarnings(story.title, story.description).length > 0 ||
    story.events.some((event) => privacyWarnings(event.title, event.body, event.detail).length > 0);
}

export function redactFlaggedText(text: string): string {
  return patterns.reduce((result, { label, expression }) =>
    result.replace(new RegExp(expression.source, expression.flags + "g"),
      label === "Possible local path" ? "[local path redacted]" : "[credential redacted]"),
  text);
}
