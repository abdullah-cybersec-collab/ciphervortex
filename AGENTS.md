<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- Production console logic lives in `src/lib/hunter/cpp/engine.cpp`; React renders the `ConsoleSession` adapter, while TypeScript detection/session remain regression references. Why: the console must execute actual C++ without changing the web interface.
- `detection.ts` uses hand-written algorithms (substring match, sorts, searches) and bounds-checks array indexes via `safeAt`; do not swap in `includes`, `sort` or `find`. Why: the assignment grades own implementations and safe coding.
- Thresholds and capacities are named constants in `constants.ts`, never inline numbers. Why: required by the brief.
- Console behaviour is covered by `src/lib/hunter/testcases.ts`, shared by the in-app C++ Test cases tab and regression tests through a session factory. Why: both engines use one source of expected output.
- Compile C++ with `bun src/lib/hunter/cpp/build.ts` in an Emscripten shell; it generates constants.hpp from constants.ts and serves the binary only from public/wasm after hydration. Why: keep thresholds synchronized and Wasm out of SSR/Worker execution.
- Threat-hunting data stays invented and simulation logic stays browser-only; Cloud is used only for accounts and private profiles. Why: authentication must not change console behavior.
- AccountProvider owns the single root-mounted auth listener; account dialogs stay inline on the public console, with an independent public recovery page. Why: signing in or out must not reset an in-progress simulation.
