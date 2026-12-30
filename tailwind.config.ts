import type { Config } from "tailwindcss";
export default { content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"], theme: { extend: { colors: { ink: "#142c28", forest: "#154b40", mint: "#dcf2e6", paper: "#f6f8f4" } } }, plugins: [] } satisfies Config;
