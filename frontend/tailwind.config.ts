import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#0d0b10",
        parchment: "#e8dcc4",
        gold: {
          DEFAULT: "#d4af37",
          dim: "#9a7b2c",
          bright: "#f5d77f",
        },
        crimson: "#7a1c24",
      },
      fontFamily: {
        serif: ["var(--font-cinzel)", "Georgia", "Cambria", "Times New Roman", "serif"],
        body: ["var(--font-cormorant)", "Georgia", "Cambria", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
