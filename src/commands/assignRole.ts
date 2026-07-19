import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { Command } from "../interfaces/Command.js";

export const assignRoleCommand: Command = {
  data: new SlashCommandBuilder()
    .setName("assignrole")
    .setDescription("Asigna un rol masivamente a los miembros del servidor.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addRoleOption((option) =>
      option
        .setName("rol")
        .setDescription("El rol que deseas asignar.")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("destino")
        .setDescription("Filtro de miembros que recibirán el rol.")
        .setRequired(true)
        .addChoices(
          { name: "Miembros sin ningún rol", value: "no_role" },
          { name: "Todos los miembros", value: "all" }
        )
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
    const targetFilter = interaction.options.getString("destino", true);

    const botMember = interaction.guild.members.me;
    if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await interaction.reply({
        content: "❌ No tengo permisos suficientes. Requiero el permiso **Gestionar Roles** para realizar esta acción.",
        ephemeral: true,
      });
      return;
    }

    // Check role hierarchy
    if (selectedRole.position >= botMember.roles.highest.position) {
      await interaction.reply({
        content: `❌ No puedo asignar el rol **${selectedRole.name}** porque está por encima o al mismo nivel que mi rol más alto en la jerarquía del servidor. Por favor, sube el rol de **Snorlax** en los ajustes del servidor.`,
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply();

    try {
      const members = await interaction.guild.members.fetch();
      let targetMembers = Array.from(members.values());

      // Filter bots (we don't want to assign user roles to bots usually)
      targetMembers = targetMembers.filter((m) => !m.user.bot);

      if (targetFilter === "no_role") {
        // Cache contains @everyone, so size 1 means no other roles
        targetMembers = targetMembers.filter((m) => m.roles.cache.size === 1);
      } else if (targetFilter === "all") {
        // Only members who don't already have this role
        targetMembers = targetMembers.filter((m) => !m.roles.cache.has(selectedRole.id));
      }

      if (targetMembers.length === 0) {
        await interaction.editReply("No se encontraron miembros que coincidan con el filtro seleccionado.");
        return;
      }

      await interaction.editReply(`⏳ Procesando la asignación del rol **${selectedRole.name}** a **${targetMembers.length}** miembros...`);

      let successCount = 0;
      let failCount = 0;

      for (const member of targetMembers) {
        try {
          await member.roles.add(selectedRole.id);
          successCount++;
        } catch (error) {
          failCount++;
        }
      }

      const filterLabel = targetFilter === "no_role" ? "Miembros sin ningún rol" : "Todos los miembros";

      const embed = new EmbedBuilder()
        .setColor("#008080") // Snorlax Teal
        .setTitle("✅ Asignación Masiva de Rol Completada")
        .setDescription(`Se ha procesado la asignación de rol en el servidor.`)
        .addFields(
          { name: "📌 Rol asignado", value: `<@&${selectedRole.id}>`, inline: true },
          { name: "🎯 Filtro de destino", value: filterLabel, inline: true },
          { name: "\u200B", value: "\u200B", inline: false },
          { name: "📈 Éxitos", value: `✅ ${successCount}`, inline: true },
          { name: "📉 Errores / Omisiones", value: `❌ ${failCount}`, inline: true },
          { name: "👥 Total procesados", value: `${targetMembers.length}`, inline: true }
        )
        .setFooter({
          text: `Snorlax Bot • Gestión de Roles`,
          iconURL: interaction.client.user?.displayAvatarURL() || undefined,
        })
        .setTimestamp();

      await interaction.editReply({
        content: null,
        embeds: [embed],
      });
    } catch (error) {
      console.error("❌ Error durante la asignación masiva de roles:", error);
      await interaction.editReply("❌ Hubo un error inesperado al realizar la asignación.");
    }
  },
};
