/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        saathi: {
          teal: "#0D7377",
          amber: "#FFC107",
          sos: "#D32F2F",
          safe: "#4CAF50",
        },
      },
    },
  },
  plugins: [],
};
