"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { LocationId, NPCPresent, NpcId } from "@/types/game";

export interface RivalPresenceState {
  display_name: string;
  location: LocationId;
  x: number;
  y: number;
}

interface DoorDef {
  target: LocationId;
  label: string;
  x: number;
  y: number;
  side: "north" | "south" | "west" | "east";
}

const ROOM_DOORS: Record<LocationId, DoorDef[]> = {
  throne_room: [
    { target: "war_council", label: "War Council", x: 24, y: 315, side: "west" },
    { target: "royal_archives", label: "Royal Archives", x: 936, y: 315, side: "east" },
    { target: "royal_gardens", label: "Royal Gardens", x: 480, y: 510, side: "south" },
  ],
  war_council: [
    { target: "throne_room", label: "Throne Room", x: 936, y: 315, side: "east" },
    { target: "royal_gardens", label: "Royal Gardens", x: 480, y: 122, side: "north" },
    { target: "royal_archives", label: "Royal Archives", x: 480, y: 510, side: "south" },
  ],
  royal_archives: [
    { target: "throne_room", label: "Throne Room", x: 24, y: 315, side: "west" },
    { target: "royal_gardens", label: "Royal Gardens", x: 480, y: 122, side: "north" },
    { target: "war_council", label: "War Council", x: 480, y: 510, side: "south" },
  ],
  royal_gardens: [
    { target: "throne_room", label: "Throne Room", x: 480, y: 510, side: "south" },
    { target: "war_council", label: "War Council", x: 24, y: 315, side: "west" },
    { target: "royal_archives", label: "Royal Archives", x: 936, y: 315, side: "east" },
  ],
};

const NPC_STYLE: Record<
  NpcId,
  { cloak: string; tunic: string; hair: string; trim: string; hat?: string }
> = {
  aldric: { cloak: "#3b2d54", tunic: "#251b38", hair: "#cbd5e1", trim: "#d4af37", hat: "circlet" },
  darius: { cloak: "#7f1d1d", tunic: "#475569", hair: "#27272a", trim: "#94a3b8", hat: "helm" },
  cassian: { cloak: "#14532d", tunic: "#0f3620", hair: "#78350f", trim: "#f5d77f" },
  isolde: { cloak: "#1e3a8a", tunic: "#172554", hair: "#451a03", trim: "#e5c158", hat: "tiara" },
  seraphina: { cloak: "#3b0764", tunic: "#1f0836", hair: "#09090b", trim: "#c084fc", hat: "hood" },
  elowen: { cloak: "#e7e5e4", tunic: "#d6d3d1", hair: "#eab308", trim: "#d4af37", hat: "veil" },
  rowan: { cloak: "#475569", tunic: "#334155", hair: "#78350f", trim: "#38bdf8", hat: "helm" },
};

interface Props {
  location: LocationId;
  npcsHere: NPCPresent[];
  selectedNpcId: NpcId | null;
  rival: RivalPresenceState | null;
  onSelectNpc: (id: NpcId) => void;
  onEnterDoor: (target: LocationId) => void;
  onWalk?: (x: number, y: number) => void;
}

export default function CastleCanvas({
  location,
  npcsHere,
  selectedNpcId,
  rival,
  onSelectNpc,
  onEnterDoor,
  onWalk,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [transitionAlpha, setTransitionAlpha] = useState(0);
  const keysRef = useRef<Record<string, boolean>>({});
  const playerRef = useRef({ x: 480, y: 400, targetX: 480, targetY: 400, dir: 1, moving: false });
  const rivalAnimRef = useRef({ x: 480, y: 400 });
  const doorCooldownRef = useRef(0);
  const lastWalkEmitRef = useRef(0);

  const doors = useMemo(() => ROOM_DOORS[location] || [], [location]);

  const npcPositions = useMemo(
    () =>
      npcsHere.map((npc, idx) => {
        if (npcsHere.length === 1) return { npc, x: 480, y: 245 };
        if (npcsHere.length === 2) {
          return { npc, x: idx === 0 ? 305 : 655, y: 250 };
        }
        const coords = [
          { x: 285, y: 245 },
          { x: 675, y: 245 },
          { x: 480, y: 335 },
        ];
        return { npc, ...coords[idx % coords.length] };
      }),
    [npcsHere]
  );

  // Refs so the 60fps canvas loop never tears down on rival movement or selection updates
  const npcPositionsRef = useRef(npcPositions);
  npcPositionsRef.current = npcPositions;
  const selectedNpcIdRef = useRef(selectedNpcId);
  selectedNpcIdRef.current = selectedNpcId;
  const rivalRef = useRef(rival);
  rivalRef.current = rival;
  const onEnterDoorRef = useRef(onEnterDoor);
  onEnterDoorRef.current = onEnterDoor;
  const onWalkRef = useRef(onWalk);
  onWalkRef.current = onWalk;

  useEffect(() => {
    setTransitionAlpha(1);
    const t = setTimeout(() => setTransitionAlpha(0), 220);
    playerRef.current = { x: 480, y: 400, targetX: 480, targetY: 400, dir: 1, moving: false };
    doorCooldownRef.current = Date.now() + 900;
    return () => clearTimeout(t);
  }, [location]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;

      if (k === "e") {
        const p = playerRef.current;
        for (const { npc, x, y } of npcPositions) {
          if (Math.hypot(p.x - x, p.y - y) < 88) {
            onSelectNpc(npc.id);
            return;
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    const onDpad = (e: Event) => {
      const detail = (e as CustomEvent<{ key: string; pressed: boolean }>).detail;
      if (detail) {
        keysRef.current[detail.key] = detail.pressed;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("castle-dpad", onDpad);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("castle-dpad", onDpad);
    };
  }, [npcPositions, onSelectNpc]);

  useEffect(() => {
    let raf = 0;
    let tick = 0;

    const particles = Array.from({ length: 36 }, (_, i) => ({
      x: (i * 73) % 960,
      y: (i * 41) % 540,
      vx: ((i % 5) - 2) * 0.22,
      vy: -0.25 - (i % 4) * 0.14,
      size: 2 + (i % 3),
    }));

    const drawMarbleColumn = (ctx: CanvasRenderingContext2D, x: number, y: number, h: number) => {
      // Base
      ctx.fillStyle = "#5b4f63";
      ctx.fillRect(x - 16, y + h - 10, 32, 10);
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(x - 14, y + h - 12, 28, 3);
      // Shaft with fluting
      ctx.fillStyle = "#cfc6d8";
      ctx.fillRect(x - 11, y, 22, h - 12);
      ctx.fillStyle = "#a89bb5";
      ctx.fillRect(x - 6, y, 3, h - 12);
      ctx.fillRect(x + 3, y, 3, h - 12);
      // Gilded Corinthian capital
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(x - 15, y - 8, 30, 9);
      ctx.fillStyle = "#f5d77f";
      ctx.fillRect(x - 17, y - 11, 34, 4);
    };

    const drawChandelier = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
      const sway = Math.sin(tick * 0.03) * 1.5;
      const cx = x + sway;
      // Chain
      ctx.strokeStyle = "#78716c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(cx, y);
      ctx.stroke();
      // Warm glow
      ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
      ctx.beginPath();
      ctx.arc(cx, y + 8, 52, 0, Math.PI * 2);
      ctx.fill();
      // Iron & Gold Ring
      ctx.fillStyle = "#92400e";
      ctx.fillRect(cx - 28, y + 6, 56, 5);
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(cx - 30, y + 8, 60, 2);
      // Candles
      for (const dx of [-22, -10, 10, 22]) {
        ctx.fillStyle = "#fef3c7";
        ctx.fillRect(cx + dx - 2, y - 4, 4, 10);
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(cx + dx, y - 6 + Math.sin(tick * 0.25 + dx) * 0.8, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawStainedGlass = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string) => {
      ctx.fillStyle = "#1c1524";
      ctx.beginPath();
      ctx.arc(x, y + 26, 26, Math.PI, 0);
      ctx.lineTo(x + 26, y + 84);
      ctx.lineTo(x - 26, y + 84);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y + 28, 20, Math.PI, 0);
      ctx.lineTo(x + 20, y + 80);
      ctx.lineTo(x - 20, y + 80);
      ctx.closePath();
      ctx.fill();
      // Lead tracery
      ctx.strokeStyle = "#1c1524";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.lineTo(x, y + 80);
      ctx.moveTo(x - 20, y + 48);
      ctx.lineTo(x + 20, y + 48);
      ctx.stroke();
    };

    const drawCharacter = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      style: { cloak: string; tunic: string; hair: string; trim: string; hat?: string },
      label: string,
      isHighlighted: boolean,
      isMoving: boolean,
      facing: number,
      isNearbyPrompt: boolean,
      isRival = false
    ) => {
      const px = Math.round(x);
      const stride = isMoving ? Math.sin(tick * 0.32) * 4 : 0;
      const bob = isMoving ? Math.abs(Math.sin(tick * 0.32)) * -2.5 : Math.sin(tick * 0.06) * 1.4;
      const py = Math.round(y + bob);

      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.beginPath();
      ctx.ellipse(px, Math.round(y) + 26, 17, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isHighlighted) {
        ctx.strokeStyle = "#f5d77f";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, Math.round(y) + 26, 24, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Flowing cape
      ctx.fillStyle = style.cloak;
      ctx.beginPath();
      ctx.moveTo(px - 11, py - 4);
      ctx.lineTo(px + 11, py - 4);
      ctx.lineTo(px + 16 - facing * 3, py + 23);
      ctx.lineTo(px - 16 - facing * 3, py + 23);
      ctx.closePath();
      ctx.fill();

      // Boots
      ctx.fillStyle = "#181210";
      ctx.fillRect(px - 8, Math.round(y) + 17 + stride, 6, 9);
      ctx.fillRect(px + 2, Math.round(y) + 17 - stride, 6, 9);

      // Tunic & Sash
      ctx.fillStyle = style.tunic;
      ctx.fillRect(px - 10, py - 6, 20, 24);
      ctx.fillStyle = style.trim;
      ctx.fillRect(px - 3, py - 6, 6, 20);
      ctx.fillRect(px - 10, py + 8, 20, 3);

      // Head
      ctx.fillStyle = "#ecc7a8";
      ctx.fillRect(px - 8, py - 24, 16, 16);
      ctx.fillStyle = "#d9ad8b";
      ctx.fillRect(px - 8, py - 12, 16, 4);

      // Hair
      ctx.fillStyle = style.hair;
      ctx.fillRect(px - 9, py - 27, 18, 7);
      ctx.fillRect(px - 9, py - 22, 3, 9);
      ctx.fillRect(px + 6, py - 22, 3, 9);

      if (style.hat === "crown") {
        ctx.fillStyle = isRival ? "#93c5fd" : "#f5d77f";
        ctx.fillRect(px - 8, py - 30, 16, 4);
        ctx.fillRect(px - 7, py - 33, 3, 3);
        ctx.fillRect(px - 1, py - 34, 3, 4);
        ctx.fillRect(px + 4, py - 33, 3, 3);
      } else if (style.hat === "helm") {
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(px - 9, py - 28, 18, 6);
        ctx.fillRect(px - 2, py - 28, 4, 10);
      } else if (style.hat === "circlet" || style.hat === "tiara") {
        ctx.fillStyle = "#f5d77f";
        ctx.fillRect(px - 8, py - 26, 16, 2);
      } else if (style.hat === "hood") {
        ctx.fillStyle = "#2d1247";
        ctx.fillRect(px - 10, py - 29, 20, 9);
      } else if (style.hat === "veil") {
        ctx.fillStyle = "#f5f5f4";
        ctx.fillRect(px - 10, py - 28, 20, 6);
      }

      ctx.fillStyle = "#18121e";
      const eyeOffset = facing * 1.5;
      ctx.fillRect(Math.round(px - 5 + eyeOffset), py - 18, 3, 3);
      ctx.fillRect(Math.round(px + 2 + eyeOffset), py - 18, 3, 3);

      if (isNearbyPrompt) {
        const pulse = Math.sin(tick * 0.14) * 2;
        ctx.fillStyle = "rgba(18, 13, 22, 0.92)";
        ctx.strokeStyle = "#f5d77f";
        ctx.lineWidth = 1.5;
        ctx.fillRect(px - 38, py - 58 + pulse, 76, 18);
        ctx.strokeRect(px - 38, py - 58 + pulse, 76, 18);
        ctx.fillStyle = "#f5d77f";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("[E] Speak", px, py - 45 + pulse);
      }

      ctx.font = "bold 11px Georgia, serif";
      ctx.textAlign = "center";
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = isRival ? "rgba(15, 23, 42, 0.88)" : "rgba(12, 9, 16, 0.88)";
      ctx.fillRect(px - tw / 2, Math.round(y) + 34, tw, 18);
      ctx.strokeStyle = isHighlighted ? "#f5d77f" : isRival ? "#60a5fa" : "rgba(212,175,55,0.4)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px - tw / 2, Math.round(y) + 34, tw, 18);
      ctx.fillStyle = isHighlighted ? "#f5d77f" : isRival ? "#bfdbfe" : "#e8dcc4";
      ctx.fillText(label, px, Math.round(y) + 46);
    };

    const drawDoor = (ctx: CanvasRenderingContext2D, d: DoorDef, near: boolean) => {
      ctx.save();
      const glow = near ? 0.98 : 0.5 + Math.sin(tick * 0.08) * 0.14;
      const cx = d.x;
      const cy = d.y;

      const accent =
        d.target === "royal_gardens"
          ? { main: "#15803d", inner: "#052e16", trim: "#86efac", glowRgba: `rgba(74, 222, 128, ${glow * 0.35})` }
          : d.target === "war_council"
            ? { main: "#7f1d1d", inner: "#2a0a0a", trim: "#fca5a5", glowRgba: `rgba(251, 146, 60, ${glow * 0.4})` }
            : d.target === "royal_archives"
              ? { main: "#1e3a8a", inner: "#0b1536", trim: "#93c5fd", glowRgba: `rgba(56, 189, 248, ${glow * 0.35})` }
              : { main: "#6b1d2e", inner: "#250b16", trim: "#fde047", glowRgba: `rgba(245, 215, 127, ${glow * 0.42})` };

      if (d.side === "west" || d.side === "east") {
        // === SIDE-VIEWED PERSPECTIVE GATE AT WALL EDGE ===
        const isWest = d.side === "west";
        const edgeX = isWest ? 0 : 960;
        const dir = isWest ? 1 : -1;

        // Angled stone arch jamb
        ctx.fillStyle = "#3f3847";
        ctx.beginPath();
        ctx.moveTo(edgeX, cy - 54);
        ctx.lineTo(edgeX + dir * 28, cy - 42);
        ctx.lineTo(edgeX + dir * 28, cy + 32);
        ctx.lineTo(edgeX, cy + 44);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = near ? "#fde047" : "#d4af37";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Recessed perspective doorway opening
        ctx.fillStyle = accent.inner;
        ctx.beginPath();
        ctx.moveTo(edgeX + dir * 3, cy - 42);
        ctx.lineTo(edgeX + dir * 23, cy - 32);
        ctx.lineTo(edgeX + dir * 23, cy + 26);
        ctx.lineTo(edgeX + dir * 3, cy + 36);
        ctx.closePath();
        ctx.fill();

        // Warm light spill onto floor
        ctx.fillStyle = accent.glowRgba;
        ctx.beginPath();
        ctx.moveTo(edgeX + dir * 23, cy - 20);
        ctx.lineTo(edgeX + dir * 64, cy - 8);
        ctx.lineTo(edgeX + dir * 64, cy + 34);
        ctx.lineTo(edgeX + dir * 23, cy + 26);
        ctx.closePath();
        ctx.fill();

        // Thematic side details (vines for garden, torch for war, brass trim for archives/throne)
        if (d.target === "royal_gardens") {
          for (let vy = cy - 44; vy <= cy + 24; vy += 12) {
            ctx.fillStyle = vy % 24 === 0 ? "#16a34a" : "#15803d";
            ctx.beginPath();
            ctx.arc(edgeX + dir * 25, vy, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = near ? "#fde047" : "#fb923c";
          ctx.beginPath();
          ctx.arc(edgeX + dir * 26, cy - 18, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Inward-tucked parchment nameplate
        ctx.font = "bold 10px Georgia, serif";
        ctx.textAlign = "center";
        const lbl = `✦ ${d.label}`;
        const w = ctx.measureText(lbl).width + 14;
        const lx = isWest ? 68 : 892;
        const ly = cy - 58;
        ctx.fillStyle = "rgba(12, 9, 16, 0.92)";
        ctx.fillRect(lx - w / 2, ly, w, 17);
        ctx.strokeStyle = near ? "#f5d77f" : "rgba(212,175,55,0.55)";
        ctx.strokeRect(lx - w / 2, ly, w, 17);
        ctx.fillStyle = near ? "#f5d77f" : "#e8dcc4";
        ctx.fillText(lbl, lx, ly + 12);
        ctx.restore();
        return;
      }

      if (d.side === "south") {
        // === SOUTH FOREGROUND THRESHOLD GATE (BOTTOM EDGE) ===
        ctx.fillStyle = accent.glowRgba;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 62, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stone threshold pillars & steps
        ctx.fillStyle = "#3f3847";
        ctx.fillRect(cx - 56, cy - 6, 16, 36);
        ctx.fillRect(cx + 40, cy - 6, 16, 36);
        ctx.fillStyle = accent.inner;
        ctx.fillRect(cx - 40, cy + 4, 80, 26);
        ctx.strokeStyle = near ? "#fde047" : "#d4af37";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(cx - 40, cy + 4, 80, 26);

        // Twin lanterns or garden ivy on pillars
        for (const px of [cx - 48, cx + 48]) {
          if (d.target === "royal_gardens") {
            ctx.fillStyle = "#16a34a";
            ctx.beginPath();
            ctx.arc(px, cy - 4, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#f43f5e";
            ctx.fillRect(px - 2, cy - 6, 3, 3);
          } else {
            ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
            ctx.beginPath();
            ctx.arc(px, cy - 8, 5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.font = "bold 10px Georgia, serif";
        ctx.textAlign = "center";
        const lbl = `✦ ${d.label}`;
        const w = ctx.measureText(lbl).width + 16;
        const ly = cy - 26;
        ctx.fillStyle = "rgba(12, 9, 16, 0.92)";
        ctx.fillRect(cx - w / 2, ly, w, 17);
        ctx.strokeStyle = near ? "#f5d77f" : "rgba(212,175,55,0.55)";
        ctx.strokeRect(cx - w / 2, ly, w, 17);
        ctx.fillStyle = near ? "#f5d77f" : "#e8dcc4";
        ctx.fillText(lbl, cx, ly + 12);
        ctx.restore();
        return;
      }

      // === NORTH BACK-WALL ARCHWAY (FLUSH WITH TOP WALL) ===
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 28, 38, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4b4453";
      ctx.fillRect(cx - 34, cy + 20, 68, 7);

      if (d.target === "royal_gardens") {
        ctx.fillStyle = "#52525b";
        ctx.fillRect(cx - 36, cy - 16, 14, 38);
        ctx.fillRect(cx + 22, cy - 16, 14, 38);
        ctx.beginPath();
        ctx.arc(cx, cy - 16, 36, Math.PI, 0, false);
        ctx.lineTo(cx + 22, cy - 16);
        ctx.arc(cx, cy - 16, 22, 0, Math.PI, true);
        ctx.closePath();
        ctx.fillStyle = "#646470";
        ctx.fill();
        ctx.fillStyle = "#062c19";
        ctx.fillRect(cx - 22, cy - 16, 44, 36);
        ctx.strokeStyle = near ? "#86efac" : "#475569";
        ctx.lineWidth = 1.5;
        for (let bx = cx - 16; bx <= cx + 16; bx += 8) {
          ctx.beginPath();
          ctx.moveTo(bx, cy - 34);
          ctx.lineTo(bx, cy + 20);
          ctx.stroke();
        }
        for (const [vx, vy] of [[-30, 8], [-28, -14], [-14, -36], [14, -36], [28, -14], [30, 8]]) {
          ctx.fillStyle = "#16a34a";
          ctx.beginPath();
          ctx.arc(cx + vx, cy + vy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = "#3f3847";
        ctx.fillRect(cx - 34, cy - 42, 68, 64);
        ctx.strokeStyle = near ? "#fde047" : "#d4af37";
        ctx.strokeRect(cx - 34, cy - 42, 68, 64);
        ctx.fillStyle = accent.main;
        ctx.fillRect(cx - 22, cy - 32, 44, 52);
      }

      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      const lbl = `✦ ${d.label}`;
      const w = ctx.measureText(lbl).width + 16;
      const ly = cy - 66;
      ctx.fillStyle = "rgba(12, 9, 16, 0.92)";
      ctx.fillRect(cx - w / 2, ly, w, 17);
      ctx.strokeStyle = near ? "#f5d77f" : "rgba(212,175,55,0.55)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx - w / 2, ly, w, 17);
      ctx.fillStyle = near ? "#f5d77f" : "#e8dcc4";
      ctx.fillText(lbl, cx, ly + 12);
      ctx.restore();
    };

    const render = () => {
      tick += 1;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const p = playerRef.current;
      const keys = keysRef.current;
      const speed = 4.2;
      let dx = 0;
      let dy = 0;
      if (keys["w"] || keys["arrowup"]) dy -= 1;
      if (keys["s"] || keys["arrowdown"]) dy += 1;
      if (keys["a"] || keys["arrowleft"]) dx -= 1;
      if (keys["d"] || keys["arrowright"]) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        p.x += (dx / len) * speed;
        p.y += (dy / len) * speed;
        p.targetX = p.x;
        p.targetY = p.y;
        p.moving = true;
        if (dx !== 0) p.dir = dx > 0 ? 1 : -1;
      } else {
        const dist = Math.hypot(p.targetX - p.x, p.targetY - p.y);
        if (dist > 3) {
          p.x += ((p.targetX - p.x) / dist) * speed;
          p.y += ((p.targetY - p.y) / dist) * speed;
          p.moving = true;
          if (Math.abs(p.targetX - p.x) > 1) p.dir = p.targetX > p.x ? 1 : -1;
        } else {
          p.moving = false;
        }
      }

      p.x = Math.max(44, Math.min(916, p.x));
      p.y = Math.max(125, Math.min(508, p.y));

      if (p.moving && onWalkRef.current && Date.now() - lastWalkEmitRef.current > 180) {
        lastWalkEmitRef.current = Date.now();
        onWalkRef.current(p.x, p.y);
      }

      if (Date.now() > doorCooldownRef.current) {
        for (const d of doors) {
          if (Math.hypot(p.x - d.x, p.y - d.y) < 34) {
            doorCooldownRef.current = Date.now() + 1200;
            onEnterDoorRef.current(d.target);
            break;
          }
        }
      }

      const W = 960;
      const H = 540;
      ctx.save();
      ctx.scale(1.5, 1.5);
      ctx.imageSmoothingEnabled = false;

      // === 1. Grand Palace Chamber Backdrops ===
      if (location === "throne_room") {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, "#140b18");
        grad.addColorStop(1, "#2a1726");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Checkered inlaid marble floor (shifted down below dais)
        for (let gy = 178; gy < H; gy += 36) {
          for (let gx = 0; gx < W; gx += 48) {
            const even = ((gx / 48) + Math.floor((gy - 178) / 36)) % 2 === 0;
            ctx.fillStyle = even ? "#281b28" : "#201420";
            ctx.fillRect(gx, gy, 48, 36);
          }
        }

        // Stained-Glass Windows & Colored Light Shafts
        drawStainedGlass(ctx, 210, 68, "rgba(212, 175, 55, 0.45)");
        drawStainedGlass(ctx, 750, 68, "rgba(185, 28, 28, 0.45)");
        ctx.fillStyle = "rgba(245, 215, 127, 0.06)";
        ctx.beginPath();
        ctx.moveTo(185, 152);
        ctx.lineTo(235, 152);
        ctx.lineTo(310, H);
        ctx.lineTo(140, H);
        ctx.fill();

        // Marble Columns flanking the hall
        drawMarbleColumn(ctx, 130, 68, 114);
        drawMarbleColumn(ctx, 320, 68, 114);
        drawMarbleColumn(ctx, 640, 68, 114);
        drawMarbleColumn(ctx, 830, 68, 114);

        // Crimson Royal Carpet with gold filigree
        ctx.fillStyle = "#6e141d";
        ctx.fillRect(405, 194, 150, H - 194);
        ctx.fillStyle = "#d4af37";
        ctx.fillRect(405, 194, 4, H - 194);
        ctx.fillRect(551, 194, 4, H - 194);

        // Majestic 3-Tier Marble Dais (shifted down into clear view below top HUD!)
        ctx.fillStyle = "#2b1620";
        ctx.fillRect(356, 178, 248, 30);
        ctx.fillStyle = "#3f2027";
        ctx.fillRect(376, 166, 208, 24);
        ctx.fillStyle = "#d4af37";
        ctx.fillRect(356, 178, 248, 3);
        ctx.fillRect(376, 166, 208, 3);

        // Royal Crimson & Gold Baldachin Canopy above the Throne (y=74..104)
        ctx.fillStyle = "#5c111b";
        ctx.fillRect(418, 76, 124, 22);
        ctx.fillStyle = "#d4af37";
        ctx.fillRect(414, 74, 132, 4);
        ctx.fillRect(418, 96, 124, 3);
        // Drapes flanking the throne
        ctx.fillStyle = "#4c0e16";
        ctx.fillRect(420, 99, 16, 72);
        ctx.fillRect(524, 99, 16, 72);

        // Towering Carved Gold & Obsidian King's Throne (y=96..174)
        ctx.fillStyle = "#1f121a";
        ctx.fillRect(440, 98, 80, 76);
        ctx.strokeStyle = "#f5d77f";
        ctx.lineWidth = 2;
        ctx.strokeRect(440, 98, 80, 76);
        // Throne Crown Crest
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.moveTo(464, 98);
        ctx.lineTo(461, 84);
        ctx.lineTo(472, 91);
        ctx.lineTo(480, 80);
        ctx.lineTo(488, 91);
        ctx.lineTo(499, 84);
        ctx.lineTo(496, 98);
        ctx.closePath();
        ctx.fill();
        // Velvet Cushion, Armrests & Ruby Jewel
        ctx.fillStyle = "#881337";
        ctx.fillRect(450, 110, 60, 50);
        ctx.fillStyle = "#d4af37";
        ctx.fillRect(438, 140, 12, 32);
        ctx.fillRect(510, 140, 12, 32);
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath();
        ctx.arc(480, 128, 6, 0, Math.PI * 2);
        ctx.fill();

        // Twin Royal Suits of Armour
        for (const ax of [362, 598]) {
          ctx.fillStyle = "#475569";
          ctx.fillRect(ax - 8, 138, 16, 38);
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(ax - 6, 122, 12, 14);
          ctx.fillStyle = "#cbd5e1";
          ctx.fillRect(ax - 2, 126, 4, 6);
        }

        drawChandelier(ctx, 290, 64);
        drawChandelier(ctx, 670, 64);
      } else if (location === "war_council") {
        ctx.fillStyle = "#161118";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#261f24";
        ctx.fillRect(0, 120, W, H - 120);
        // Stone floor seams
        ctx.strokeStyle = "rgba(255,255,255,0.04)";
        for (let gx = 0; gx < W; gx += 64) {
          ctx.beginPath();
          ctx.moveTo(gx, 120);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }

        // Columns & War Banners with gold crests
        drawMarbleColumn(ctx, 130, 16, 112);
        drawMarbleColumn(ctx, 830, 16, 112);
        for (const bx of [210, 320, 640, 750]) {
          ctx.fillStyle = "#7a1c24";
          ctx.fillRect(bx, 18, 44, 86);
          ctx.fillStyle = "#d4af37";
          ctx.fillRect(bx + 18, 34, 8, 32);
          ctx.fillRect(bx + 10, 44, 24, 6);
        }

        // Mounted Shield & Crossed Swords
        ctx.fillStyle = "#64748b";
        ctx.beginPath();
        ctx.arc(480, 56, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d4af37";
        ctx.beginPath();
        ctx.arc(480, 56, 12, 0, Math.PI * 2);
        ctx.fill();

        // Carved Oak Strategy Table with Detailed Map
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(332, 316, 296, 92);
        ctx.fillStyle = "#57371e";
        ctx.fillRect(338, 304, 284, 82);
        ctx.fillStyle = "#d4af37";
        ctx.strokeRect(338, 304, 284, 82);
        ctx.fillStyle = "#e8d7b7";
        ctx.fillRect(366, 316, 228, 56);
        // Map terrain & army tokens
        ctx.fillStyle = "#3b82f6";
        ctx.fillRect(380, 340, 200, 5);
        ctx.fillStyle = "#b91c1c";
        ctx.fillRect(420, 326, 12, 12);
        ctx.fillStyle = "#1d4ed8";
        ctx.fillRect(525, 348, 12, 12);

        drawChandelier(ctx, 480, 14);
      } else if (location === "royal_archives") {
        ctx.fillStyle = "#0e121b";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#1b202e";
        ctx.fillRect(0, 120, W, H - 120);

        // Towering Mahogany Bookcases with Gold Trim
        for (const sx of [100, 215, 655, 770]) {
          ctx.fillStyle = "#382117";
          ctx.fillRect(sx, 12, 90, 106);
          ctx.fillStyle = "#d4af37";
          ctx.fillRect(sx, 12, 90, 4);
          const bookColors = ["#991b1b", "#1e40af", "#065f46", "#92400e", "#6b21a8"];
          for (let row = 0; row < 3; row++) {
            for (let b = 0; b < 8; b++) {
              ctx.fillStyle = bookColors[(row + b) % bookColors.length];
              ctx.fillRect(sx + 6 + b * 10, 22 + row * 30, 8, 22);
            }
          }
        }

        // Brass Astrolabe on Pedestal
        ctx.fillStyle = "#4b3621";
        ctx.fillRect(340, 80, 24, 40);
        ctx.strokeStyle = "#f5d77f";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(352, 66, 14, 0, Math.PI * 2);
        ctx.stroke();

        // Candlelit Scholarly Desk & Wax-Sealed Scrolls
        ctx.fillStyle = "#472c1a";
        ctx.fillRect(355, 316, 250, 68);
        ctx.fillStyle = "#d4af37";
        ctx.strokeRect(355, 316, 250, 68);
        ctx.fillStyle = "#f5e6c8";
        ctx.fillRect(390, 328, 72, 38);
        ctx.fillRect(496, 330, 64, 34);
        ctx.fillStyle = "#991b1b"; // Wax seal
        ctx.beginPath();
        ctx.arc(445, 355, 5, 0, Math.PI * 2);
        ctx.fill();

        drawChandelier(ctx, 480, 14);
      } else {
        // Lush Moonlit Royal Gardens
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, "#07101c");
        grad.addColorStop(0.25, "#0e2226");
        grad.addColorStop(1, "#0d291d");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Twinkling Stars + Luminous Harvest Moon
        for (let s = 0; s < 38; s++) {
          ctx.fillStyle = `rgba(255,255,255,${0.25 + ((tick + s * 7) % 15) / 22})`;
          ctx.fillRect((s * 89) % W, (s * 23) % 104, s % 4 === 0 ? 2 : 1, s % 4 === 0 ? 2 : 1);
        }
        ctx.fillStyle = "rgba(254, 243, 199, 0.16)";
        ctx.beginPath();
        ctx.arc(820, 62, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(820, 62, 24, 0, Math.PI * 2);
        ctx.fill();

        // Marble Garden Colonnade & Ivy-Draped Pergola
        ctx.fillStyle = "#475569";
        ctx.fillRect(0, 108, W, 14);
        for (let bx = 24; bx < W; bx += 52) {
          ctx.fillStyle = "#64748b";
          ctx.fillRect(bx, 76, 12, 34);
          ctx.fillStyle = "#16a34a";
          ctx.beginPath();
          ctx.arc(bx + 6, 86, 7, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rich Emerald Lawn + Manicured Hedges
        ctx.fillStyle = "#123022";
        ctx.fillRect(0, 122, W, H - 122);
        for (const [hx, hy, hw, hh] of [
          [70, 148, 170, 26],
          [720, 148, 170, 26],
          [70, 420, 170, 26],
          [720, 420, 170, 26],
        ]) {
          ctx.fillStyle = "#0b2418";
          ctx.fillRect(hx, hy, hw, hh);
          ctx.fillStyle = "#166534";
          ctx.fillRect(hx + 3, hy + 2, hw - 6, hh - 8);
        }

        // Cobblestone Crossways with Stone Edging & Central Mosaic Plaza
        ctx.fillStyle = "#334155";
        ctx.fillRect(424, 122, 112, H - 122);
        ctx.fillRect(0, 280, W, 76);
        ctx.fillStyle = "#475569";
        ctx.fillRect(432, 122, 96, H - 122);
        ctx.fillRect(0, 288, W, 60);
        ctx.fillStyle = "#3f3b4d";
        ctx.beginPath();
        ctx.ellipse(480, 318, 96, 48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#d4af37";
        ctx.lineWidth = 1;
        ctx.stroke();

        // 3-Tiered Carved Marble Fountain with Animated Water Arcs, Spray & Lily Pads
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.ellipse(480, 318, 70, 33, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0369a1";
        ctx.beginPath();
        ctx.ellipse(480, 318, 58, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        // Lily pads in water
        for (const [lx, ly] of [[442, 322], [516, 314], [462, 332]]) {
          ctx.fillStyle = "#16a34a";
          ctx.beginPath();
          ctx.ellipse(lx, ly, 5, 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Center pedestal & upper basin
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(474, 284, 12, 32);
        ctx.beginPath();
        ctx.ellipse(480, 294, 26, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.ellipse(480, 294, 20, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // Animated parabolic water arcs & droplets
        ctx.strokeStyle = "rgba(186, 230, 253, 0.85)";
        ctx.lineWidth = 1.4;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(480, 276);
          ctx.quadraticCurveTo(480 + dir * 24, 268, 480 + dir * 36, 314);
          ctx.stroke();
        }
        const sprayY = 270 + Math.sin(tick * 0.25) * 3;
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(478, sprayY, 4, 8);
        const rip = (tick % 40) / 40;
        ctx.strokeStyle = `rgba(186, 230, 253, ${1 - rip})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(480, 318, 18 + rip * 38, 8 + rip * 16, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Blooming Rose, Marigold & Lavender Flowerbeds + Weeping Blossom Trees
        for (const [fx, fy] of [[155, 160], [805, 160], [155, 432], [805, 432]]) {
          ctx.fillStyle = "#f43f5e";
          ctx.fillRect(fx - 40, fy, 7, 7);
          ctx.fillRect(fx + 22, fy + 2, 7, 7);
          ctx.fillStyle = "#fbbf24";
          ctx.fillRect(fx - 12, fy - 2, 6, 6);
          ctx.fillStyle = "#c084fc";
          ctx.fillRect(fx + 44, fy, 6, 6);
        }
        for (const tx of [140, 290, 670, 820]) {
          ctx.fillStyle = "#0a2217";
          ctx.beginPath();
          ctx.arc(tx, 86, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#15803d";
          ctx.beginPath();
          ctx.arc(tx - 6, 80, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f9a8d4";
          ctx.fillRect(tx - 10, 74, 4, 4);
          ctx.fillRect(tx + 8, 86, 4, 4);
        }

        // Warm Wrought-Iron Garden Lanterns
        for (const [lx, ly] of [[418, 272], [542, 272], [418, 366], [542, 366]]) {
          ctx.fillStyle = "rgba(253, 224, 71, 0.2)";
          ctx.beginPath();
          ctx.arc(lx, ly, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fde047";
          ctx.fillRect(lx - 2, ly - 3, 5, 6);
        }
      }

      // Torchlights & Sconces
      const flicker = Math.sin(tick * 0.2) * 4;
      for (const tx of [168, 792]) {
        ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
        ctx.beginPath();
        ctx.arc(tx, 80, 44 + flicker, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(tx - 4, 72, 8, 14);
      }

      // Floating Embers / Fireflies
      for (const pt of particles) {
        pt.x = (pt.x + pt.vx + W) % W;
        pt.y = (pt.y + pt.vy + H) % H;
        ctx.fillStyle =
          location === "royal_gardens"
            ? "rgba(167, 243, 208, 0.45)"
            : "rgba(251, 191, 36, 0.35)";
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
      }

      // === 2. Doors ===
      for (const d of doors) {
        const near = Math.hypot(p.x - d.x, p.y - d.y) < 75;
        drawDoor(ctx, d, near);
      }

      // === 3. NPCs ===
      for (const { npc, x, y } of npcPositionsRef.current) {
        const st = NPC_STYLE[npc.id] || NPC_STYLE.rowan;
        const near = Math.hypot(p.x - x, p.y - y) < 88;
        drawCharacter(
          ctx,
          x,
          y,
          st,
          npc.name.split(" ").slice(-1)[0],
          npc.id === selectedNpcIdRef.current,
          false,
          1,
          near,
          false
        );
      }

      // === 4. Rival Candidate (when in the same room!) ===
      const curRival = rivalRef.current;
      if (curRival && curRival.location === location) {
        const rx = rivalAnimRef.current;
        const rdist = Math.hypot(curRival.x - rx.x, curRival.y - rx.y);
        const rMoving = rdist > 3;
        rx.x += (curRival.x - rx.x) * 0.12;
        rx.y += (curRival.y - rx.y) * 0.12;
        drawCharacter(
          ctx,
          rx.x,
          rx.y,
          { cloak: "#1e3a8a", tunic: "#172554", hair: "#334155", trim: "#93c5fd", hat: "crown" },
          `${curRival.display_name} (Rival)`,
          false,
          rMoving,
          curRival.x >= rx.x ? 1 : -1,
          false,
          true
        );
      }

      // === 5. Player (You) ===
      drawCharacter(
        ctx,
        p.x,
        p.y,
        { cloak: "#7a1c24", tunic: "#450a0a", hair: "#291d16", trim: "#f5d77f", hat: "crown" },
        "You (Prince)",
        false,
        p.moving,
        p.dir,
        false,
        false
      );

      ctx.restore();
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [location, doors]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * 960;
    const cy = ((e.clientY - rect.top) / rect.height) * 540;

    for (const { npc, x, y } of npcPositions) {
      if (Math.abs(cx - x) <= 32 && Math.abs(cy - y) <= 44) {
        onSelectNpc(npc.id);
        playerRef.current.targetX = x;
        playerRef.current.targetY = Math.min(495, y + 60);
        return;
      }
    }

    for (const d of doors) {
      if (Math.abs(cx - d.x) <= 40 && Math.abs(cy - d.y) <= 50) {
        playerRef.current.targetX = d.x;
        playerRef.current.targetY = d.y;
        return;
      }
    }

    playerRef.current.targetX = Math.max(44, Math.min(916, cx));
    playerRef.current.targetY = Math.max(125, Math.min(508, cy));
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-gold/35 bg-black shadow-2xl">
      <canvas
        ref={canvasRef}
        width={1440}
        height={810}
        onClick={handleCanvasClick}
        className="h-full w-full cursor-pointer object-cover"
      />

      <div
        className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-200"
        style={{ opacity: transitionAlpha }}
      />

      <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-lg border border-gold/25 bg-black/75 px-3 py-1.5 text-[11px] text-parchment/80 backdrop-blur-sm sm:block">
        <span className="font-semibold text-gold-bright">WASD / Arrows</span> or{" "}
        <span className="font-semibold text-gold-bright">Click</span> to walk • Walk into{" "}
        <span className="font-semibold text-gold-bright">Doors</span> to switch chambers • Press{" "}
        <span className="font-semibold text-gold-bright">E</span> near a noble to speak
      </div>
    </div>
  );
}
