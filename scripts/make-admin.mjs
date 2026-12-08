// Gives an existing account the admin role.
//
//   npm run make-admin -- someone@example.com
//
// Admins can read every document and the full audit log, so this is only
// possible from a machine that has the database URL, never from the website.
import pg from "pg";

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env");
  } catch {
    // rely on the real environment
  }
}

const email = (process.argv[2] || "").trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- someone@example.com");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
await client.connect();
try {
  const result = await client.query(
    "UPDATE users SET role = 'admin' WHERE email = $1 RETURNING id",
    [email],
  );
  if (result.rowCount === 0) {
    console.error(`No account with email ${email}. Sign up on the website first.`);
    process.exitCode = 1;
  } else {
    await client.query(
      "INSERT INTO audit_log (actor_id, action, target_user, detail) VALUES (NULL, 'make_admin', $1, $2)",
      [result.rows[0].id, JSON.stringify({ email, via: "cli" })],
    );
    console.log(`${email} is now an admin.`);
  }
} finally {
  await client.end();
}
