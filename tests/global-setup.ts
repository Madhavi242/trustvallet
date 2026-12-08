// Loads the test database URL and checks the app is running before any test.
export default async function setup() {
  for (const file of [".env.test", ".env"]) {
    try {
      process.loadEnvFile(file);
      break;
    } catch {
      // try the next file
    }
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL (in .env.test or .env) to the database the app under test uses.");
  }

  const base = process.env.TEST_BASE_URL ?? "http://localhost:3100";
  try {
    await fetch(base + "/login");
  } catch {
    throw new Error(`The app is not running at ${base}. Start it first: npm run build, then npm run start:test`);
  }
}
