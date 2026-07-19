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

const USERS_PER_PAGE = 10;

export const listUserCommand: Command = {
  data: new SlashCommandBuilder()
    .setName("listuser")
    .setDescription("Lista los miembros del servidor (con opción de filtrar por rol).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addRoleOption((option) =>
      option
        .setName("rol")
        .setDescription("Filtra la lista para mostrar solo los miembros con este rol.")
        .setRequired(false)
    ) as SlashCommandBuilder,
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
      const selectedRole = interaction.options.getRole("rol");

      // Fetch all members to ensure cache is populated and accurate
      const members = await interaction.guild.members.fetch();
      let memberList = Array.from(members.values());

      // If a role was specified, filter by it
      if (selectedRole) {
        memberList = memberList.filter((member) =>
          member.roles.cache.has(selectedRole.id)
        );
      }

      if (memberList.length === 0) {
        const noMembersMsg = selectedRole
          ? `No se encontraron miembros con el rol **${selectedRole.name}**.`
          : "No se encontraron miembros en este servidor.";
        await interaction.editReply(noMembersMsg);
        return;
      }

      const totalPages = Math.ceil(memberList.length / USERS_PER_PAGE);
      let currentPage = 0;

      const totalMembers = memberList.length;
      const totalHumans = memberList.filter((m) => !m.user.bot).length;
      const totalBots = memberList.filter((m) => m.user.bot).length;

      // Function to generate the embed for a specific page
      const generateEmbed = (page: number) => {
        const start = page * USERS_PER_PAGE;
        const end = start + USERS_PER_PAGE;
        const pageMembers = memberList.slice(start, end);

        const memberLines = pageMembers
          .map((member, index) => {
            const botTag = member.user.bot ? " 🤖" : "";
            const nickname = member.nickname ? ` (también conocido como *${member.nickname}*)` : "";
            const num = start + index + 1;
            return `\`${num}.\` **${member.user.username}**${nickname}${botTag}`;
          })
          .join("\n");

        const title = selectedRole
          ? `👥 Miembros con el rol @${selectedRole.name} — ${interaction.guild!.name}`
          : `👥 Lista de Miembros — ${interaction.guild!.name}`;

        return new EmbedBuilder()
          .setColor("#008080") // Snorlax Teal
          .setTitle(title)
          .setDescription(memberLines || "*No hay miembros en esta página.*")
          .setThumbnail(interaction.guild!.iconURL({ forceStatic: false }) || null)
          .addFields(
            { name: "📊 Total en lista", value: `${totalMembers}`, inline: true },
            { name: "👤 Humanos", value: `${totalHumans}`, inline: true },
            { name: "🤖 Bots", value: `${totalBots}`, inline: true }
          )
          .setFooter({
            text: `Página ${page + 1} de ${totalPages} • Snorlax Bot`,
            iconURL: interaction.client.user?.displayAvatarURL() || undefined,
          })
          .setTimestamp();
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
            // Ignore if message deleted
          }
        });
      }
    } catch (error) {
      console.error("❌ Error al obtener los miembros:", error);
      await interaction.editReply("❌ Hubo un error al obtener la lista de miembros.");
    }
  },
};
