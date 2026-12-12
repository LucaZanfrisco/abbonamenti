import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Su GitHub Pages l'app vive in https://lucazanfrisco.github.io/abbonamenti/
  base: command === 'build' ? '/abbonamenti/' : '/',
  // host: true rende l'app raggiungibile anche dal telefono sulla stessa rete Wi-Fi.
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
}))
