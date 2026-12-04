import 'dotenv/config';
import {
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
} from 'discord.js';
import { commands } from './commands.js';
import { formatDuration, parseDuration } from './duration.js';
import {
  accessGms,
  checkPlayerStatus,
  comserve,
  getLivePlayers,
  globalBan,
  resolveRobloxUser,
  serverBan,
  timeBan,
  unban,
  uncomserve,
} from './roblox.js';

const DISCORD_TOKEN = process.env.DISCORD_TOKEN?.trim();
const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID?.trim();
const DISCORD_GUILD_ID = process.env.DISCORD_GUILD_ID?.trim();
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID?.trim();
const STAFF_ROLE_IDS = (process.env.STAFF_ROLE_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID) {
  console.error('Missing DISCORD_TOKEN or DISCORD_CLIENT_ID in environment variables.');
  process.exit(1);
}

function isAuthorizedStaff(interaction) {
  const member = interaction.member;
  if (!member) return false;

  if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  if (STAFF_ROLE_IDS.length === 0) {
    return false;
  }

  const memberRoles = member.roles;
  if (Array.isArray(memberRoles)) {
    return STAFF_ROLE_IDS.some((id) => memberRoles.includes(id));
  }
  if (memberRoles?.cache) {
    return STAFF_ROLE_IDS.some((id) => memberRoles.cache.has(id));
  }
  return false;
}

function getStaffLabel(interaction) {
  const name = interaction.member?.displayName || interaction.user.username;
  return `${name} (Discord)`;
}

function buildEmbed({ title, color, target, staffInteraction, fields = [], delivery }) {
  const profileUrl = `https://www.roblox.com/users/${target.userId}/profile`;
  const embed = new EmbedBuilder()
    .setTitle(title)
    .setColor(color)
    .addFields(
      {
        name: 'Player',
        value: `[${target.displayName} (@${target.username})](${profileUrl})\nUserId: \`${target.userId}\``,
        inline: true,
      },
      {
        name: 'Staff',
        value: `<@${staffInteraction.user.id}>\n(\`${staffInteraction.user.tag}\`)`,
        inline: true,
      },
      ...fields
    )
    .setFooter({
      text: delivery
        ? `NEW GEN CITY RP • Live Sync: ${delivery}`
        : 'NEW GEN CITY RP • Moderation Bot',
    })
    .setTimestamp();

  return embed;
}

async function sendModLog(client, embed) {
  if (!LOG_CHANNEL_ID) return;
  try {
    const channel = await client.channels.fetch(LOG_CHANNEL_ID);
    if (channel && channel.isTextBased()) {
      await channel.send({ embeds: [embed] });
    }
  } catch (err) {
    console.warn(`[LogChannel] Failed to send log: ${err.message}`);
  }
}

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);
  if (DISCORD_GUILD_ID) {
    await rest.put(Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID), {
      body: commands,
    });
    console.log(`[Discord] Registered ${commands.length} guild slash commands for guild ${DISCORD_GUILD_ID}.`);
  } else {
    await rest.put(Routes.applicationCommands(DISCORD_CLIENT_ID), {
      body: commands,
    });
    console.log(`[Discord] Registered ${commands.length} global slash commands.`);
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[Discord] Logged in as ${readyClient.user.tag}`);
  try {
    await registerCommands();
  } catch (err) {
    console.error('[Discord] Failed to register slash commands:', err);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (!isAuthorizedStaff(interaction)) {
    await interaction.reply({
      content: 'You do not have permission to use moderation commands.',
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply();

  try {
    const cmd = interaction.commandName;

    if (cmd === 'players') {
      const searchRaw = (interaction.options.getString('search') || '').trim().toLowerCase();
      const { servers, serverCount, totalPlayers } = await getLivePlayers();

      const embed = new EmbedBuilder()
        .setTitle('Live In-Game Players')
        .setColor(0x3498db)
        .setFooter({ text: 'NEW GEN CITY RP • Updates every ~20s & on join/leave' })
        .setTimestamp();

      if (serverCount === 0) {
        embed.setDescription(
          'No active live servers reporting right now.\n*(Make sure the latest Studio changes are published to Roblox and at least 1 server is running.)*'
        );
        await interaction.editReply({ embeds: [embed] });
        return;
      }

      let matchedTotal = 0;
      const fields = [];

      servers.forEach((srv, idx) => {
        const filtered = searchRaw
          ? srv.players.filter((p) => {
              const name = String(p.name || '').toLowerCase();
              const disp = String(p.displayName || '').toLowerCase();
              const team = String(p.team || '').toLowerCase();
              const uid = String(p.userId || '');
              return (
                name.includes(searchRaw) ||
                disp.includes(searchRaw) ||
                team.includes(searchRaw) ||
                uid.includes(searchRaw)
              );
            })
          : srv.players;

        matchedTotal += filtered.length;
        if (searchRaw && filtered.length === 0) return;

        const shortId = srv.serverId.length > 8 ? srv.serverId.slice(0, 8) : srv.serverId;
        const lines = filtered.map((p) => {
          const disp = p.displayName && p.displayName !== p.name ? `${p.displayName} (@${p.name})` : p.name;
          const teamTag = p.team && p.team !== 'None' ? ` • \`${p.team}\`` : '';
          return `• **${disp}** (\`${p.userId}\`)${teamTag}`;
        });

        let value = lines.length > 0 ? lines.join('\n') : '*No players*';
        if (value.length > 1000) {
          const shown = [];
          let len = 0;
          for (const line of lines) {
            if (len + line.length + 1 > 940) break;
            shown.push(line);
            len += line.length + 1;
          }
          value = `${shown.join('\n')}\n*...and ${lines.length - shown.length} more*`;
        }

        fields.push({
          name: `Server #${idx + 1} (\`${shortId}\`) — ${srv.players.length}/${srv.maxPlayers || '?'}`,
          value,
          inline: false,
        });
      });

      embed.setDescription(
        searchRaw
          ? `Found **${matchedTotal}** player(s) matching \`${searchRaw}\` across **${serverCount}** live server(s) (**${totalPlayers}** total online).`
          : `**${totalPlayers}** player(s) online across **${serverCount}** live server(s).`
      );

      if (fields.length > 0) {
        embed.addFields(fields.slice(0, 20));
      } else if (searchRaw) {
        embed.addFields({ name: 'Results', value: `No online players matched \`${searchRaw}\`.`, inline: false });
      }

      await interaction.editReply({ embeds: [embed] });
      return;
    }

    const playerInput = interaction.options.getString('player', true);
    const target = await resolveRobloxUser(playerInput);
    const staff = getStaffLabel(interaction);

    if (cmd === 'accessgms') {
      const subAction = interaction.options.getString('action', true);
      const groupId = Number(interaction.options.getString('gang', true));
      const rank = interaction.options.getString('rank') || 'Godfather';

      const { delivery, gang, rank: appliedRank } = await accessGms({
        subAction,
        userId: target.userId,
        username: target.username,
        displayName: target.displayName,
        groupId,
        rank,
        staff,
      });

      const isGive = subAction === 'give';
      const embed = buildEmbed({
        title: isGive ? 'GMS Access Granted' : 'GMS Access Revoked',
        color: isGive ? 0x2ecc71 : 0xe67e22,
        target,
        staffInteraction: interaction,
        delivery,
        fields: [
          { name: 'Gang', value: `${gang.name} (\`${gang.groupId}\`)`, inline: true },
          { name: 'Assigned Rank', value: `\`${appliedRank}\``, inline: true },
          {
            name: 'Reminder',
            value: isGive
              ? 'Player must also be a member of the Roblox group to open `/gms` in-game.'
              : 'Player\'s `/gms` access was removed and their gang rank was reset to `Member`.',
            inline: false,
          },
        ],
      });

      await interaction.editReply({ embeds: [embed] });
      await sendModLog(client, embed);
      return;
    }

    if (cmd === 'globalban') {
      const reason = interaction.options.getString('reason', true);
      const { delivery } = await globalBan({
        userId: target.userId,
        username: target.username,
        reason,
        staff,
      });

      const embed = buildEmbed({
        title: 'Global Ban Issued',
        color: 0xe74c3c,
        target,
        staffInteraction: interaction,
        delivery,
        fields: [{ name: 'Reason', value: reason, inline: false }],
      });

      await interaction.editReply({ embeds: [embed] });
      await sendModLog(client, embed);
      return;
    }

    if (cmd === 'serverban') {
      const reason = interaction.options.getString('reason', true);
      const { delivery } = await serverBan({
        userId: target.userId,
        username: target.username,
        reason,
        staff,
      });

      const embed = buildEmbed({
        title: 'Server Ban Issued',
        color: 0xe67e22,
        target,
        staffInteraction: interaction,
        delivery,
        fields: [
          { name: 'Reason', value: reason, inline: false },
          {
            name: 'Note',
            value: 'Applies to the server the player is currently in (not permanent).',
            inline: false,
          },
        ],
      });

      await interaction.editReply({ embeds: [embed] });
      await sendModLog(client, embed);
      return;
    }

    if (cmd === 'timeban') {
      const durationRaw = interaction.options.getString('duration', true);
      const reason = interaction.options.getString('reason', true);
      const seconds = parseDuration(durationRaw);
      if (!seconds) {
        await interaction.editReply({
          content: 'Invalid duration format. Examples: `30m`, `2h`, `3d`, `1d12h`, `1w`.',
        });
        return;
      }

      const { delivery, expiresAt } = await timeBan({
        userId: target.userId,
        username: target.username,
        durationSeconds: seconds,
        reason,
        staff,
      });

      const embed = buildEmbed({
        title: 'Temporary Ban Issued',
        color: 0xf39c12,
        target,
        staffInteraction: interaction,
        delivery,
        fields: [
          {
            name: 'Duration',
            value: `${formatDuration(seconds)} (expires <t:${expiresAt}:R>)`,
            inline: true,
          },
          { name: 'Reason', value: reason, inline: false },
        ],
      });

      await interaction.editReply({ embeds: [embed] });
      await sendModLog(client, embed);
      return;
    }

    if (cmd === 'unban') {
      const reason = interaction.options.getString('reason') || 'No reason provided';
      const { delivery } = await unban({
        userId: target.userId,
        username: target.username,
        staff,
      });

      const embed = buildEmbed({
        title: 'Player Unbanned',
        color: 0x2ecc71,
        target,
        staffInteraction: interaction,
        delivery,
        fields: [{ name: 'Note', value: reason, inline: false }],
      });

      await interaction.editReply({ embeds: [embed] });
      await sendModLog(client, embed);
      return;
    }

    if (cmd === 'comserve') {
      const amount = interaction.options.getInteger('amount', true);
      const reason = interaction.options.getString('reason', true);
      const { delivery } = await comserve({
        userId: target.userId,
        username: target.username,
        amount,
        reason,
        staff,
      });

      const embed = buildEmbed({
        title: 'Community Service Issued',
        color: 0x9b59b6,
        target,
        staffInteraction: interaction,
        delivery,
        fields: [
          { name: 'CS Amount', value: `\`${amount}\` tasks`, inline: true },
          { name: 'Reason', value: reason, inline: false },
        ],
      });

      await interaction.editReply({ embeds: [embed] });
      await sendModLog(client, embed);
      return;
    }

    if (cmd === 'uncomserve') {
      const reason = interaction.options.getString('reason') || 'Released by staff';
      const { delivery } = await uncomserve({
        userId: target.userId,
        username: target.username,
        staff,
      });

      const embed = buildEmbed({
        title: 'Community Service Removed',
        color: 0x1abc9c,
        target,
        staffInteraction: interaction,
        delivery,
        fields: [{ name: 'Note', value: reason, inline: false }],
      });

      await interaction.editReply({ embeds: [embed] });
      await sendModLog(client, embed);
      return;
    }

    if (cmd === 'checkplayer') {
      const { punishment, cs } = await checkPlayerStatus(target.userId);
      const now = Math.floor(Date.now() / 1000);

      let banText = 'Not banned';
      if (punishment?.IsPlayerBanned) {
        const exp = Number(punishment.BanExpiresAt);
        if (exp && exp <= now) {
          banText = 'Expired timeban (will auto-unban on join)';
        } else if (exp) {
          banText = `**Timebanned** (expires <t:${exp}:R>)\nReason: ${punishment.BanReason || 'None'}\nBy: ${punishment.NameOfPersonWhoBanned || 'Unknown'}`;
        } else {
          banText = `**Permanently Banned**\nReason: ${punishment.BanReason || 'None'}\nBy: ${punishment.NameOfPersonWhoBanned || 'Unknown'}`;
        }
      }

      const csLeft = Number(cs?.CS) || 0;
      const csMax = Number(cs?.CSMax) || csLeft;
      const csText =
        csLeft > 0
          ? `**${csLeft} / ${csMax} CS remaining**\nReason: ${cs?.Reason || 'None'}\nBy: ${cs?.Admin || 'Unknown'}`
          : 'No active Community Service';

      const embed = buildEmbed({
        title: 'Player Moderation Status',
        color: 0x3498db,
        target,
        staffInteraction: interaction,
        fields: [
          { name: 'Ban Status', value: banText, inline: false },
          { name: 'Community Service', value: csText, inline: false },
        ],
      });

      await interaction.editReply({ embeds: [embed] });
      return;
    }
  } catch (err) {
    console.error(`[CommandError] /${interaction.commandName}:`, err);
    await interaction.editReply({
      content: `Action failed: ${err.message}`,
    });
  }
});

client.login(DISCORD_TOKEN);
