import { getPool } from "../../db/pool.js";

export async function createUser(id: string, name: string, email: string, passwordHash: string) {
  const { rows } = await getPool().query(
    "INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id, name, email, role",
    [id, name, email, passwordHash],
  );

  return rows[0];
}

export async function findUserByEmail(email: string) {
  const { rows } = await getPool().query(
    "SELECT id, name, email, password_hash, role FROM users WHERE email = $1",
    [email],
  );

  return rows[0];
}

export async function findSafeUserById(id: string) {
  const { rows } = await getPool().query(
    "SELECT id, name, email, role FROM users WHERE id = $1",
    [id],
  );

  return rows[0];
}
