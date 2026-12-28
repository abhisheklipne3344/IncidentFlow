import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => {
  // Keep JSX compilation and React on the same runtime even in a development shell.
  if (command === 'build') process.env.NODE_ENV = 'production'
  return { plugins: [react(), tailwindcss()] }
})
