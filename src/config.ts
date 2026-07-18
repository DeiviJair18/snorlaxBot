import * as dotenv from "dotenv";

dotenv.config();

export interface BotConfig {
  token: string;
  clientId: string;
  guildId: string;
}

export const config: BotConfig = {
  token: process.env.DISCORD_TOKEN ?? "",
  clientId: process.env.CLIENT_ID ?? "",
  guildId: process.env.GUILD_ID ?? "",
};
