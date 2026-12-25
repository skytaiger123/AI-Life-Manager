import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {createPublicLife} from './server/life-public.mjs'
export default defineConfig({
  plugins: [react(), tailwindcss(), {name:"local-public-life",configureServer(server){const life=createPublicLife({origin:"http://127.0.0.1:5173"});server.middlewares.use((req,res,next)=>{if(req.url?.startsWith("/api/life/")){if(req.headers.host!=="127.0.0.1:5173"){res.writeHead(403).end();return}void life(req,res);return}next()})}}],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
})
