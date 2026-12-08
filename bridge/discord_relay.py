#!/usr/bin/env python3
"""Discord inbound relay — standalone companion bot (NOT part of bridge.py).

Discord has no HTTP webhook for regular guild/DM messages; bots must hold a
Gateway (websocket) connection. This tiny bot does exactly that and forwards
every message it can see to the ARST app, which stores it in the unified
inbox and fires your automation rules. Replies are sent by the app itself
through the official Discord connector (Bot token you added to the channel).

Setup:
  1. pip install discord.py
  2. In the ARST panel create a Discord channel with a Bot token (Developer Portal)
     and set Mode = Bridge, bridge_token = any random secret string.
  3. Run:
       DISCORD_BOT_TOKEN=<your bot token> \
       ARST_RELAY_URL=http://127.0.0.1:8080 \
       ARST_RELAY_TOKEN=<the same bridge_token> \
       python3 bridge/discord_relay.py

Env vars:
  DISCORD_BOT_TOKEN   (required) bot token from discord.com/developers
  ARST_RELAY_URL      base URL of the app (default http://127.0.0.1:8080)
  ARST_RELAY_TOKEN    must equal the channel's decrypted bridge_token (required)
  DISCORD_RELAY_GUILDS=1  also relay guild messages (default: DMs + mentions only)

Inline buttons sent by ARST (via the Discord connector's Bot token) with a
callback payload are answered here: clicks arrive as `kind: "callback"` relay
messages so automations can match on the custom_id.
"""
from __future__ import annotations

import os
import sys

try:
    import discord
    import httpx
except ImportError:
    sys.exit("pip install discord.py httpx first (see header comment)")

BOT_TOKEN = os.environ.get("DISCORD_BOT_TOKEN", "").strip()
RELAY_URL = os.environ.get("ARST_RELAY_URL", "http://127.0.0.1:8080").rstrip("/")
RELAY_TOKEN = os.environ.get("ARST_RELAY_TOKEN", "").strip()
RELAY_GUILDS = os.environ.get("DISCORD_RELAY_GUILDS", "").strip() == "1"

if not BOT_TOKEN or not RELAY_TOKEN:
    sys.exit("DISCORD_BOT_TOKEN and ARST_RELAY_TOKEN are required (see header comment)")


async def _relay(payload: dict) -> None:
    try:
        async with httpx.AsyncClient(timeout=10) as http:
            r = await http.post(f"{RELAY_URL}/api/webhooks/relay/{RELAY_TOKEN}", json=payload)
            if r.status_code >= 400:
                print(f"[discord-relay] relay HTTP {r.status_code}: {r.text[:200]}", flush=True)
    except Exception as exc:  # keep the gateway connection alive on relay errors
        print(f"[discord-relay] relay error: {exc}", flush=True)

intents = discord.Intents.default()
intents.message_content = True  # enable in the Developer Portal → Bot → Privileged Intents
intents.dm_messages = True

client = discord.Client(intents=intents)


@client.event
async def on_ready():
    print(f"[discord-relay] online as {client.user} — forwarding to {RELAY_URL}", flush=True)


@client.event
async def on_message(message: discord.Message):
    if message.author.bot:
        return  # never relay ourselves or other bots
    is_dm = isinstance(message.channel, discord.DMChannel)
    mentioned = client.user in message.mentions
    if not is_dm and not mentioned and not RELAY_GUILDS:
        return  # default: DMs + direct mentions; set DISCORD_RELAY_GUILDS=1 for everything
    payload = {
        "platform": "discord",
        "from": str(message.channel.id),
        "text": message.content,
        "author": str(message.author),
    }
    await _relay(payload)


@client.event
async def on_interaction(interaction: discord.Interaction):
    """Button clicks on ARST-sent messages → relay as kind=callback."""
    if interaction.type != discord.InteractionType.component:
        return
    if interaction.user.bot:
        return
    custom_id = getattr(interaction, "data", {}).get("custom_id") if isinstance(interaction.data, dict) else None
    if not custom_id:
        return
    if interaction.message and interaction.message.channel:
        from_id = str(interaction.message.channel.id)
    else:
        from_id = str(interaction.user.id)
    await _relay({
        "platform": "discord",
        "from": from_id,
        "text": str(custom_id),
        "author": str(interaction.user),
        "kind": "callback",
    })
    try:
        await interaction.response.send_message("✓", ephemeral=True)
    except Exception:
        pass


if __name__ == "__main__":
    client.run(BOT_TOKEN)
