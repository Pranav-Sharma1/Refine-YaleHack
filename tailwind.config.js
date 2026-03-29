/** @type {import('tailwindcss').Config} */
export default {
  prefix: "eco-",
  content: ["./apps/extension/src/**/*.{js,ts,jsx,tsx,html}"],
  theme: {
    extend: {
      colors: {
        eco: {
          leaf: "#ea580c",
          dark: "#0f172a",
          panel: "#1e293b",
        },
      },
      keyframes: {
        "eco-leaf-glow": {
          "0%, 100%": {
            filter: "drop-shadow(0 0 8px #10b981)",
          },
          "50%": {
            filter: "drop-shadow(0 0 14px #34d399)",
          },
        },
        "eco-warn-flash": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
      },
      animation: {
        "eco-leaf-glow": "eco-leaf-glow 2.2s ease-in-out infinite",
        "eco-warn-flash": "eco-warn-flash 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
