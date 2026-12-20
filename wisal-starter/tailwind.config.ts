import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: { colors: { wisal: { ink: "#183B36", green: "#1F7666", sand: "#F5F1E8", gold: "#D6A84F" } } } },
  plugins: []
};
export default config;
