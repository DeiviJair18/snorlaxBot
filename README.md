# Snorlax Discord Bot

A clean, modular, and TypeScript‑based Discord bot skeleton using **discord.js v14**.

## Features
- TypeScript project with strict compiler options
- Environment configuration via `dotenv`
- Modular folder layout ready for commands, events, services, etc.
- Graceful startup and shutdown handling

## Getting Started

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Fill in DISCORD_TOKEN, CLIENT_ID, GUILD_ID in .env

# Build and run the bot
npm run dev
```

## Project Structure
```
src/
│
├── commands/          # Slash command definitions
├── events/            # Discord event listeners
├── handlers/          # Higher‑level business logic
├── config/            # Configuration loaders (if needed)
├── services/          # External services (e.g., database, API clients)
├── utils/             # Helper utilities
├── interfaces/        # TypeScript interfaces
├── types/             # Custom type aliases/enums
├── database/          # Database connection & models
├── logs/              # Log files (runtime)
├── assets/            # Static assets (images, etc.)
│
├── client.ts          # Discord client creation & export
├── config.ts          # Centralized config object
├── index.ts           # Entry point – boots the bot
└── types.ts           # Shared type definitions (optional)
```

## Contributing
Feel free to open issues or submit pull requests. The architecture encourages adding new modules without touching core startup code.

## License
MIT
