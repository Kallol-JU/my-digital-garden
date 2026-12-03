// import typography from "@tailwindcss/typography";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Newsreader"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
      },
      colors: {
        paper: "#fbfaf8",
        ink: "#1c1917",
        sepia: "#8c6d46",
        muted: "#6b665f",
      },
    },
  },
  plugins: [],
};
