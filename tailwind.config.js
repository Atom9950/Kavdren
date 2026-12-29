/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        surface: "#FFFFFF",
        "on-surface": "#09090B",
        "on-surface-muted": "#71717A",
        "on-surface-subtle": "#A1A1AA",
        "surface-tonal": "#F4F4F5",
        "on-surface-tonal": "#09090B",
        "surface-tonal-hover": "#E4E4E7",
        primary: "#09090B",
        "on-primary": "#FFFFFF",
        divider: "#E4E4E7",
        accent: "#FF4D00",
      },
      fontFamily: {
        sans: ["PlusJakartaSans_400Regular"],
        medium: ["PlusJakartaSans_500Medium"],
        semibold: ["PlusJakartaSans_600SemiBold"],
      },
    },
  },
  plugins: [],
};

