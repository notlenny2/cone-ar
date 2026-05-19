import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // legacy aliases (kept so existing components don't break)
        abyss: "#06131F",
        deep: "#08233F",
        hull: "#0d2a4f",
        sonar: "#49E7F2",
        ice: "#a8efff",
        frost: "#FFF8E8",
        warning: "#F4BE69",
        // new brand tokens
        navy: "#08233F",
        ink: "#06131F",
        cream: "#FFF8E8",
        strawberry: "#F75B8A",
        strawberryDark: "#E34272",
        waffle: "#F4BE69",
        waffleShadow: "#C9873D",
        sonarCyan: "#49E7F2",
        sonarBlue: "#70B8FF",
        reportBlue: "#CFEFFF",
        truthYellow: "#FFD36B",
        estimateRed: "#FF3B3B",
        mapDark: "#071D24",
      },
      fontFamily: {
        hud: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "monospace"],
      },
      animation: {
        sweep: "sweep 4s linear infinite",
        ping: "sonarPing 2s ease-out infinite",
        pulse: "sonarPulse 2.5s ease-in-out infinite",
        drop: "iceDrop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)",
        scan: "scanLine 1.5s ease-in-out infinite",
      },
      keyframes: {
        sweep: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        sonarPing: {
          "0%": { transform: "scale(0.4)", opacity: "0.9" },
          "100%": { transform: "scale(3.5)", opacity: "0" },
        },
        sonarPulse: {
          "0%, 100%": { opacity: "0.6", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.08)" },
        },
        iceDrop: {
          "0%": { transform: "translateY(-40px) scale(0.5)", opacity: "0" },
          "100%": { transform: "translateY(0) scale(1)", opacity: "1" },
        },
        scanLine: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
