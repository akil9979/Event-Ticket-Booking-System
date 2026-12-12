import app from "./app.js";
import { getEnvironment } from "./config/env.js";
import { getPool } from "./db/pool.js";

const { PORT } = getEnvironment();
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  void getPool().query("SELECT 1").catch(() => {});
});
