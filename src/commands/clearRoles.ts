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

export const clearRolesCommand: Command = {
  data: new SlashCommandBuilder()
    .setName("clearroles")
    .setDescription("Quita roles a los miembros del servidor (excepto administradores y bots).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addRoleOption((option) =>
      option
        .setName("rol")
        .setDescription("El rol específico a remover. Si no se especifica, se removerán TODOS los roles.")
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

    const selectedRole = interaction.options.getRole("rol");

    const botMember = interaction.guild.members.me;
    if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await interaction.reply({
        content: "❌ No tengo permisos suficientes. Requiero el permiso **Gestionar Roles** para realizar esta acción.",
        ephemeral: true,
      });
      return;
    }

    // If a specific role is selected, check hierarchy
    if (selectedRole && selectedRole.position >= botMember.roles.highest.position) {
      await interaction.reply({
        content: `❌ No puedo remover el rol **${selectedRole.name}** porque está por encima o al mismo nivel que mi rol más alto en la jerarquía. Por favor, sube el rol de **Snorlax** en los ajustes del servidor.`,
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const members = await interaction.guild.members.fetch();
      
      // Filter out: Bots, Guild Owner, and any Administrator
      const targetMembers = Array.from(members.values()).filter(
        (m) =>
          !m.user.bot &&
          m.id !== interaction.guild!.ownerId &&
          !m.permissions.has(PermissionFlagsBits.Administrator)
      );

      let membersToClean = [];

      if (selectedRole) {
        // Members who actually have the selected role
        membersToClean = targetMembers.filter((m) => m.roles.cache.has(selectedRole.id));
      } else {
        // Members who have at least one custom role (size > 1 because of @everyone)
        membersToClean = targetMembers.filter((m) => m.roles.cache.size > 1);
      }

      if (membersToClean.length === 0) {
        const noMembersMsg = selectedRole
          ? `No se encontraron miembros (no administradores) que tengan el rol **${selectedRole.name}**.`
          : "No se encontraron miembros (no administradores) que tengan roles asignados para limpiar.";
        await interaction.editReply(noMembersMsg);
        return;
      }

      // Confirmation Embed
      const confirmEmbed = new EmbedBuilder()
        .setColor("#D90429") // Alert Red
        .setTitle("⚠️ Confirmación de Seguridad — Limpieza de Roles")
        .setDescription(
          selectedRole
            ? `Estás a punto de **remover el rol** <@&${selectedRole.id}> a **${membersToClean.length}** miembros.\n\n`
            : `Estás a punto de **quitar TODOS los roles** a **${membersToClean.length}** miembros en el servidor.\n\n`
        )
        .addFields(
          { name: "🔒 Exclusiones automáticas", value: "• Todos los Bots 🤖\n• Creador del servidor 👑\n• Miembros Administradores 🛡️" }
        )
        .setFooter({ text: "Snorlax Bot • Seguridad" })
        .setTimestamp();

      const buttonsRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_clear")
          .setLabel(selectedRole ? "⚠️ Sí, remover rol" : "⚠️ Sí, limpiar todos los roles")
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId("cancel_clear")
          .setLabel("Cancelar")
          .setStyle(ButtonStyle.Secondary)
      );

      const response = await interaction.editReply({
        embeds: [confirmEmbed],
        components: [buttonsRow],
      });

      const collector = response.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 30000, // 30 seconds
      });

      collector.on("collect", async (i) => {
        if (i.user.id !== interaction.user.id) {
          await i.reply({
            content: "❌ No estás autorizado para responder a esta confirmación.",
            ephemeral: true,
          });
          return;
        }

        collector.stop(i.customId);
      });

      collector.on("end", async (_, reasonCode) => {
        const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId("confirm_clear")
            .setLabel("Limpiar")
            .setStyle(ButtonStyle.Danger)
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId("cancel_clear")
            .setLabel("Cancelado")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true)
        );

        if (reasonCode === "confirm_clear") {
          const actionMsg = selectedRole
            ? `Removiendo el rol ${selectedRole.name} a **${membersToClean.length}** miembros...`
            : `Limpiando todos los roles de **${membersToClean.length}** miembros...`;

          await interaction.editReply({
            content: `⏳ ${actionMsg}`,
            embeds: [],
            components: [],
          });

          let successCount = 0;
          let failCount = 0;

          for (const member of membersToClean) {
            try {
              if (selectedRole) {
                // Remove only the selected role
                if (botMember.roles.highest.position > selectedRole.position) {
                  await member.roles.remove(selectedRole.id);
                  successCount++;
                } else {
                  failCount++;
                }
              } else {
                // Remove all custom roles
                const removableRoles = member.roles.cache.filter(
                  (role) => role.id !== interaction.guild!.id && !role.managed
                );

                if (removableRoles.size > 0) {
                  if (botMember.roles.highest.position > member.roles.highest.position) {
                    await member.roles.remove(removableRoles);
                    successCount++;
                  } else {
                    failCount++;
                  }
                } else {
                  successCount++;
                }
              }
            } catch (error) {
              failCount++;
            }
          }

          const resultEmbed = new EmbedBuilder()
            .setColor("#008080") // Snorlax Teal
            .setTitle("✅ Operación de Roles Completada")
            .setDescription(
              selectedRole
                ? `Se ha procesado la remoción masiva del rol **${selectedRole.name}**.`
                : `Se ha procesado la remoción masiva de TODOS los roles.`
            )
            .addFields(
              { name: "📈 Procesados con éxito", value: `✅ ${successCount}`, inline: true },
              { name: "📉 Errores (jerarquía / permisos)", value: `❌ ${failCount}`, inline: true },
              { name: "👥 Total miembros afectados", value: `${membersToClean.length}`, inline: true }
            )
            .setFooter({
              text: `Snorlax Bot • Gestión de Roles`,
              iconURL: interaction.client.user?.displayAvatarURL() || undefined,
            })
            .setTimestamp();

          await interaction.editReply({
            content: null,
            embeds: [resultEmbed],
            components: [],
          });
        } else {
          const cancelEmbed = new EmbedBuilder()
            .setColor("#CCCCCC")
            .setTitle("❌ Acción Cancelada")
            .setDescription("La remoción de roles fue cancelada de forma segura. Ningún miembro fue modificado.")
            .setTimestamp();

          await interaction.editReply({
            embeds: [cancelEmbed],
            components: [disabledRow],
          });
        }
      });
    } catch (error) {
      console.error("❌ Error en el comando clearroles:", error);
      await interaction.editReply("❌ Hubo un error al ejecutar el comando.");
    }
  },
};
