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

    const W = 640;
    const H = 360;

    const stars = Array.from({ length: 110 }, (_, i) => ({
      x: (i * 97 + 19) % W,
      y: (i * 37 + 7) % 185,
      phase: i * 0.65,
      size: i % 7 === 0 ? 2 : 1,
    }));

    const embers = Array.from({ length: 40 }, (_, i) => ({
      x: (i * 53 + 13) % W,
      y: (i * 41 + 25) % H,
      vy: 0.14 + (i % 5) * 0.05,
      vx: ((i % 3) - 1) * 0.08,
    }));

    const drawPixelTorch = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      t: number,
      scale = 1
    ) => {
      const s = scale;
      ctx.fillStyle = "#4a2a14";
      ctx.fillRect(x - 1 * s, y, 2 * s, 9 * s);
      ctx.fillStyle = "#52525b";
      ctx.fillRect(x - 3 * s, y - 2 * s, 6 * s, 3 * s);
      const flick = Math.sin(t * 0.22 + x) * 1.4;
      const halo = ctx.createRadialGradient(x, y - 4 * s, 1, x, y - 4 * s, (22 + flick) * s);
      halo.addColorStop(0, "rgba(253, 224, 71, 0.35)");
      halo.addColorStop(0.45, "rgba(249, 115, 22, 0.16)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y - 4 * s, (22 + flick) * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ea580c";
      ctx.fillRect(x - 2 * s, y - 6 * s, 4 * s, 4 * s);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(x - 1 * s, y - 7 * s + (Math.round(flick) % 2), 2 * s, 3 * s);
    };

    const render = () => {
      tick += 1;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.imageSmoothingEnabled = false;

      if (scene === "citadel") {
        // === 1. Dramatic Dusk-to-Starlight Sky ===
        const sky = ctx.createLinearGradient(0, 0, 0, 248);
        sky.addColorStop(0, "#05030c");
        sky.addColorStop(0.32, "#130b26");
        sky.addColorStop(0.62, "#2c1638");
        sky.addColorStop(0.84, "#572137");
        sky.addColorStop(1, "#853831");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Subtle diagonal Milky Way starlight band
        for (let i = 0; i < 65; i++) {
          const mx = (i * 11 + 40) % W;
          const my = Math.max(8, Math.min(170, 145 - mx * 0.22 + ((i * 23) % 36) - 18));
          ctx.fillStyle = "rgba(216, 180, 254, 0.14)";
          ctx.fillRect(mx, Math.round(my), 2, 2);
        }

        // Twinkling multi-hue stars
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const alpha = 0.2 + 0.75 * Math.abs(Math.sin(tick * 0.025 + s.phase));
          ctx.fillStyle =
            i % 5 === 0
              ? `rgba(186, 230, 253, ${alpha.toFixed(2)})`
              : i % 6 === 0
                ? `rgba(253, 186, 116, ${alpha.toFixed(2)})`
                : `rgba(254, 243, 199, ${alpha.toFixed(2)})`;
          ctx.fillRect(s.x, s.y, s.size, s.size);
        }

        // === 2. Luminous Harvest Moon & Volumetric Halo ===
        const moonX = 152;
        const moonY = 74;
        const mHalo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
        mHalo.addColorStop(0, "rgba(254, 243, 199, 0.34)");
        mHalo.addColorStop(0.35, "rgba(245, 158, 11, 0.14)");
        mHalo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = mHalo;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 130, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
        ctx.fill();
        // Moon craters
        ctx.fillStyle = "#e6cfa0";
        ctx.fillRect(moonX - 10, moonY - 8, 6, 5);
        ctx.fillRect(moonX + 4, moonY + 5, 7, 6);
        ctx.fillRect(moonX - 6, moonY + 9, 4, 3);
        ctx.fillRect(moonX + 7, moonY - 10, 4, 4);

        // Drifting layered dusk clouds
        for (let c = 0; c < 5; c++) {
          const cx = ((c * 165 + tick * (0.09 + c * 0.015)) % (W + 160)) - 80;
          const cy = 46 + c * 22;
          ctx.fillStyle = "rgba(44, 23, 58, 0.45)";
          ctx.fillRect(Math.round(cx), cy, 78, 7);
          ctx.fillRect(Math.round(cx) + 14, cy - 5, 48, 5);
          ctx.fillStyle = "rgba(245, 158, 11, 0.12)";
          ctx.fillRect(Math.round(cx) + 4, cy + 6, 68, 2);
        }

        // === 3. Far Jagged Mountain Range + Stone Aqueduct ===
        ctx.fillStyle = "#160e26";
        ctx.beginPath();
        ctx.moveTo(0, 236);
        ctx.lineTo(52, 160);
        ctx.lineTo(108, 194);
        ctx.lineTo(176, 140);
        ctx.lineTo(244, 188);
        ctx.lineTo(318, 136);
        ctx.lineTo(395, 186);
        ctx.lineTo(474, 144);
        ctx.lineTo(558, 188);
        ctx.lineTo(640, 152);
        ctx.lineTo(640, 360);
        ctx.lineTo(0, 360);
        ctx.closePath();
        ctx.fill();

        // Warm dusk rim highlights on mountain ridges
        ctx.strokeStyle = "rgba(251, 191, 36, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(176, 140);
        ctx.lineTo(144, 166);
        ctx.moveTo(318, 136);
        ctx.lineTo(286, 164);
        ctx.moveTo(474, 144);
        ctx.lineTo(444, 168);
        ctx.stroke();

        // Distant stone aqueduct spanning the left valley
        ctx.fillStyle = "#1d142c";
        ctx.fillRect(0, 206, 140, 6);
        for (let ax = 8; ax < 135; ax += 20) {
          ctx.fillRect(ax, 212, 6, 26);
        }

        // Valley mist
        const mist = ctx.createLinearGradient(0, 196, 0, 248);
        mist.addColorStop(0, "rgba(216, 180, 254, 0)");
        mist.addColorStop(0.5, "rgba(216, 180, 254, 0.14)");
        mist.addColorStop(1, "rgba(28, 16, 36, 0.45)");
        ctx.fillStyle = mist;
        ctx.fillRect(0, 196, W, 52);

        // Midground dense pine forest
        ctx.fillStyle = "#0e0916";
        ctx.fillRect(0, 226, W, 134);
        for (let tx = 2; tx < W; tx += 11) {
          const th = 16 + ((tx * 17) % 18);
          ctx.fillStyle = tx % 22 === 0 ? "#091813" : "#0c2119";
          ctx.beginPath();
          ctx.moveTo(tx, 234);
          ctx.lineTo(tx + 5, 234 - th);
          ctx.lineTo(tx + 11, 234);
          ctx.closePath();
          ctx.fill();
        }

        // === 4. GRAND ELDORIA ROYAL CITADEL (Cover-Art Centerpiece) ===
        const drawCoverTower = (
          x: number,
          y: number,
          w: number,
          h: number,
          spireH: number,
          banner: boolean,
          roofColor = "#4c1421"
        ) => {
          // Masonry body + moonlight left rim + shadow right
          ctx.fillStyle = "#221830";
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "#37294a";
          ctx.fillRect(x, y, 5, h);
          ctx.fillStyle = "#150e20";
          ctx.fillRect(x + w - 5, y, 5, h);

          // Stone courses & buttress ribs
          ctx.fillStyle = "rgba(0,0,0,0.24)";
          for (let sy = y + 14; sy < y + h; sy += 14) {
            ctx.fillRect(x, sy, w, 1);
          }

          // Corbels & crenellated battlements
          ctx.fillStyle = "#332645";
          ctx.fillRect(x - 3, y - 4, w + 6, 5);
          for (let bx = x - 3; bx < x + w + 2; bx += 7) {
            ctx.fillRect(bx, y - 9, 4, 5);
          }

          // Conical slate spire with warm/moonlit highlight
          if (spireH > 0) {
            ctx.fillStyle = roofColor;
            ctx.beginPath();
            ctx.moveTo(x - 4, y - 9);
            ctx.lineTo(x + w / 2, y - 9 - spireH);
            ctx.lineTo(x + w + 4, y - 9);
            ctx.closePath();
            ctx.fill();
            // Left moonlit slope
            ctx.fillStyle = "rgba(253, 224, 71, 0.14)";
            ctx.beginPath();
            ctx.moveTo(x - 4, y - 9);
            ctx.lineTo(x + w / 2, y - 9 - spireH);
            ctx.lineTo(x + w / 2 - 2, y - 9);
            ctx.closePath();
            ctx.fill();

            // Golden finial + fluttering heraldic pennant
            ctx.fillStyle = "#f5d77f";
            ctx.fillRect(x + w / 2, y - 16 - spireH, 2, 7);
            if (banner) {
              const wave = Math.sin(tick * 0.1 + x) > 0 ? 1 : 0;
              ctx.fillStyle = "#991b1b";
              ctx.fillRect(x + w / 2 + 2, y - 16 - spireH + wave, 12, 4);
              ctx.fillStyle = "#f5d77f";
              ctx.fillRect(x + w / 2 + 4, y - 15 - spireH + wave, 4, 2);
            }
          }

          // Warm glowing arched lancet windows
          for (let wy = y + 14; wy < y + h - 18; wy += 22) {
            const wx = x + Math.floor(w / 2) - 3;
            ctx.fillStyle = "rgba(251, 191, 36, 0.24)";
            ctx.fillRect(wx - 2, wy - 2, 10, 12);
            ctx.fillStyle = "#fde047";
            ctx.fillRect(wx, wy, 6, 8);
          }
        };

        // Positioned around x=110..390 so it stands proudly in full view on the left/center-left!
        drawCoverTower(82, 152, 26, 92, 26, false);
        drawCoverTower(114, 130, 32, 114, 34, true);
        drawCoverTower(152, 112, 38, 132, 38, false);
        drawCoverTower(196, 84, 64, 160, 56, true, "#5b1525"); // Grand Sovereign Keep
        drawCoverTower(266, 112, 38, 132, 38, false);
        drawCoverTower(310, 130, 32, 114, 34, true);
        drawCoverTower(348, 152, 26, 92, 26, false);

        // Grand Rose Stained-Glass Cathedral Window on Sovereign Keep
        ctx.fillStyle = "#0e0816";
        ctx.beginPath();
        ctx.arc(228, 124, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(250, 204, 21, 0.85)";
        ctx.beginPath();
        ctx.arc(228, 124, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#991b1b";
        ctx.fillRect(227, 115, 2, 18);
        ctx.fillRect(219, 123, 18, 2);

        // Curtain wall, arched colonnade & hanging royal crimson banners
        ctx.fillStyle = "#1b1326";
        ctx.fillRect(108, 184, 240, 60);
        for (const bx of [130, 168, 278, 316]) {
          ctx.fillStyle = "#7f1d1d";
          ctx.fillRect(bx, 188, 10, 26);
          ctx.fillStyle = "#d4af37";
          ctx.fillRect(bx, 188, 10, 2);
          ctx.fillRect(bx + 3, 196, 4, 5);
        }

        // Arched Gatehouse & Portcullis with warm golden light spilling out
        ctx.fillStyle = "#2b2038";
        ctx.fillRect(206, 186, 44, 58);
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(228, 216, 14, Math.PI, 0);
        ctx.lineTo(242, 244);
        ctx.lineTo(214, 244);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#1c1917";
        for (let gx = 216; gx <= 240; gx += 5) {
          ctx.fillRect(gx, 206, 1, 18);
        }
        ctx.fillRect(214, 214, 28, 1);

        // === 5. Shimmering Moat, Floating Lanterns & Rippling Reflections ===
        const moatGrad = ctx.createLinearGradient(0, 244, 0, 286);
        moatGrad.addColorStop(0, "#080e1c");
        moatGrad.addColorStop(1, "#0f1a30");
        ctx.fillStyle = moatGrad;
        ctx.fillRect(0, 244, W, 42);

        for (let ry = 246; ry < 284; ry += 3) {
          const wave = Math.round(Math.sin(tick * 0.06 + ry * 0.45) * 3);
          ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
          ctx.fillRect(212 + wave, ry, 32, 1);
          ctx.fillStyle = "rgba(254, 243, 199, 0.18)";
          ctx.fillRect(142 + wave, ry, 20, 1);
        }

        // Drifting golden water lanterns on the moat
        for (const lx of [78, 134, 330, 428]) {
          const bob = Math.round(Math.sin(tick * 0.07 + lx) * 1);
          ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
          ctx.beginPath();
          ctx.arc(lx, 265 + bob, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fde047";
          ctx.fillRect(lx - 1, 263 + bob, 3, 3);
        }

        // === 6. Foreground Stone Causeway, Parapet, Trees & Sentinels ===
        ctx.fillStyle = "#191321";
        ctx.fillRect(0, 286, W, 74);

        // Stone drawbridge over moat
        ctx.fillStyle = "#2d2238";
        ctx.fillRect(202, 244, 52, 46);
        ctx.fillStyle = "#483859";
        ctx.fillRect(202, 244, 5, 46);
        ctx.fillRect(249, 244, 5, 46);

        // Cobblestones
        for (let cy = 288; cy < 360; cy += 9) {
          for (let cx = (cy % 18 === 0 ? 0 : 10); cx < W; cx += 22) {
            ctx.fillStyle = (cx + cy) % 3 === 0 ? "#241b2e" : "#140f1a";
            ctx.fillRect(cx, cy, 18, 7);
          }
        }

        // Foreground Stone Parapet along moat edge
        ctx.fillStyle = "#251c30";
        ctx.fillRect(0, 280, 196, 8);
        ctx.fillRect(260, 280, 380, 8);
        for (let mx = 0; mx < 190; mx += 16) {
          ctx.fillRect(mx, 275, 10, 5);
        }
        for (let mx = 266; mx < W; mx += 16) {
          ctx.fillRect(mx, 275, 10, 5);
        }

        // Ancient gnarled oak tree silhouettes framing far left & far right edges
        ctx.fillStyle = "#08050c";
        ctx.fillRect(0, 120, 22, 240);
        ctx.beginPath();
        ctx.arc(18, 126, 42, 0, Math.PI * 2);
        ctx.arc(46, 146, 28, 0, Math.PI * 2);
        ctx.fill();

        // Twin Royal Sentinels flanking the drawbridge
        for (const sx of [190, 266]) {
          ctx.fillStyle = "#09070d";
          ctx.fillRect(sx - 3, 262, 6, 20);
          ctx.fillRect(sx - 2, 256, 4, 6);
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(sx + 5, 246, 1, 36);
          ctx.fillRect(sx + 4, 246, 3, 5);
        }

        // Foreground iron braziers
        drawPixelTorch(ctx, 56, 284, tick, 1.2);
        drawPixelTorch(ctx, 168, 286, tick + 5, 1.1);
        drawPixelTorch(ctx, 288, 286, tick + 9, 1.1);
        drawPixelTorch(ctx, 590, 284, tick + 13, 1.2);
      } else if (scene === "throne_hall") {
        // Grand Throne Hall pixel backdrop (640x360)
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#120a16");
        bg.addColorStop(1, "#221322");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = "#1c1321";
        ctx.fillRect(0, 0, W, 220);
        ctx.strokeStyle = "rgba(255,255,255,0.03)";
        for (let y = 0; y < 220; y += 20) {
          for (let x = (y % 40 === 0 ? 0 : 20); x < W; x += 40) {
            ctx.strokeRect(x, y, 40, 20);
          }
        }

        for (const wx of [90, 195, 445, 550]) {
          ctx.fillStyle = "#2b1d36";
          ctx.fillRect(wx - 18, 46, 36, 114);
          ctx.beginPath();
          ctx.arc(wx, 46, 18, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = wx < 320 ? "rgba(212, 175, 55, 0.25)" : "rgba(96, 165, 250, 0.22)";
          ctx.fillRect(wx - 13, 50, 26, 104);
          ctx.fillStyle = "rgba(251, 191, 36, 0.06)";
          ctx.beginPath();
          ctx.moveTo(wx - 13, 154);
          ctx.lineTo(wx + 13, 154);
          ctx.lineTo(wx + 38, 280);
          ctx.lineTo(wx - 38, 280);
          ctx.closePath();
          ctx.fill();
        }

        for (let y = 220; y < H; y += 20) {
          for (let x = 0; x < W; x += 32) {
            const even = (x / 32 + Math.floor((y - 220) / 20)) % 2 === 0;
            ctx.fillStyle = even ? "#241826" : "#1a101c";
            ctx.fillRect(x, y, 32, 20);
          }
        }

        ctx.fillStyle = "#5c121b";
        ctx.fillRect(262, 220, 116, 140);
        ctx.fillStyle = "#d4af37";
        ctx.fillRect(262, 220, 3, 140);
        ctx.fillRect(375, 220, 3, 140);

        ctx.fillStyle = "#362738";
        ctx.fillRect(272, 192, 96, 28);
        ctx.fillStyle = "#b48a24";
        ctx.fillRect(304, 140, 32, 52);
        ctx.fillStyle = "#7a1c24";
        ctx.fillRect(310, 150, 20, 32);
        ctx.fillStyle = "#f5d77f";
        ctx.fillRect(315, 134, 10, 6);

        for (const tx of [40, 142, 268, 372, 498, 600]) {
          drawPixelTorch(ctx, tx, 126, tick);
        }
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#120c14");
        bg.addColorStop(1, "#221614");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = "#261812";
        ctx.fillRect(0, 188, W, 172);
        ctx.fillStyle = "#362218";
        ctx.fillRect(0, 185, W, 5);

        drawPixelTorch(ctx, 60, 114, tick);
        drawPixelTorch(ctx, 580, 114, tick);
      }

      for (const p of embers) {
        p.x = (p.x + p.vx + W) % W;
        p.y = (p.y - p.vy + H) % H;
        ctx.fillStyle =
          scene === "citadel" ? "rgba(253, 224, 71, 0.5)" : "rgba(245, 215, 127, 0.35)";
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1.5, 1.5);
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={360}
      style={{ imageRendering: "pixelated" }}
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full object-cover"
    />
  );
}
