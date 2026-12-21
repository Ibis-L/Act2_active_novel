"""Local in-process FastAPI + WebSocket benchmark for measuring p50/p95 latency and throughput."""

from __future__ import annotations

import math
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from fastapi.testclient import TestClient
from app.main import create_app


def percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, math.ceil((pct / 100.0) * len(sorted_vals)) - 1)
    return sorted_vals[idx]


def main() -> None:
    app = create_app()
    http_latencies_ms: list[float] = []
    ws_latencies_ms: list[float] = []
    errors = 0
    total_matches = 25

    t_start = time.perf_counter()
    with TestClient(app) as client:
        for i in range(total_matches):
            # 1. Create match
            t0 = time.perf_counter()
            r1 = client.post(
                "/api/matches",
                json={"player_name": f"Prince_{i}", "solo_ai_opponent": True},
            )
            http_latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            if r1.status_code != 200:
                errors += 1
                continue
            d1 = r1.json()
            mid, tok = d1["match_id"], d1["token"]

            # 2. Draft 5 cards
            picks = [
                c["id"]
                for c in (
                    d1["state"]["player"]["profile"]["draft_round_1"][:3]
                    + d1["state"]["player"]["profile"]["draft_round_2"][:2]
                )
            ]
            t0 = time.perf_counter()
            rd = client.post(
                f"/api/matches/{mid}/draft",
                json={"selected_card_ids": picks},
                headers={"X-Player-Token": tok},
            )
            http_latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            if rd.status_code != 200:
                errors += 1
                continue

            # 3. Start match
            t0 = time.perf_counter()
            rs = client.post(f"/api/matches/{mid}/start", headers={"X-Player-Token": tok})
            http_latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            if rs.status_code != 200:
                errors += 1
                continue

            # 4. WebSocket connect, auth, move_location
            t0 = time.perf_counter()
            with client.websocket_connect(f"/ws/{mid}") as ws:
                ws.send_json({"type": "auth", "token": tok})
                snap = ws.receive_json()
                assert snap["type"] == "state_snapshot"
                ws.send_json({"type": "move_location", "location": "war_council"})
                loc = ws.receive_json()
                assert loc["type"] == "location_changed"
            ws_latencies_ms.append((time.perf_counter() - t0) * 1000.0)

    total_sec = time.perf_counter() - t_start
    http_sorted = sorted(http_latencies_ms)
    ws_sorted = sorted(ws_latencies_ms)
    print(f"Matches tested: {total_matches} | Total time: {total_sec:.2f}s | Errors: {errors}")
    print(
        f"HTTP p50: {statistics.median(http_sorted):.2f} ms | "
        f"HTTP p95: {percentile(http_sorted, 95):.2f} ms"
    )
    print(
        f"WS handshake+move p50: {statistics.median(ws_sorted):.2f} ms | "
        f"WS p95: {percentile(ws_sorted, 95):.2f} ms"
    )


if __name__ == "__main__":
    main()
