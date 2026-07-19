import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  PermissionFlagsBits,
} from "discord.js";
import { Command } from "../interfaces/Command.js";

const ROLES_PER_PAGE = 5;

export const listRolesCommand: Command = {
  data: new SlashCommandBuilder()
    .setName("listroles")
    .setDescription("Muestra la lista de roles del servidor y sus respectivos miembros.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator) as SlashCommandBuilder,
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: "❌ Este comando solo se puede usar en un servidor.",
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply();

    try {
      // Fetch roles and members to populate the cache
      const roles = await interaction.guild.roles.fetch();
      const members = await interaction.guild.members.fetch();

      // Filter out the @everyone role and sort by position descending
      const sortedRoles = Array.from(roles.values())
        .filter((role) => role.id !== interaction.guild!.id)
        .sort((a, b) => b.position - a.position);

      if (sortedRoles.length === 0) {
        await interaction.editReply("No se encontraron roles personalizados en este servidor.");
        return;
      }

      const totalPages = Math.ceil(sortedRoles.length / ROLES_PER_PAGE);
      let currentPage = 0;

      // Function to generate embed for the current page
      const generateEmbed = (page: number) => {
        const start = page * ROLES_PER_PAGE;
        const end = start + ROLES_PER_PAGE;
        const pageRoles = sortedRoles.slice(start, end);

        const embed = new EmbedBuilder()
          .setColor("#008080") // Snorlax Teal
          .setTitle(`🛡️ Roles y Miembros — ${interaction.guild!.name}`)
          .setDescription("Lista de los roles en este servidor y los usuarios asociados.")
          .setThumbnail(interaction.guild!.iconURL({ forceStatic: false }) || null)
          .setFooter({
            text: `Página ${page + 1} de ${totalPages} • Snorlax Bot`,
            iconURL: interaction.client.user?.displayAvatarURL() || undefined,
          })
          .setTimestamp();

        for (const role of pageRoles) {
          // Get all members who have this role
          const roleMembers = Array.from(members.values()).filter((m) =>
            m.roles.cache.has(role.id)
          );

          // Get first 10 members and generate summary
          const limit = 10;
          const memberList = roleMembers
            .slice(0, limit)
            .map((m) => `• **${m.user.username}**${m.nickname ? ` (*${m.nickname}*)` : ""}`)
            .join("\n");

          const suffix =
            roleMembers.length > limit
              ? `\n*... y ${roleMembers.length - limit} miembros más*`
              : "";

          const value =
            roleMembers.length > 0
              ? `${memberList}${suffix}`
              : "*Ningún miembro tiene este rol.*";

          embed.addFields({
            name: `📍 @${role.name} (${roleMembers.length} miembros)`,
            value: value,
            inline: false,
          });
        }

        return embed;
      };

      // Function to generate buttons
      const generateButtons = (page: number) => {
        return new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId("prev_page")
            .setLabel("◀️ Anterior")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page === 0),
          new ButtonBuilder()
            .setCustomId("next_page")
            .setLabel("Siguiente ▶️")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page === totalPages - 1)
        );
      };

      const response = await interaction.editReply({
        embeds: [generateEmbed(currentPage)],
        components: totalPages > 1 ? [generateButtons(currentPage)] : [],
      });

      if (totalPages > 1) {
        const collector = response.createMessageComponentCollector({
          componentType: ComponentType.Button,
          time: 120000, // 2 minutes active
        });

        collector.on("collect", async (i) => {
          if (i.user.id !== interaction.user.id) {
            await i.reply({
              content: "❌ Solo la persona que ejecutó el comando puede cambiar de página.",
              ephemeral: true,
            });
            return;
          }

          if (i.customId === "prev_page") {
            currentPage--;
          } else if (i.customId === "next_page") {
            currentPage++;
          }

          await i.update({
            embeds: [generateEmbed(currentPage)],
            components: [generateButtons(currentPage)],
          });
        });

        collector.on("end", async () => {
          const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
              .setCustomId("prev_page")
              .setLabel("◀️ Anterior")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(true),
            new ButtonBuilder()
              .setCustomId("next_page")
              .setLabel("Siguiente ▶️")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(true)
          );

          try {
            await interaction.editReply({
              components: [disabledRow],
            });
          } catch (err) {
            // Ignore if deleted
          }
        });
      }
    } catch (error) {
      console.error("❌ Error en el comando listroles:", error);
      await interaction.editReply("❌ Hubo un error al obtener los roles del servidor.");
    }
  },
};
