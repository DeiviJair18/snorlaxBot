import { Client, GatewayIntentBits, Partials, Collection, PermissionFlagsBits } from "discord.js";
import { Command } from "./interfaces/Command.js";

export const commands = new Collection<string, Command>();

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
});

client.once("ready", () => {
  console.log(`🚀 Snorlax está listo como ${client.user?.tag}`);
});

client.on("error", (error) => {
  console.error("❌ Discord client error:", error);
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (!interaction.guild) {
    await interaction.reply({
      content: "❌ Los comandos de Snorlax Bot solo se pueden usar en servidores.",
      ephemeral: true,
    });
    return;
  }

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    await interaction.reply({
      content: "❌ Solo los administradores pueden usar los comandos de Snorlax Bot.",
      ephemeral: true,
    });
    return;
  }

  const command = commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`❌ Error al ejecutar el comando ${interaction.commandName}:`, error);
    const replyContent = "Hubo un error al ejecutar este comando.";
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: replyContent, ephemeral: true });
    } else {
      await interaction.reply({ content: replyContent, ephemeral: true });
    }
  }
});

process.on("SIGINT", async () => {
  console.log("🛑 Deteniendo Snorlax...");
  await client.destroy();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("🛑 Deteniendo Snorlax...");
  await client.destroy();
  process.exit(0);
});
