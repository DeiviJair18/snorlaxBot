import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { REST, Routes } from "discord.js";
import { commands } from "../client.js";
import { config } from "../config.js";
import { Command } from "../interfaces/Command.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function loadAndRegisterCommands() {
  const commandsPath = path.join(__dirname, "../commands");

  if (!fs.existsSync(commandsPath)) {
    console.warn("⚠️ Directorio de comandos no encontrado.");
    return;
  }

  const commandFiles = fs.readdirSync(commandsPath).filter(
    (file) =>
      (file.endsWith(".js") || file.endsWith(".ts")) &&
      !file.endsWith(".d.ts") &&
      file !== ".gitkeep"
  );

  const commandsData: any[] = [];

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const fileUrl = pathToFileURL(filePath).href;

    try {
      const module = await import(fileUrl);
      let command: Command | null = null;

      // Buscar en los exports con estructura de Command
      for (const key of Object.keys(module)) {
        const val = module[key];
        if (val && typeof val === "object" && "data" in val && "execute" in val) {
          command = val as Command;
          break;
        }
      }

      if (!command && module.default && typeof module.default === "object" && "data" in module.default && "execute" in module.default) {
        command = module.default as Command;
      }

      if (command) {
        commands.set(command.data.name, command);
        commandsData.push(command.data.toJSON());
        console.log(`✅ Comando cargado: /${command.data.name}`);
      } else {
        console.warn(`⚠️ Archivo de comando omitido (formato inválido): ${file}`);
      }
    } catch (err) {
      console.error(`❌ Error al cargar comando desde ${file}:`, err);
    }
  }

  if (commandsData.length === 0) {
    console.log("ℹ️ No hay comandos para registrar.");
    return;
  }

  if (config.token && config.clientId && config.guildId) {
    console.log(`🔄 Registrando ${commandsData.length} comandos de barra en Discord...`);
    const rest = new REST({ version: "10" }).setToken(config.token);

    try {
      await rest.put(
        Routes.applicationGuildCommands(config.clientId, config.guildId),
        { body: commandsData }
      );
      console.log("✅ Comandos de barra registrados correctamente en el servidor.");
    } catch (error) {
      console.error("❌ Error al registrar los comandos en Discord:", error);
    }
  } else {
    console.warn("⚠️ Registro omitido: Faltan variables DISCORD_TOKEN, CLIENT_ID o GUILD_ID en .env");
  }
}
