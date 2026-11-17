# Formative Platform

A web app for students to see daily formative assignments.

## Adding Content

## DSL Design

- `# Title`: lesson title (starts with # and space)
- `---`: question separator (three dashes mark question boundaries)
- `\`\`\``: code block markers (three backticks to start/end code blocks)
- `\`inline code\``: Wrap inline code in backticks
- `||hidden text||`: spoiler, blocked out until hovered, tapped (tap again to hide) or focused with the keyboard. Other inline formatting works inside it; the hidden text can't start or end with a space (so `a || b || c` stays as typed); literal inside inline code and code blocks
- `> text`: blockquote. Consecutive `>` lines form one quote (`>>` nests one inside it). Inline formatting, lists and headings work inside; code fences and `>>>`/`<<<` stay literal text there. A blank line between two `>` lines splits them into two quotes (or callouts), as in Obsidian; blank lines elsewhere are still dropped on parse
- `> [!type] Optional title`: as a quote's first line, makes it a callout box instead, with an icon and colour per type: `note`, `tip`, `warning`, `danger`, `question`, `example` (any other type draws as a note; the type is case-insensitive). The title defaults to the type name. Every `> [!type]` line starts a new callout. Callouts don't fold; use a collapsible for that
- `>>> Title`: collapsible section (collapsed by default)
- `>>>! Title`: collapsible section (expanded by default)
- `>>>`: collapsible section without title (collapsed)
- `>>>!`: collapsible section without title (expanded)
- `<<<`: explicit closing marker for collapsible sections (optional)
- Raw text: Any line of text becomes content (no special prefix needed)

### Collapsible Sections

Collapsible sections can contain any content type (text, code blocks, lists, headings, and even nested collapsible sections). They are rendered as native HTML `<details>` elements.

**Closing collapsible sections**: Collapsible sections close automatically when:
- Another `>>>` or `>>>!` appears (starts a new section)
- A question separator `---` appears
- End of input is reached

You can also explicitly close a collapsible section using `<<<` for clarity, especially when you want regular content to follow:

Examples:

```markdown
>>> Hint: Click to reveal
This is hidden content that can contain:
- Lists
- Code blocks
- **Formatting**
<<<
Regular content that follows (not in collapsible)

>>>! Expanded Section
This section starts expanded.

>>> Nested Section
>>> Inner Section
Content here
<<<  ← Closes Inner Section
More nested content
<<<  ← Closes Nested Section
```

Note: `>>>` and `<<<` inside code blocks are treated as literal text, not collapsible markers.

## SOPs

### to run a dev version

1. CLI navigate to '/web' then run `npm run dev`

### to deploy: 

1. in root, `npm run deploy`

This deploys hosting and the database rules to formative-platform.web.app, then copies that live version to the second site, mrhsieh.web.app (`npm run deploy:mirror`, which uses `firebase hosting:clone`). Plain `firebase deploy` skips the copy. If you use it, run `npm run deploy:mirror` afterwards. Functions deploy separately (`npm run deploy:pages-function`). Both sites share them, so the `/p/**` and `/practice/**` rewrites work on mrhsieh too.

`firebase deploy` runs `npm run build` first (the hosting predeploy hook in `firebase.json`), so `dist/` is always fresh.

`firebase deploy` bundles the link-preview function first (`functions/bundle.js`, which writes `functions/dist/index.js`). The Functions emulator runs that bundle, not the source, so run `npm --prefix functions run bundle` before starting it, and again after editing anything in `functions/`. Otherwise it keeps serving the old code.

## Testing

The project uses [Vitest](https://vitest.dev/) for unit testing. Tests are located in the `web/__tests__/` directory.

### Running Tests

From the `web/` directory:

- **Run tests in watch mode**: `npm test` or `npm run test`
- **Run tests once**: `npm run test:run`
- **Run tests with UI**: `npm run test:ui`
- **Run tests with coverage**: `npm run test:coverage`
- **Lint**: `npm run lint` (ESLint, `eslint.config.js`)
- **Type-check**: `npm run typecheck` (TypeScript reads the JSDoc in files that start with `// @ts-check`; see `jsconfig.json`)

### Test Structure

```
web/__tests__/
├── unit/              # Unit tests for individual modules
│   ├── dsl.test.js
│   ├── dsl-validation.test.js
│   ├── date-utils.test.js
│   ├── constants.test.js
│   ├── content-renderer.test.js
│   ├── database-utils.test.js
│   ├── notification-utils.test.js
│   ├── drag-drop-utils.test.js
│   ├── lesson-search.test.js
│   ├── error-ui-utils.test.js
│   ├── ui-components.test.js
│   └── parseMarkdown.test.js
├── integration/       # Integration tests for module interactions
│   ├── dsl-pipeline.test.js
│   ├── database-date-integration.test.js
│   └── content-render-database.test.js
└── helpers/          # Test utilities and mocks
    ├── mock-firebase.js
    ├── mock-firebase-module.js
    └── test-utils.js
```

### Writing Tests

Tests use Vitest's API which is similar to Jest:

```javascript
import { describe, it, expect } from 'vitest';
import { myFunction } from '../../my-module.js';

describe('myFunction', () => {
  it('should do something', () => {
    expect(myFunction()).toBe(expected);
  });
});
```

### Test Coverage

Coverage reports are generated in the `coverage/` directory when running `npm run test:coverage`. Thresholds are enforced in `vitest.config.js` (`coverage.thresholds`) as a ratcheting floor just under current actual coverage, not a fixed target — see `CLAUDE.md` for what to do before considering a change complete.

### CI/CD Integration

Tests automatically run on every push and pull request via GitHub Actions (`.github/workflows/test.yml`). The workflow:
- Runs tests on Node.js 22.x and 24.x
- Generates coverage reports
- Uploads coverage artifacts for review

To view test results, check the "Actions" tab in your GitHub repository.

### Mocking

- **Firebase**: Firebase Realtime Database functions are mocked in tests. See `__tests__/helpers/mock-firebase.js` for utilities.
- **DOM**: Tests use jsdom environment for DOM manipulation testing.
- **Timers**: Use Vitest's fake timers for testing time-dependent code.

### Test Files

Each module has a corresponding test file:
- Pure utility functions (dsl.js, constants.js) - Direct unit tests
- DOM-dependent (content-renderer.js, notification-utils.js) - jsdom environment
- Database-dependent (database-utils.js) - Mocked Firebase
- Date utilities (date-utils.js) - Mocked database calls