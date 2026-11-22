# Quality checks — Aurenza frontend

- Frontend source files were parsed with the TypeScript compiler in JSX/JavaScript parsing mode; no syntax diagnostics were reported.
- A production Vite build could not be run because npm dependencies are not installed and the offline package cache is missing `yallist@3.1.1`. Run `npm ci` with registry access, then `npm run build`.
- Browser-level visual, accessibility, API integration, and end-to-end checkout tests still need to be run against a configured backend/database.
- Authentication now relies on an HttpOnly cookie; configure frontend/backend origins and HTTPS correctly before deployment.
