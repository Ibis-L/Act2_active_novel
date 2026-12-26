"use client";

import React, { useEffect, useRef } from "react";

export type BackdropScene = "citadel" | "throne_hall" | "war_table";

interface Props {
  scene: BackdropScene;
}

export default function PixelBackdrop({ scene }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let tick = 0;

    const stars = Array.from({ length: 58 }, (_, i) => ({
      x: (i * 83 + 17) % 480,
      y: (i * 29 + 7) % 128,
      phase: i * 0.7,
      size: i % 5 === 0 ? 2 : 1,
    }));

    const embers = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 47 + 11) % 480,
      y: (i * 31 + 20) % 270,
      vy: 0.12 + (i % 4) * 0.05,
      vx: ((i % 3) - 1) * 0.07,
    }));

    const drawPixelTorch = (ctx: CanvasRenderingContext2D, x: number, y: number, t: number) => {
      ctx.fillStyle = "#5c3419";
      ctx.fillRect(x - 1, y, 2, 7);
      ctx.fillStyle = "#71717a";
      ctx.fillRect(x - 2, y - 1, 4, 2);
      const flick = Math.sin(t * 0.22 + x) * 1.2;
      ctx.fillStyle = "rgba(251, 146, 60, 0.22)";
      ctx.beginPath();
      ctx.arc(x, y - 3, 14 + flick, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f97316";
      ctx.fillRect(x - 2, y - 5, 4, 4);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(x - 1, y - 6 + (Math.round(flick) % 2), 2, 3);
    };

    const render = () => {
      tick += 1;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 480;
      const H = 270;
      ctx.imageSmoothingEnabled = false;

      if (scene === "citadel") {
        // Night sky gradient
        const sky = ctx.createLinearGradient(0, 0, 0, 180);
        sky.addColorStop(0, "#090714");
        sky.addColorStop(0.55, "#19112b");
        sky.addColorStop(1, "#2d1a38");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Twinkling pixel stars
        for (const s of stars) {
          const alpha = 0.35 + 0.55 * Math.abs(Math.sin(tick * 0.03 + s.phase));
          ctx.fillStyle = `rgba(245, 225, 175, ${alpha.toFixed(2)})`;
          ctx.fillRect(s.x, s.y, s.size, s.size);
        }

        // Crescent Moon + halo
        ctx.fillStyle = "rgba(245, 215, 127, 0.12)";
        ctx.beginPath();
        ctx.arc(390, 44, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(390, 44, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#140e24";
        ctx.beginPath();
        ctx.arc(395, 41, 10, 0, Math.PI * 2);
        ctx.fill();

        // Distant mountain silhouettes
        ctx.fillStyle = "#161024";
        ctx.beginPath();
        ctx.moveTo(0, 175);
        ctx.lineTo(65, 122);
        ctx.lineTo(135, 158);
        ctx.lineTo(220, 112);
        ctx.lineTo(310, 155);
        ctx.lineTo(395, 118);
        ctx.lineTo(480, 162);
        ctx.lineTo(480, 270);
        ctx.lineTo(0, 270);
        ctx.closePath();
        ctx.fill();

        // Midground hills & pine treeline
        ctx.fillStyle = "#100c1a";
        ctx.fillRect(0, 172, W, 98);
        for (let tx = 8; tx < W; tx += 14) {
          const th = 10 + ((tx * 7) % 12);
          ctx.fillStyle = "#0b1a14";
          ctx.beginPath();
          ctx.moveTo(tx, 174);
          ctx.lineTo(tx + 6, 174 - th);
          ctx.lineTo(tx + 12, 174);
          ctx.closePath();
          ctx.fill();
        }

        // Eldoria Royal Citadel silhouette & glowing windows
        const drawTower = (x: number, y: number, w: number, h: number, spireH: number) => {
          ctx.fillStyle = "#221a2e";
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "#2e243d";
          ctx.fillRect(x + 2, y, 3, h);
          // Battlements
          for (let bx = x; bx < x + w; bx += 6) {
            ctx.fillStyle = "#2a2038";
            ctx.fillRect(bx, y - 4, 4, 4);
          }
          // Pointed spire
          if (spireH > 0) {
            ctx.fillStyle = "#4c1420";
            ctx.beginPath();
            ctx.moveTo(x - 2, y - 4);
            ctx.lineTo(x + w / 2, y - 4 - spireH);
            ctx.lineTo(x + w + 2, y - 4);
            ctx.closePath();
            ctx.fill();
            // Gold finial + fluttering pennant
            ctx.fillStyle = "#d4af37";
            ctx.fillRect(x + w / 2, y - 8 - spireH, 1, 5);
            const wave = Math.sin(tick * 0.1 + x) > 0 ? 1 : 0;
            ctx.fillStyle = "#991b1b";
            ctx.fillRect(x + w / 2 + 1, y - 8 - spireH + wave, 7, 3);
          }
          // Glowing warm windows
          for (let wy = y + 10; wy < y + h - 14; wy += 16) {
            ctx.fillStyle = "#fbbf24";
            ctx.fillRect(x + Math.floor(w / 2) - 2, wy, 4, 6);
          }
        };

        drawTower(128, 108, 24, 72, 22);
        drawTower(156, 94, 28, 86, 26);
        drawTower(188, 82, 40, 98, 34); // Central Keep
        drawTower(232, 92, 32, 88, 28);
        drawTower(268, 106, 26, 74, 22);
        drawTower(298, 114, 22, 66, 18);

        // Curtain wall & main gatehouse
        ctx.fillStyle = "#1b1426";
        ctx.fillRect(148, 134, 152, 46);
        ctx.fillStyle = "#3f2e1d";
        ctx.fillRect(208, 152, 24, 28);
        ctx.fillStyle = "rgba(251, 191, 36, 0.35)";
        ctx.fillRect(212, 156, 16, 24);

        // Shimmering moat & reflections
        ctx.fillStyle = "#0a1120";
        ctx.fillRect(0, 182, W, 30);
        for (let rx = 140; rx < 310; rx += 18) {
          const shift = Math.round(Math.sin(tick * 0.08 + rx) * 2);
          ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
          ctx.fillRect(rx + shift, 190 + (rx % 9), 8, 2);
        }

        // Foreground cobblestone courtyard & bridge
        ctx.fillStyle = "#1c1622";
        ctx.fillRect(0, 212, W, 58);
        ctx.fillStyle = "#2b2233";
        ctx.fillRect(202, 180, 36, 36);
        for (let cx = 0; cx < W; cx += 16) {
          ctx.fillStyle = cx % 32 === 0 ? "#241d2c" : "#17121d";
          ctx.fillRect(cx, 214, 14, 6);
          ctx.fillRect((cx + 8) % W, 222, 14, 6);
        }

        // Foreground braziers
        drawPixelTorch(ctx, 42, 218, tick);
        drawPixelTorch(ctx, 438, 218, tick);
      } else if (scene === "throne_hall") {
        // Grand Throne Hall pixel backdrop
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#120a16");
        bg.addColorStop(1, "#221322");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Stone wall blocks
        ctx.fillStyle = "#1c1321";
        ctx.fillRect(0, 0, W, 165);
        ctx.strokeStyle = "rgba(255,255,255,0.03)";
        for (let y = 0; y < 165; y += 16) {
          for (let x = (y % 32 === 0 ? 0 : 16); x < W; x += 32) {
            ctx.strokeRect(x, y, 32, 16);
          }
        }

        // Tall arched stained-glass windows
        for (const wx of [70, 150, 330, 410]) {
          ctx.fillStyle = "#2b1d36";
          ctx.fillRect(wx - 14, 34, 28, 86);
          ctx.beginPath();
          ctx.arc(wx, 34, 14, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = wx < 240 ? "rgba(212, 175, 55, 0.25)" : "rgba(96, 165, 250, 0.22)";
          ctx.fillRect(wx - 10, 38, 20, 78);
          ctx.fillStyle = "rgba(251, 191, 36, 0.06)";
          ctx.beginPath();
          ctx.moveTo(wx - 10, 116);
          ctx.lineTo(wx + 10, 116);
          ctx.lineTo(wx + 28, 210);
          ctx.lineTo(wx - 28, 210);
          ctx.closePath();
          ctx.fill();
        }

        // Checkered marble floor
        for (let y = 165; y < H; y += 16) {
          for (let x = 0; x < W; x += 24) {
            const even = (x / 24 + Math.floor((y - 165) / 16)) % 2 === 0;
            ctx.fillStyle = even ? "#241826" : "#1a101c";
            ctx.fillRect(x, y, 24, 16);
          }
        }

        // Crimson royal carpet
        ctx.fillStyle = "#5c121b";
        ctx.fillRect(196, 165, 88, 105);
        ctx.fillStyle = "#d4af37";
        ctx.fillRect(196, 165, 2, 105);
        ctx.fillRect(282, 165, 2, 105);

        // Dais & Golden King's Throne
        ctx.fillStyle = "#362738";
        ctx.fillRect(204, 144, 72, 22);
        ctx.fillStyle = "#b48a24";
        ctx.fillRect(228, 106, 24, 40);
        ctx.fillStyle = "#7a1c24";
        ctx.fillRect(232, 114, 16, 24);
        ctx.fillStyle = "#f5d77f";
        ctx.fillRect(236, 102, 8, 4);

        // Wall torches
        for (const tx of [30, 110, 200, 280, 370, 450]) {
          drawPixelTorch(ctx, tx, 95, tick);
        }
      } else {
        // War Table / Candlelit Royal Chamber
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#120c14");
        bg.addColorStop(1, "#221614");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Wood wainscoting & stone arches
        ctx.fillStyle = "#261812";
        ctx.fillRect(0, 140, W, 130);
        ctx.fillStyle = "#362218";
        ctx.fillRect(0, 138, W, 4);

        // Candlelight glow pools
        drawPixelTorch(ctx, 46, 86, tick);
        drawPixelTorch(ctx, 434, 86, tick);
      }

      // Floating golden dust motes / fireflies
      for (const p of embers) {
        p.x = (p.x + p.vx + W) % W;
        p.y = (p.y - p.vy + H) % H;
        ctx.fillStyle =
          scene === "citadel" ? "rgba(253, 224, 71, 0.45)" : "rgba(245, 215, 127, 0.35)";
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={270}
      style={{ imageRendering: "pixelated" }}
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full object-cover"
    />
  );
}
