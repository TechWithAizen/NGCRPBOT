# NEW GEN CITY RP — Discord Moderation Bot

Live Discord-to-Roblox moderation bot for **`{!} NEW GEN CITY RP`** (`Universe ID: 10775180451`) using **Roblox Open Cloud v2** (DataStores + Ordered DataStores + MessagingService).

## Commands
- `/globalban <player> <reason>` — Permanent ban (saves to `PunishmentData` + `BanLogs`, kicks live in `<1s`)
- `/serverban <player> <reason>` — Server-only ban on the server the player is currently in (live)
- `/timeban <player> <duration> <reason>` — Timed ban (`30m`, `2h`, `3d`, `1d12h`, `1w`; saves + kicks live)
- `/unban <player> [reason]` — Removes permanent/timeban from DataStores + clears live server bans
- `/comserve <player> <amount> <reason>` — Assigns Community Service (teleports live if online, saves to `CommunityServiceV1` + `/cslogs` if offline)
- `/uncomserve <player> [reason]` — Releases player from Community Service (live + DataStore)
- `/checkplayer <player>` — Inspects a player's current ban and Community Service status

> `<player>` accepts either a **Roblox Username** or **UserId**.

---

## Deploy to GitHub + Railway (No Local Node.js Needed)

### 1. Upload to GitHub
1. Create a **Private** repository on GitHub (e.g. `ngcrp-mod-bot`).
2. Upload all files in this folder (`package.json`, `railway.json`, `.gitignore`, `.env.example`, `README.md`, and the `src/` folder).
   - **Never** upload a `.env` file with real tokens!

### 2. Deploy on Railway
1. Go to [railway.com](https://railway.com) → **New Project → Deploy from GitHub Repo** → pick your `ngcrp-mod-bot` repo.
2. Open your service → go to the **Variables** tab → click **Raw Editor** (or add one by one):
   ```env
   DISCORD_TOKEN=your_discord_bot_token
   DISCORD_CLIENT_ID=your_discord_application_id
   DISCORD_GUILD_ID=your_discord_server_id
   STAFF_ROLE_IDS=role_id_1,role_id_2
   LOG_CHANNEL_ID=your_log_channel_id
   ROBLOX_UNIVERSE_ID=10775180451
   ROBLOX_API_KEY=your_roblox_open_cloud_api_key
   ```
3. Railway will automatically build with `npm install` and run `npm start` (`node src/index.js`).
4. Check the **Deploy Logs** — you should see:
   ```text
   [Discord] Logged in as YourBot#1234
   [Discord] Registered 7 guild slash commands for guild ...
   ```
