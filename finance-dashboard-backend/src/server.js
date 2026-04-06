require("dotenv").config();
const { initDb } = require("./db");
const { app } = require("./app");

const port = Number(process.env.PORT || 4000);

async function bootstrap() {
  try {
    await initDb();
    app.listen(port, () => {
      console.log(`Finance backend listening on http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

bootstrap();
