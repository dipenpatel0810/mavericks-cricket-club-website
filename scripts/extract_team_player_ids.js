#!/usr/bin/env node
//
// Extract all player IDs for a CricClubs team from a team page URL.
//
// Usage:
//   node scripts/extract_team_player_ids.js --url "https://cricclubs.com/MillenniumTwenty20/viewTeam.do?teamId=377&clubId=21827"
//
// Options:
//   --url <url>        CricClubs team page URL (required)
//   --output <path>    Output JSON path. Default: data/team-player-ids.json
//

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_APP_VERSION = "4.0.536";
const API_BASE = "https://core-prod-origin.cricclubs.com/core";
const RESOURCE_BASE = "https://cricclubs.com";
const PUBLIC_KEY =
  "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCNokj65NYc9LdYZshBi6I1BUVu8NdhcafSkzSugFVwUydw7t2DPaZcewxkko3G2R/0OS8s7ceSV/p4zljtgCNtls5A6TT2Ehsoxhqh6PHRRuK4gvhPn8gYtBXjQHkj0VWkr9VoPdEt3NQIr0MkBmwAgt5YkTCV1EZPOAnsLSnQrwIDAQAB";

const publicKey = crypto.createPublicKey({
  key: Buffer.from(PUBLIC_KEY, "base64"),
  format: "der",
  type: "spki",
});

const args = parseArgs(process.argv.slice(2));

if (!args.url) {
  console.error('Error: --url is required.');
  console.error('Usage: node scripts/extract_team_player_ids.js --url "https://cricclubs.com/MillenniumTwenty20/viewTeam.do?teamId=377&clubId=21827"');
  process.exit(1);
}

// Parse clubId and teamId out of the provided URL
const teamUrl = new URL(args.url);
const clubId = teamUrl.searchParams.get("clubId");
const teamId = teamUrl.searchParams.get("teamId");

if (!clubId || !teamId) {
  console.error("Could not find clubId and teamId in the URL.");
  console.error("Expected format: ...viewTeam.do?teamId=377&clubId=21827");
  process.exit(1);
}

const appVersion = String(args.appVersion ?? DEFAULT_APP_VERSION);
const outputPath = path.resolve(process.cwd(), args.output ?? "data/team-player-ids.json");

main().catch((err) => {
  console.error(err.stack || err.message);
  process.exitCode = 1;
});

async function main() {
  console.log(`Fetching roster for team ${teamId} in club ${clubId}...`);

  const roster = await apiGet("/team/getTeamPlayers", { clubId, teamId });
  const players = roster.data?.teamPlayers ?? [];

  if (players.length === 0) {
    console.warn("No players found. The team may be empty or the IDs may be wrong.");
  }

  const playerList = players.map((p) => ({
    playerId: p.playerID,
    name: [p.firstName, p.lastName].filter(Boolean).join(" ").trim(),
    profileUrl: `${RESOURCE_BASE}/viewPlayer.do?playerId=${p.playerID}&clubId=${clubId}`,
  }));

  const output = {
    extractedAt: new Date().toISOString(),
    source: args.url,
    clubId: Number(clubId),
    teamId: Number(teamId),
    total: playerList.length,
    // Plain array of IDs — ready to paste into extract_cricclubs_player.js
    playerIds: playerList.map((p) => p.playerId),
    // Full list with names for reference
    players: playerList,
  };

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`);

  console.log(`\nFound ${playerList.length} player(s):\n`);
  playerList.forEach((p) => console.log(`  ${p.playerId}  ${p.name}`));
  console.log(`\nWrote to ${outputPath}`);
  console.log(`\nPaste this into PLAYER_IDS in extract_cricclubs_player.js:`);
  console.log(`  [${playerList.map((p) => p.playerId).join(", ")}]`);
}

// ── HTTP ──────────────────────────────────────────────────────────────────────

function buildUrl(endpoint, params = {}) {
  const url = new URL(`${API_BASE}${endpoint}`);
  url.searchParams.set("v", appVersion);
  url.searchParams.set("X-Auth-Token", args.authToken ?? "null");
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

async function apiGet(endpoint, params = {}, attempt = 0) {
  const response = await fetch(buildUrl(endpoint, params), {
    headers: {
      "Content-Type": "application/json",
      Origin: "https://app.cricclubs.com",
      Referer: "https://app.cricclubs.com/",
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36",
      "x-content-token": contentToken(attempt === 0 ? "core" : "core-rt"),
    },
  });

  const body = await response.text();
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    throw new Error(`Non-JSON response from ${endpoint}: ${body.slice(0, 200)}`);
  }

  if ((response.status === 406 || json.errorCode === "SEC001") && attempt < 1) {
    await sleep(300);
    return apiGet(endpoint, params, attempt + 1);
  }

  if (!response.ok || json.responseState === false) {
    const message = json.errorMessage || json.error || response.statusText;
    throw new Error(`${endpoint} failed: ${message}`);
  }

  return json;
}

function contentToken(prefix) {
  return crypto
    .publicEncrypt(
      { key: publicKey, padding: crypto.constants.RSA_PKCS1_PADDING },
      Buffer.from(`${prefix}-${Date.now()}`),
    )
    .toString("base64");
}

// ── Utilities ──────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs(rawArgs) {
  const parsed = {};
  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    if (!arg.startsWith("--")) continue;
    const [key, inlineValue] = arg.slice(2).split("=");
    const camelKey = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (inlineValue !== undefined) {
      parsed[camelKey] = inlineValue;
    } else if (rawArgs[i + 1] && !rawArgs[i + 1].startsWith("--")) {
      parsed[camelKey] = rawArgs[i + 1];
      i++;
    } else {
      parsed[camelKey] = true;
    }
  }
  return parsed;
}
