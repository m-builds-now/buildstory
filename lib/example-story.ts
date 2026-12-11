import type { StoryDraft } from "./story";

export const exampleStory: StoryDraft = {
  title: "A reading list for later",
  description: "From the first prompt to a passing test.",
  events: [
    {
      id: "example-prompt",
      kind: "prompt",
      title: "Build a reading list",
      body: "Add a reading list so I can save articles and come back to them later.",
      timestamp: "2026-04-08T14:02:11.000Z",
    },
    {
      id: "example-change",
      kind: "change",
      title: "Add the save action",
      body: "Wire the article button to the reading list.",
      detail: "  export function ArticleActions({ article }) {\n-   return null;\n+   return <button onClick={() => saveArticle(article)}>Save for later</button>;\n  }",
      timestamp: "2026-04-08T14:05:32.000Z",
    },
    {
      id: "example-command",
      kind: "command",
      title: "Run the reading list tests",
      body: "npm test -- reading-list",
      timestamp: "2026-04-08T14:06:04.000Z",
    },
    {
      id: "example-failure",
      kind: "failure",
      title: "Saving twice makes a duplicate",
      body: "Expected 1 saved article, received 2.",
      detail: "FAIL reading-list.test.ts\n  only saves an article once\n  Expected length: 1\n  Received length: 2",
      timestamp: "2026-04-08T14:06:06.000Z",
    },
    {
      id: "example-verification",
      kind: "verification",
      title: "The duplicate test passes",
      body: "The reading list suite passes after checking the article ID before saving.",
      detail: "PASS reading-list.test.ts\nTests: 3 passed, 3 total",
      timestamp: "2026-04-08T14:08:21.000Z",
    },
    {
      id: "example-completion",
      kind: "completion",
      title: "Ready to read later",
      body: "Readers can save articles and find them again in their reading list.",
      timestamp: "2026-04-08T14:08:43.000Z",
    },
  ],
};
