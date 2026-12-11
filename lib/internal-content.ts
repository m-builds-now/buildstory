export function isApprovalReviewText(text: string): boolean {
  return /the\s+following\s+is\s+the\s+codex\s+agent\s+history\s+whose\s+request\s+action\s+you\s+are\s+assessing/i.test(text);
}
