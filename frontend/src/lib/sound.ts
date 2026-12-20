"use client";

class RoyalSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = "triangle", gainVal = 0.08) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playDoorTransition() {
    this.playTone(196, 0.18, "triangle", 0.09);
    setTimeout(() => this.playTone(293.66, 0.22, "sine", 0.06), 70);
  }

  playMessageChime() {
    this.playTone(523.25, 0.12, "sine", 0.05);
    setTimeout(() => this.playTone(659.25, 0.16, "sine", 0.05), 60);
  }

  playRoyalFanfare() {
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.25, "triangle", 0.07), idx * 90);
    });
  }
}

export const soundEngine = new RoyalSoundEngine();
