import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "Helvetica", "Arial", "sans-serif"],
        display: ["var(--font-oswald)", "Archivo Narrow", "Arial Narrow", "sans-serif"],
      },
      colors: {
        // Reference-inspired tokens (see globals.css for the full remap)
        brand: {
          50: "#16283d",
          100: "#1d3550",
          200: "#a9cff5",
          300: "#6fa8e8",
          400: "#4691e3",
          500: "#4691e3",
          600: "#3478c1",
          700: "#285b93",
          800: "#285b93",
          900: "#12263c",
          950: "#121212",
        },
        pb: {
          outer: "#1e1e1e",
          surface: "#121212",
          strip: "#285b93",
          link: "#4691e3",
          action: "#3478c1",
          accent: "#ef7622",
          text: "#f2f3f3",
          muted: "#9a9a9a",
          border: "#2a2a2a",
        },
      },
    },
  },
  plugins: [],
};

export default config;
