/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#151A21",
        navy: "#12233D",
        "navy-light": "#1D3A5F",
        signal: "#FF5A1F",
        "signal-dark": "#D9450F",
        verified: "#1F7A4D",
        amber: "#C98A1F",
        paper: "#F7F5F1",
        line: "#E3DED4",
      },
      fontFamily: {
        display: ["'Noto Serif'", "'Noto Serif Devanagari'", "serif"],
        body: ["'Noto Sans'", "'Noto Sans Devanagari'", "sans-serif"],
      },
      maxWidth: { prose: "68ch" },
    },
  },
  plugins: [],
};
