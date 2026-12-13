import { pathToFileURL } from "node:url";
import app from "./app.js";
import { validateStartupEnvironment } from "./config/env.js";
import { getPool } from "./db/pool.js";

export function startServer() {
  const { PORT } = validateStartupEnvironment();
  return app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
    void getPool().query("SELECT 1").catch(() => {});
  });
}

if (process.argv[1] && import.meta.url.toLowerCase() === pathToFileURL(process.argv[1]).href.toLowerCase()) {
  startServer();
}
