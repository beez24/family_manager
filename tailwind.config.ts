import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        hearth: {
          bg: "#FAF7F2",
          surface: "#FFFFFF",
          subtle: "#F3EDE4",
          border: "#E6DDD0",
          ink: "#1E221F",
          muted: "#626761",
          ember: "#C65D3B",
          "ember-dark": "#A84A2C",
          "ember-soft": "#FCEEE8",
          sage: "#3E7A56",
          "sage-soft": "#E8F3EC",
          honey: "#C9822B",
          "honey-soft": "#FDF3E2",
          berry: "#B84A58",
          "berry-soft": "#FBECEE",
          sky: "#3B6E8C",
          "sky-soft": "#E8F1F7",
        },
      },
      fontFamily: {
        sans: [
          "Plus Jakarta Sans",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        serif: [
          "Fraunces",
          "Iowan Old Style",
          "Georgia",
          "Cambria",
          "serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(30, 34, 31, 0.04), 0 4px 12px rgba(30, 34, 31, 0.03)",
        "card-hover": "0 2px 6px rgba(30, 34, 31, 0.06), 0 8px 24px rgba(30, 34, 31, 0.05)",
        float: "0 10px 30px rgba(30, 34, 31, 0.14)",
      },
    },
  },
  plugins: [],
};
export default config;
