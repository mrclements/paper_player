import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
        "../../packages/ui/**/*.{js,ts,jsx,tsx,mdx}"
    ],
    theme: {
        extend: {
            colors: {
                primary: "#1d4ed8",
                secondary: "#64748b",
                background: "#0f172a",
                surface: "#1e293b",
            },
        },
    },
    plugins: [],
};
export default config;
