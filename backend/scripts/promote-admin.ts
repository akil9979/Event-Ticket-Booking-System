import { pathToFileURL } from "node:url";
import { z } from "zod";
import { closePool, getPool } from "../src/db/pool.js";

const emailSchema = z.string().trim().email().max(254);

export async function promoteUserToAdmin(
  email: string,
): Promise<{ id: string; email: string; role: string } | null> {
  const normalizedEmail = emailSchema.parse(email).toLowerCase();

  const { rows } = await getPool().query<{ id: string; email: string; role: string }>(
    "UPDATE users SET role = 'ADMIN' WHERE email = $1 RETURNING id, email, role",
    [normalizedEmail],
  );

  return rows[0] ?? null;
}

async function runCli() {
  const emailArg = process.argv[2];

  if (!emailArg) {
    console.error("Usage: node --env-file-if-exists=.env --import tsx scripts/promote-admin.ts <email>");
    process.exitCode = 1;
    return;
  }

  try {
    const promoted = await promoteUserToAdmin(emailArg);

    if (!promoted) {
      console.error(`No user found for email: ${emailArg.trim().toLowerCase()}`);
      process.exitCode = 1;
      return;
    }

    console.log(`Promoted ${promoted.email} (${promoted.id}) to ${promoted.role}.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to promote user.";
    console.error(message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runCli();
}
