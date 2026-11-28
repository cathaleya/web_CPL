# 🛡️ Panduan Deployment Sistem CPL-OBE dengan Docker Compose (Standar Anti-Ransomware)

Panduan ini disusun berdasarkan arsitektur keamanan tingkat tinggi seperti pada proyek `Riset_BIMA/vps_version/deploy` dan `deploy_2`, dirancang khusus untuk memproteksi server dari serangan malware, pemindaian bot otomatis, dan enkripsi Ransomware.

---

## 1. Konsep Arsitektur Keamanan (Anti-Ransomware Sandbox)

1. **Localhost Port Binding (`127.0.0.1:8586:8000`)**:
   Port container **TIDAK PERNAH** diekspos ke `0.0.0.0` (IP Publik). Dari internet luar, port 8586 tertutup rapat sehingga pemindai bot peretas atau ransomware otomatis tidak dapat mendeteksi atau mencoba brute-force service ini.
2. **Container Jail (Isolasi Penuh)**:
   Aplikasi dan database SQLite berjalan di dalam container Linux Alpine yang terisolasi. Jika terjadi celah pada layer aplikasi, peretas terkunci di dalam container dan **tidak memiliki akses** ke Host OS (sistem operasi utama server).
3. **Non-Root Execution (`USER node`)**:
   Aplikasi tidak berjalan sebagai `root`, melainkan sebagai user biasa `node`.
4. **No Privilege Escalation (`security_opt: - no-new-privileges:true`)**:
   Mencegah eskalasi hak akses sistem di dalam container.
5. **Zero External NPM Dependency at Runtime**:
   Menggunakan engine database SQLite bawaan Node.js (`node:sqlite`) dan library client lokal (`public/vendor/`), bebas dari risiko *dependency supply-chain attack* atau paket berbahaya.

---

## 2. Prasyarat di VPS Linux (Ubuntu / Debian)

Jika VPS belum terpasang Docker dan Nginx, jalankan perintah berikut:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose nginx certbot python3-certbot-nginx
sudo systemctl enable --now docker
```

---

## 3. Langkah Instalasi di VPS

### Langkah 1: Unggah atau Clone Folder Proyek ke VPS

Letakkan folder proyek di `/var/www/web_cpl`:

```bash
cd /var/www
# Contoh clone atau salin file:
git clone https://github.com/cathaleya/web_CPL
cd /var/www/web_cpl
```

### Langkah 2: Build dan Jalankan Container Docker

Jalankan Docker Compose dalam mode background (`-d`):

```bash
docker-compose up -d --build
```

### Langkah 3: Periksa Status & Log Container

Pastikan container berjalan dengan status `Up`:

```bash
docker-compose ps
docker-compose logs -f
```

---

## 4. Konfigurasi Domain Publik dengan Nginx Reverse Proxy & SSL Gratis

Agar aplikasi dapat diakses publik dengan aman melalui domain ber-HTTPS (SSL):

### Langkah 1: Pasang Konfigurasi Nginx

Salin file `nginx-cpl.conf` ke direktori Nginx:

```bash
sudo cp nginx-cpl.conf /etc/nginx/sites-available/cpl-obe
sudo nano /etc/nginx/sites-available/cpl-obe
```

*Ganti `server_name` dengan nama domain/subdomain kampus Anda (misal `cpl.kampus.ac.id`).*

### Langkah 2: Aktifkan Site & Reload Nginx

```bash
sudo ln -s /etc/nginx/sites-available/cpl-obe /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### Langkah 3: Pasang Sertifikat SSL HTTPS Gratis (Certbot)

```bash
sudo certbot --nginx -d cpl.kampus.ac.id
```

Pilih opsi **Redirect (2)** agar seluruh traffic HTTP dialihkan otomatis ke HTTPS yang terenkripsi.

---

## 5. Menjalankan di Komputer Lokal (Tanpa Docker)

Untuk pengembangan lokal di laptop/komputer:

```bash
# Inisialisasi database dan seeder data awal
node lib/seed.js

# Jalankan server
node server.js
```

Akses di browser: [http://localhost:8000](http://localhost:8000)
