# Dockerfile - Sistem CPL-OBE (Hardened Alpine Container)
FROM node:22-alpine

# Set direktori kerja
WORKDIR /app

# Atur lingkungan produksi
ENV NODE_ENV=production
ENV PORT=8000

# Salin package.json
COPY package.json ./

# Salin seluruh kode aplikasi
COPY . .

# Buat folder data dan set hak akses agar user non-root 'node' dapat menulis database SQLite
RUN mkdir -p /app/data && chown -R node:node /app

# Eksekusi sebagai user 'node' (Non-Root) untuk mencegah eskalasi hak akses sistem
USER node

# Expose internal container port
EXPOSE 8000

# Inisialisasi seeder saat awal jika belum ada database, lalu jalankan server
CMD ["node", "server.js"]
