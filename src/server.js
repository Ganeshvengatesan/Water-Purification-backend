import "dotenv/config";
import app from "./app.js";
import sequelize from "./config/db.js";

(async () => {
  try {
    console.log("DB_HOST:", process.env.DB_HOST);
    console.log("DB_USER:", process.env.DB_USER);
    console.log("DB_PASSWORD:", process.env.DB_PASSWORD ? "LOADED" : "EMPTY");
    console.log("DB_NAME:", process.env.DB_NAME);

    await sequelize.authenticate();
    console.log("✅ Database connected");

    await sequelize.sync({ alter: true });
    const { seedAdmin } = await import("./utils/seed.js");
    await seedAdmin();

    app.listen(process.env.PORT, () => {
      console.log(`🚀 Server running on port ${process.env.PORT}`);
    });
  } catch (error) {
    console.error("❌ DB Connection Failed:", error.message);
  }
})();
