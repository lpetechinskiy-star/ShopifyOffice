import { loadEnvConfig } from "@next/env";

// The worker runs outside Next.js: load .env and .env.local (GEMINI_API_KEY,
// DATABASE_URL…) the same way Next does, before any other module reads them.
loadEnvConfig(process.cwd());
