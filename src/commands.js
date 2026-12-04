import { SlashCommandBuilder } from 'discord.js';
import { ACCESS_GMS_RANKS, GANGS } from './roblox.js';

export const commands = [
  new SlashCommandBuilder()
    .setName('globalban')
    .setDescription('Permanently ban a player from the entire game (live + DataStore).')
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('reason')
        .setDescription('Reason for the permanent ban')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('serverban')
    .setDescription('Ban an online player from their current server only (live).')
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('reason')
        .setDescription('Reason for the server ban')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('timeban')
    .setDescription('Temporarily ban a player (live + DataStore).')
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('duration')
        .setDescription('Duration (e.g. 30m, 2h, 3d, 1d12h, 1w)')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('reason')
        .setDescription('Reason for the temporary ban')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a player from global, time, and server bans (live + DataStore).')
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('reason')
        .setDescription('Optional note/reason for the unban')
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('comserve')
    .setDescription('Send a player to Community Service (live if online, saved if offline).')
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName('amount')
        .setDescription('Amount of Community Service tasks')
        .setMinValue(1)
        .setMaxValue(10000)
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('reason')
        .setDescription('Reason for Community Service')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('uncomserve')
    .setDescription('Release a player from Community Service (live + DataStore).')
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('reason')
        .setDescription('Optional reason for releasing from CS')
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('checkplayer')
    .setDescription('Check a player\'s current ban and Community Service status.')
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('players')
    .setDescription('List all players currently in-game across live servers.')
    .addStringOption((opt) =>
      opt
        .setName('search')
        .setDescription('Optional filter by username, display name, or team')
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('accessgms')
    .setDescription('Give or revoke in-game /gms access for a player (live + DataStore).')
    .addStringOption((opt) =>
      opt
        .setName('action')
        .setDescription('Give or Revoke /gms access')
        .setRequired(true)
        .addChoices(
          { name: 'Give Access', value: 'give' },
          { name: 'Revoke Access', value: 'revoke' }
        )
    )
    .addStringOption((opt) =>
      opt
        .setName('player')
        .setDescription('Roblox username or UserId')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName('gang')
        .setDescription('Select the gang')
        .setRequired(true)
        .addChoices(
          ...GANGS.map((g) => ({
            name: g.name,
            value: String(g.groupId),
          }))
        )
    )
    .addStringOption((opt) =>
      opt
        .setName('rank')
        .setDescription('GMS rank when giving access (default: Godfather)')
        .setRequired(false)
        .addChoices(
          ...ACCESS_GMS_RANKS.map((r) => ({
            name: r,
            value: r,
          }))
        )
    ),
].map((cmd) => cmd.toJSON());
