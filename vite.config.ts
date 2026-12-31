import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Rutas relativas: el mismo build sirve en local y en GitHub Pages, bajo /funger_card_game/.
  base: "./",
});
