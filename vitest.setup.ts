// Tests never reach a real database. Every database call in a test is answered by a mock; these
// placeholders make sure one that is not fails at once instead of reaching whatever database the
// environment names (a developer's .env.local points at persona-dev). The address refuses connections.
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:9";
process.env.SUPABASE_SECRET_KEY = "test-placeholder";

// Settings that change what the code under test does. A test that needs one sets it itself.
for (const name of [
  "REDIS_URL",
  "DISABLE_CACHE",
  "GEMINI_IMAGE_MODEL",
  "GEMINI_TRYON_MODEL",
  "GEMINI_IMAGE_FALLBACK_MODEL",
  "GEMINI_TRYON_FALLBACK_MODEL",
]) {
  delete process.env[name];
}
