import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { Command } from "../interfaces/Command.js";
import { commands } from "../client.js";

export const helpCommand: Command = {
  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Muestra la lista de todos los comandos disponibles en Snorlax Bot.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator) as SlashCommandBuilder,
  async execute(interaction: ChatInputCommandInteraction) {
    const embed = new EmbedBuilder()
      .setColor("#008080") // Snorlax Teal
      .setTitle("ℹ️ Comandos Disponibles de Snorlax")
      .setDescription("Aquí tienes la lista completa de todos los comandos cargados y configurados:")
      .setThumbnail(interaction.client.user?.displayAvatarURL() || null)
      .setFooter({
        text: `Snorlax Bot • Sistema de Ayuda`,
        iconURL: interaction.client.user?.displayAvatarURL() || undefined,
      })
      .setTimestamp();

    // Iterate dynamically over the registered commands collection
    if (commands.size === 0) {
      embed.setDescription("No hay comandos registrados en este momento.");
    } else {
      for (const [name, command] of commands.entries()) {
        embed.addFields({
          name: `\`/${name}\``,
          value: command.data.description || "Sin descripción.",
          inline: false,
        });
      }
    }

    await interaction.reply({ embeds: [embed] });
  },
};
