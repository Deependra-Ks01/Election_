/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#09111f",
        panel: "#101a2d",
        ink: "#e5eefc",
        accent: "#00c16a",
        highlight: "#ff7a18",
        muted: "#7f8aa3"
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(255,255,255,0.06), 0 14px 32px rgba(0,0,0,0.28)"
      },
      fontFamily: {
        display: ["Georgia", "serif"],
        body: ["Trebuchet MS", "sans-serif"]
      }
    }
  },
  plugins: []
};

