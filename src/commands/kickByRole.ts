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

export const kickByRoleCommand: Command = {
  data: new SlashCommandBuilder()
    .setName("kickbyrole")
    .setDescription("Expulsa masivamente a los miembros que tengan un rol específico (con confirmación de seguridad).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addRoleOption((option) =>
      option
        .setName("rol")
        .setDescription("El rol cuyos miembros serán expulsados.")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("razon")
        .setDescription("La razón de la expulsión (opcional).")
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

    const selectedRole = interaction.options.getRole("rol", true);
    const reason = interaction.options.getString("razon") ?? "Expulsión masiva por rol mediante Snorlax Bot.";

    const botMember = interaction.guild.members.me;
    if (!botMember || !botMember.permissions.has(PermissionFlagsBits.KickMembers)) {
      await interaction.reply({
        content: "❌ No tengo permisos suficientes. Requiero el permiso **Expulsar Miembros** para realizar esta acción.",
        ephemeral: true,
      });
      return;
    }

    // Check role hierarchy (bot highest role position must be higher than selectedRole position)
    if (selectedRole.position >= botMember.roles.highest.position) {
      await interaction.reply({
        content: `❌ No puedo expulsar a los miembros del rol **${selectedRole.name}** porque este rol está por encima o al mismo nivel que mi rol más alto. Por favor, sube el rol de **Snorlax** en los ajustes del servidor.`,
        ephemeral: true,
      });
      return;
    }

    // Also check executor's hierarchy for security
    const executorMember = await interaction.guild.members.fetch(interaction.user.id);
    if (
      interaction.guild.ownerId !== interaction.user.id &&
      selectedRole.position >= executorMember.roles.highest.position
    ) {
      await interaction.reply({
        content: `❌ No puedes expulsar a los miembros del rol **${selectedRole.name}** porque este rol tiene una jerarquía superior o igual a la tuya.`,
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const members = await interaction.guild.members.fetch();
      // Filter members who have the selected role and are not bots or the guild owner
      const targetMembers = Array.from(members.values()).filter(
        (m) =>
          m.roles.cache.has(selectedRole.id) &&
          !m.user.bot &&
          m.id !== interaction.guild!.ownerId
      );

      if (targetMembers.length === 0) {
        await interaction.editReply(`No se encontraron miembros humanos (que no sean el creador) con el rol **${selectedRole.name}**.`);
        return;
      }

      // Security Confirmation Interface
      const confirmEmbed = new EmbedBuilder()
        .setColor("#D90429") // Alert Red
        .setTitle("⚠️ Confirmación de Seguridad — Expulsión Masiva")
        .setDescription(
          `Estás a punto de expulsar a **${targetMembers.length}** miembros que tienen el rol <@&${selectedRole.id}>.\n\n` +
            `**Razón de la expulsión:** \`${reason}\`\n\n` +
            `¿Estás absolutamente seguro de que deseas continuar? Esta acción no se puede deshacer.`
        )
        .setFooter({ text: "Snorlax Bot • Seguridad" })
        .setTimestamp();

      const buttonsRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_kick")
          .setLabel("⚠️ Sí, expulsar miembros")
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId("cancel_kick")
          .setLabel("Cancelar")
          .setStyle(ButtonStyle.Secondary)
      );

      const response = await interaction.editReply({
        embeds: [confirmEmbed],
        components: [buttonsRow],
      });

      const collector = response.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 30000, // 30 seconds to confirm
      });

      collector.on("collect", async (i) => {
        if (i.user.id !== interaction.user.id) {
          await i.reply({
            content: "❌ No tienes autorización para responder a esta confirmación.",
            ephemeral: true,
          });
          return;
        }

        collector.stop(i.customId);
      });

      collector.on("end", async (_, reasonCode) => {
        // Disabled buttons for cleanup
        const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId("confirm_kick")
            .setLabel("Expulsar")
            .setStyle(ButtonStyle.Danger)
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId("cancel_kick")
            .setLabel("Cancelado")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true)
        );

        if (reasonCode === "confirm_kick") {
          await interaction.editReply({
            content: `⏳ Iniciando la expulsión de **${targetMembers.length}** miembros...`,
            embeds: [],
            components: [],
          });

          let successCount = 0;
          let failCount = 0;
          const kickedMembers = [];

          for (const member of targetMembers) {
            try {
              // Ensure we can still kick them (hierarchy check during execution)
              if (member.roles.highest.position < botMember.roles.highest.position) {
                await member.kick(reason);
                kickedMembers.push(member);
                successCount++;
              } else {
                failCount++;
              }
            } catch (error) {
              failCount++;
            }
          }

          const listText = kickedMembers
            .map((m) => `• **${m.user.username}** (\`${m.id}\`)`)
            .slice(0, 15)
            .join("\n") + (kickedMembers.length > 15 ? `\n*... y ${kickedMembers.length - 15} miembros más*` : "");

          const resultEmbed = new EmbedBuilder()
            .setColor("#008080") // Snorlax Teal
            .setTitle("✅ Proceso de Expulsión Completado")
            .setDescription(`Se procesó la expulsión masiva del rol **${selectedRole.name}**.`)
            .addFields(
              { name: "🎯 Rol objetivo", value: `<@&${selectedRole.id}>`, inline: true },
              { name: "📝 Razón", value: reason, inline: true },
              { name: "\u200B", value: "\u200B", inline: false },
              { name: "👤 Miembros expulsados", value: listText || "*Ninguno*" },
              { name: "\u200B", value: "\u200B", inline: false },
              { name: "📈 Expulsados con éxito", value: `✅ ${successCount}`, inline: true },
              { name: "📉 Errores (sin permisos / salieron)", value: `❌ ${failCount}`, inline: true },
              { name: "👥 Total candidatos", value: `${targetMembers.length}`, inline: true }
            )
            .setFooter({
              text: `Snorlax Bot • Gestión de Moderación`,
              iconURL: interaction.client.user?.displayAvatarURL() || undefined,
            })
            .setTimestamp();

          if (kickedMembers.length === 1) {
            resultEmbed.setThumbnail(kickedMembers[0].user.displayAvatarURL());
          }

          await interaction.editReply({
            content: null,
            embeds: [resultEmbed],
            components: [],
          });
        } else {
          // Cancelled or timeout
          const cancelEmbed = new EmbedBuilder()
            .setColor("#CCCCCC")
            .setTitle("❌ Acción Cancelada")
            .setDescription("La expulsión masiva fue cancelada de forma segura. Ningún miembro fue afectado.")
            .setTimestamp();

          await interaction.editReply({
            embeds: [cancelEmbed],
            components: [disabledRow],
          });
        }
      });
    } catch (error) {
      console.error("❌ Error durante el comando kickbyrole:", error);
      await interaction.editReply("❌ Hubo un error al ejecutar el comando.");
    }
  },
};
