# Deploying Olive Connect on an Ubuntu Server VM

```
Browser (your PC) --https://<VM IP>--> nginx :443 (:80 redirects) --(Docker network "web")--> backend :8080 --(TLS, internet)--> MongoDB Atlas
```

- **The VM's IP** (bridged networking) is only used by browsers to reach Nginx on ports 80 and 443.
- **Inside Docker**, Nginx reaches the backend by its Compose service name, `backend:8080`
  (`frontend/nginx.conf`). Never `localhost` (inside a container it means that same container) and
  never the VM's IP.
- Only Nginx publishes a port. The backend is reachable only from Nginx.
- **The database is MongoDB Atlas** (managed, `MONGODB_URI` in `.env`): no database port on the VM,
  encrypted connection, access by account and IP allow-list. Its data and the admin account are
  already there. A local MongoDB container was tried and dropped: MongoDB 7 crashes on start on this
  VM (Ubuntu 26.04 kernel 7.0 under VirtualBox).

| File | Role |
|---|---|
| `docker-compose.yml` | The two services, network, volume, health checks, restart policy, log rotation |
| `.env.example` | Every setting and secret; copied to `.env` (never committed) |
| `frontend/Dockerfile`, `frontend/nginx.conf` | React build served by Nginx, reverse proxy for `/api`, HTTPS |
| `deploy/make-self-signed-cert.sh` | Creates the HTTPS certificate in `deploy/certs/` (never committed) |
| `backend/Dockerfile`, `backend/docker/application.properties` | Spring Boot image; reads everything from the environment |

## 1. Prepare the VM

```bash
# Docker Engine + Compose plugin (official repository)
sudo apt-get update && sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER   # then log out and back in

# Firewall: SSH and the web only
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw enable

ip -4 addr show   # the VM's IP, to open from your PC's browser
```

Note: ports published by Docker bypass UFW rules; that is why only Nginx publishes one.

## 2. Configure and start

```bash
git clone <repository URL> olive-connect && cd olive-connect
cp .env.example .env
nano .env                 # fill every empty value; secrets: openssl rand -hex 32
chmod 600 .env
sh deploy/make-self-signed-cert.sh <VM IP>   # HTTPS certificate, before the first start
docker compose up -d --build --wait
docker compose ps         # backend and nginx: (healthy)
```

Atlas > Network Access must allow the VM's public IP (`curl -s ifconfig.me` on the VM).
Open `https://<VM IP>/` from your PC (`http://` redirects there).

## Everyday commands

```bash
docker compose logs -f nginx            # access log: rt= response time, cache=HIT/MISS
docker compose logs -f backend
git pull && docker compose up -d --build --wait   # deploy a new version
docker compose down      # stop; the imports volume is kept
```

## What Nginx does (frontend/nginx.conf)

- Security: version hidden (`server_tokens off`), security headers, rate limit on `/api/auth/`
  (20/min per IP, burst 10, then 429), hidden files (`.env`, `.git`) refused, upload size capped at 10 MB.
- Performance: gzip, `/assets/` cached by browsers for good (hashed names), `index.html` always
  revalidated, `/api/orchards/map/public` cached 1 min (`X-Cache-Status` header and `cache=` in the log),
  keepalive connections to the backend.

## HTTPS

- Port 80 only answers `301` to `https://` (and `/nginx-health`, the container's health check).
- Port 443: TLS 1.2/1.3 only, modern ciphers, session cache, HTTP/2, HSTS header.
- `COOKIE_SECURE=true` in `.env`: the refresh-token cookie is only sent over HTTPS.

The certificate from `deploy/make-self-signed-cert.sh` is self-signed: the browser warns once
("Not secure / Advanced > Continue"). To get no warning on your own PC, make it with
[mkcert](https://github.com/FiloSottile/mkcert) on the PC instead (`mkcert -install`, then
`mkcert <VM IP>`), and copy the two files to `deploy/certs/fullchain.pem` and `deploy/certs/privkey.pem`
on the VM. With a public domain, use Let's Encrypt and put its files in the same place.

After replacing a certificate: `docker compose restart nginx`.
