/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Prompt 8 (design system) replaces these placeholders with the
      // real dark-first token set — don't build on these colors as if
      // they're final.
    },
  },
  plugins: [],
};
