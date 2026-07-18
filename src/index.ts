import { client } from "./client.js";
import { config } from "./config.js";
import { loadAndRegisterCommands } from "./handlers/commandHandler.js";

async function startBot() {
  try {
    if (!config.token) {
      throw new Error("DISCORD_TOKEN is not defined in environment variables.");
    }

    // Cargar y registrar comandos dinámicamente
    await loadAndRegisterCommands();

    await client.login(config.token);
  } catch (err) {
    console.error("❌ Error during bot startup:", err);
    process.exit(1);
  }
}

startBot();
