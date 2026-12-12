# Development Rules

- Preserve the backend Route → Middleware → Controller → Service → Repository architecture.
- Keep frontend pages, components, authentication state, and API modules separate. Keep `App.tsx` to routing and application composition.
- Write simple, readable, properly formatted TypeScript; never compress complete functions or tests into one line.
- Avoid unnecessary abstractions, files, dependencies, and enterprise-level complexity. Apply KISS, YAGNI, DRY, and SOLID pragmatically.
- Use genuine TDD for major behaviors, with separate RED and GREEN commits. Group related tests and changes to avoid unnecessary commits.
- Use the isolated Neon test database for automated integration tests.
- Preserve security, database integrity, and meaningful test coverage.
- Make concrete implementation progress; when time is limited, complete the smallest useful milestone rather than only reviewing or planning.
- Create authorized local commits automatically with the attribution below. Never push automatically or commit credentials.



Co-authored-by: ChatGPT <AI@users.noreply.github.com>
Co-authored-by: Codex <AI@users.noreply.github.com>
