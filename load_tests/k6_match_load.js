import http from "k6/http";
import ws from "k6/ws";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "15s", target: 25 },
    { duration: "30s", target: 50 },
    { duration: "15s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

const BASE_HTTP = __ENV.BASE_URL || "http://127.0.0.1:8000";
const BASE_WS = BASE_HTTP.replace(/^http/, "ws");

export default function () {
  // 1. Create Solo Match
  const createRes = http.post(
    `${BASE_HTTP}/api/matches`,
    JSON.stringify({ player_name: `Prince_${__VU}`, solo_ai_opponent: true }),
    { headers: { "Content-Type": "application/json" } }
  );
  check(createRes, { "match created": (r) => r.status === 200 });
  if (createRes.status !== 200) return;

  const data = createRes.json();
  const matchId = data.match_id;
  const token = data.token;
  const r1 = data.state.player.profile.draft_round_1.slice(0, 3).map((c) => c.id);
  const r2 = data.state.player.profile.draft_round_2.slice(0, 2).map((c) => c.id);

  // 2. Submit 5 Legacy Cards
  const draftRes = http.post(
    `${BASE_HTTP}/api/matches/${matchId}/draft`,
    JSON.stringify({ selected_card_ids: [...r1, ...r2] }),
    { headers: { "Content-Type": "application/json", "X-Player-Token": token } }
  );
  check(draftRes, { "draft submitted": (r) => r.status === 200 });

  // 3. Start Match
  const startRes = http.post(`${BASE_HTTP}/api/matches/${matchId}/start`, null, {
    headers: { "X-Player-Token": token },
  });
  check(startRes, { "match started": (r) => r.status === 200 });

  // 4. WebSocket connect, first-frame auth, move to War Council, and address Aldric
  const wsUrl = `${BASE_WS}/ws/${matchId}`;
  ws.connect(wsUrl, {}, function (socket) {
    socket.on("open", () => {
      socket.send(JSON.stringify({ type: "auth", token: token }));
      socket.send(JSON.stringify({ type: "move_location", location: "war_council" }));
      socket.send(
        JSON.stringify({
          type: "player_message",
          match_id: matchId,
          npc_id: "aldric",
          message_id: `k6_${__VU}_${__ITER}`,
          text: "I pledge disciplined administration and balanced royal budgets.",
        })
      );
      socket.setTimeout(() => socket.close(), 1200);
    });
  });

  sleep(0.5);
}
