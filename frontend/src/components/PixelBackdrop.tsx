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
        // Rich twilight-to-amber-horizon sky gradient
        const sky = ctx.createLinearGradient(0, 0, 0, 185);
        sky.addColorStop(0, "#05040d");
        sky.addColorStop(0.38, "#120c24");
        sky.addColorStop(0.72, "#281633");
        sky.addColorStop(1, "#4a2232");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Soft volumetric moonlight & horizon glow
        const moonGlow = ctx.createRadialGradient(392, 46, 4, 392, 46, 95);
        moonGlow.addColorStop(0, "rgba(254, 243, 199, 0.28)");
        moonGlow.addColorStop(0.4, "rgba(212, 175, 55, 0.1)");
        moonGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = moonGlow;
        ctx.fillRect(280, 0, 200, 160);

        // Twinkling multi-hue pixel stars
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const alpha = 0.25 + 0.7 * Math.abs(Math.sin(tick * 0.025 + s.phase));
          ctx.fillStyle =
            i % 4 === 0
              ? `rgba(186, 230, 253, ${alpha.toFixed(2)})`
              : `rgba(254, 240, 195, ${alpha.toFixed(2)})`;
          ctx.fillRect(s.x, s.y, s.size, s.size);
        }

        // Detailed pixel Moon with subtle craters
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(392, 46, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e7d39a";
        ctx.fillRect(385, 40, 4, 3);
        ctx.fillRect(395, 49, 5, 4);
        ctx.fillRect(388, 52, 3, 2);
        ctx.fillStyle = "#100b21";
        ctx.beginPath();
        ctx.arc(398, 41, 12, 0, Math.PI * 2);
        ctx.fill();

        // Slowly drifting translucent night clouds
        for (let c = 0; c < 4; c++) {
          const cx = ((c * 135 + tick * (0.08 + c * 0.02)) % (W + 120)) - 60;
          const cy = 28 + c * 18;
          ctx.fillStyle = "rgba(38, 25, 56, 0.45)";
          ctx.fillRect(Math.round(cx), cy, 56, 6);
          ctx.fillRect(Math.round(cx) + 10, cy - 4, 34, 4);
        }

        // Far jagged mountain range with moonlit silver ridges
        ctx.fillStyle = "#130d21";
        ctx.beginPath();
        ctx.moveTo(0, 178);
        ctx.lineTo(48, 124);
        ctx.lineTo(95, 148);
        ctx.lineTo(155, 108);
        ctx.lineTo(220, 146);
        ctx.lineTo(290, 104);
        ctx.lineTo(355, 142);
        ctx.lineTo(415, 114);
        ctx.lineTo(480, 154);
        ctx.lineTo(480, 270);
        ctx.lineTo(0, 270);
        ctx.closePath();
        ctx.fill();

        // Moonlit ridge highlights
        ctx.strokeStyle = "rgba(226, 232, 240, 0.16)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(48, 124);
        ctx.lineTo(68, 134);
        ctx.moveTo(155, 108);
        ctx.lineTo(176, 122);
        ctx.moveTo(290, 104);
        ctx.lineTo(312, 118);
        ctx.moveTo(415, 114);
        ctx.lineTo(436, 128);
        ctx.stroke();

        // Valley mist band behind the citadel
        const mist = ctx.createLinearGradient(0, 142, 0, 184);
        mist.addColorStop(0, "rgba(148, 163, 184, 0)");
        mist.addColorStop(0.5, "rgba(148, 163, 184, 0.14)");
        mist.addColorStop(1, "rgba(28, 18, 36, 0.35)");
        ctx.fillStyle = mist;
        ctx.fillRect(0, 142, W, 42);

        // Midground rolling hills & dense layered pine forest
        ctx.fillStyle = "#0e0a17";
        ctx.fillRect(0, 170, W, 100);
        for (let tx = 4; tx < W; tx += 10) {
          const th = 12 + ((tx * 13) % 14);
          ctx.fillStyle = tx % 20 === 0 ? "#091712" : "#0c1f18";
          ctx.beginPath();
          ctx.moveTo(tx, 174);
          ctx.lineTo(tx + 5, 174 - th);
          ctx.lineTo(tx + 10, 174);
          ctx.closePath();
          ctx.fill();
        }

        // === ELDORIA ROYAL CITADEL (Detailed Stone Keep, Spires, Buttresses & Stained Glass) ===
        const drawCitadelTower = (
          x: number,
          y: number,
          w: number,
          h: number,
          spireH: number,
          hasBanner: boolean
        ) => {
          // Main masonry body + moonlit right bevel
          ctx.fillStyle = "#21192e";
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "#161021";
          ctx.fillRect(x, y, 4, h);
          ctx.fillStyle = "#312642";
          ctx.fillRect(x + w - 4, y, 4, h);

          // Horizontal stone courses
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          for (let sy = y + 12; sy < y + h; sy += 12) {
            ctx.fillRect(x, sy, w, 1);
          }

          // Crenellated battlements
          ctx.fillStyle = "#2e243e";
          ctx.fillRect(x - 2, y - 3, w + 4, 4);
          for (let bx = x - 2; bx < x + w + 2; bx += 6) {
            ctx.fillRect(bx, y - 7, 4, 4);
          }

          // Conical slate roof with moonlit highlight
          if (spireH > 0) {
            ctx.fillStyle = "#45131f";
            ctx.beginPath();
            ctx.moveTo(x - 3, y - 7);
            ctx.lineTo(x + w / 2, y - 7 - spireH);
            ctx.lineTo(x + w + 3, y - 7);
            ctx.closePath();
            ctx.fill();
            // Right moonlit roof slope
            ctx.fillStyle = "#6b1d2e";
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y - 7 - spireH);
            ctx.lineTo(x + w + 3, y - 7);
            ctx.lineTo(x + w / 2 + 2, y - 7);
            ctx.closePath();
            ctx.fill();

            // Gold finial + fluttering heraldic pennant
            ctx.fillStyle = "#f5d77f";
            ctx.fillRect(x + w / 2, y - 12 - spireH, 1, 6);
            if (hasBanner) {
              const wave = Math.sin(tick * 0.1 + x) > 0 ? 1 : 0;
              ctx.fillStyle = "#991b1b";
              ctx.fillRect(x + w / 2 + 1, y - 12 - spireH + wave, 9, 3);
              ctx.fillStyle = "#f5d77f";
              ctx.fillRect(x + w / 2 + 3, y - 11 - spireH + wave, 3, 1);
            }
          }

          // Glowing arched windows
          for (let wy = y + 12; wy < y + h - 16; wy += 18) {
            const wx = x + Math.floor(w / 2) - 2;
            ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
            ctx.fillRect(wx - 2, wy - 2, 8, 10);
            ctx.fillStyle = "#fde047";
            ctx.fillRect(wx, wy, 4, 6);
          }
        };

        // Flanking outer towers & grand central keep
        drawCitadelTower(104, 114, 24, 68, 20, false);
        drawCitadelTower(132, 98, 28, 84, 26, true);
        drawCitadelTower(164, 86, 32, 96, 28, false);
        drawCitadelTower(200, 68, 52, 114, 40, true); // Grand Sovereign Keep
        drawCitadelTower(256, 86, 32, 96, 28, false);
        drawCitadelTower(292, 98, 28, 84, 26, true);
        drawCitadelTower(324, 114, 24, 68, 20, false);

        // Rose stained-glass window in the Grand Sovereign Keep
        ctx.fillStyle = "#0f0a18";
        ctx.beginPath();
        ctx.arc(226, 98, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(245, 215, 127, 0.75)";
        ctx.beginPath();
        ctx.arc(226, 98, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#991b1b";
        ctx.fillRect(225, 92, 2, 12);
        ctx.fillRect(220, 97, 12, 2);

        // Curtain wall & hanging crimson banners
        ctx.fillStyle = "#1b1426";
        ctx.fillRect(128, 136, 196, 46);
        for (const bx of [150, 180, 272, 302]) {
          ctx.fillStyle = "#7f1d1d";
          ctx.fillRect(bx, 140, 8, 20);
          ctx.fillStyle = "#d4af37";
          ctx.fillRect(bx, 140, 8, 2);
          ctx.fillRect(bx + 2, 146, 4, 4);
        }

        // Arched Gatehouse & Portcullis with warm golden light spilling out
        ctx.fillStyle = "#2b2138";
        ctx.fillRect(208, 138, 36, 44);
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(226, 162, 11, Math.PI, 0);
        ctx.lineTo(237, 182);
        ctx.lineTo(215, 182);
        ctx.closePath();
        ctx.fill();
        // Portcullis iron grate
        ctx.fillStyle = "#1c1917";
        for (let gx = 217; gx <= 235; gx += 4) {
          ctx.fillRect(gx, 154, 1, 14);
        }
        ctx.fillRect(215, 160, 22, 1);

        // Shimmering Moat with rippling tower & moonlight reflections
        const moatGrad = ctx.createLinearGradient(0, 182, 0, 214);
        moatGrad.addColorStop(0, "#080f1d");
        moatGrad.addColorStop(1, "#0d172b");
        ctx.fillStyle = moatGrad;
        ctx.fillRect(0, 182, W, 32);

        for (let ry = 184; ry < 212; ry += 3) {
          const wave = Math.round(Math.sin(tick * 0.06 + ry * 0.5) * 3);
          ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
          ctx.fillRect(214 + wave, ry, 24, 1);
          ctx.fillStyle = "rgba(254, 243, 199, 0.16)";
          ctx.fillRect(384 + wave, ry, 14, 1);
        }

        // Foreground Stone Courtyard, Bridge & Parapet
        ctx.fillStyle = "#1a1421";
        ctx.fillRect(0, 214, W, 56);
        // Stone drawbridge over moat
        ctx.fillStyle = "#2d2336";
        ctx.fillRect(204, 182, 44, 34);
        ctx.fillStyle = "#453752";
        ctx.fillRect(204, 182, 4, 34);
        ctx.fillRect(244, 182, 4, 34);

        // Cobblestone pattern
        for (let cy = 216; cy < 270; cy += 8) {
          for (let cx = (cy % 16 === 0 ? 0 : 8); cx < W; cx += 18) {
            ctx.fillStyle = (cx + cy) % 3 === 0 ? "#241c2d" : "#15101b";
            ctx.fillRect(cx, cy, 15, 6);
          }
        }

        // Twin sentinel silhouettes flanking the bridge
        for (const sx of [194, 256]) {
          ctx.fillStyle = "#09070d";
          ctx.fillRect(sx - 2, 198, 5, 16);
          ctx.fillRect(sx - 1, 194, 3, 4);
          // Halberd
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(sx + 4, 186, 1, 28);
          ctx.fillRect(sx + 3, 186, 3, 4);
        }

        // Foreground iron braziers with flickering fire
        drawPixelTorch(ctx, 44, 216, tick);
        drawPixelTorch(ctx, 132, 222, tick + 5);
        drawPixelTorch(ctx, 348, 222, tick + 9);
        drawPixelTorch(ctx, 436, 216, tick + 13);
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
