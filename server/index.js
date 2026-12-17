import app from "./app.js";
import { getDb, queryOne } from "./db.js";
import { getUsersDb, getStorageMode } from "./userStore.js";

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || "0.0.0.0";

async function start() {
  const db = await getDb();
  await getUsersDb();
  const total = queryOne(db, "SELECT COUNT(*) AS c FROM questions")?.c || 0;
  const mode = getStorageMode();
  app.listen(PORT, HOST, () => {
    console.log(
      `useptin Backend API aktif di http://${HOST === "0.0.0.0" ? "127.0.0.1" : HOST}:${PORT} (${total} soal · storage: ${mode})`
    );
  });
}

if (!process.env.VERCEL) {
  start().catch((err) => {
    console.error("Gagal menjalankan server:", err);
    process.exit(1);
  });
}

export default app;
