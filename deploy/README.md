# Deploying Olive Connect on an Ubuntu Server VM

```
Browser (your PC) --http://<VM IP>--> nginx :80 --(Docker network "web")--> backend :8080 --(network "data", internal)--> mongo :27017
```

- **The VM's IP** (bridged networking) is only used by browsers to reach Nginx on `HTTP_PORT`.
- **Inside Docker**, containers reach each other by Compose service name: Nginx → `backend:8080`
  (`frontend/nginx.conf`), backend → `mongo:27017` (`MONGODB_URI` built in `docker-compose.yml`).
  Never `localhost` (inside a container it means that same container) and never the VM's IP.
- Only Nginx publishes a port. MongoDB is on an internal network, with no published port and no route out.

| File | Role |
|---|---|
| `docker-compose.yml` | The three services, networks, volumes, health checks, restart policy, log rotation |
| `.env.example` | Every setting and secret; copied to `.env` (never committed) |
| `frontend/Dockerfile`, `frontend/nginx.conf` | React build served by Nginx, reverse proxy for `/api` |
| `backend/Dockerfile`, `backend/docker/application.properties` | Spring Boot image; reads everything from the environment |
| `deploy/mongo/init/01-create-app-user.sh` | Creates the backend's MongoDB account (readWrite on its database only) on the first start |

## 1. Prepare the VM

```bash
# MongoDB 5+ needs the AVX CPU instruction. No output = the VM doesn't expose it
# (common on Windows when Hyper-V/WSL2 is on): set MONGO_VERSION=4.4 in .env
# (otherwise mongo stops with "Illegal instruction"), or turn Hyper-V off on the host.
grep -o -m1 avx /proc/cpuinfo

# Docker Engine + Compose plugin (official repository)
sudo apt-get update && sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER   # then log out and back in

# Firewall: SSH and the web only
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw enable

ip -4 addr show   # the VM's IP, to open from your PC's browser
```

Note: ports published by Docker bypass UFW rules; that is why only Nginx publishes one.

## 2. Configure and start

```bash
git clone <repository URL> olive-connect && cd olive-connect
cp .env.example .env
nano .env                 # fill every empty value; secrets: openssl rand -hex 32
chmod 600 .env
docker compose up -d --build --wait
docker compose ps         # mongo, backend and nginx: (healthy)
```

Open `http://<VM IP>/` from your PC.

## 3. Bring the existing data (and the admin account)

A new database is empty, and nothing in the app creates the first admin. Copy the current
database (Atlas) into the container once, from the VM:

```bash
# Dump from Atlas (needs the VM's public IP allowed in Atlas Network Access)
docker run --rm -v "$PWD/dump:/dump" mongo:7.0 mongodump --uri "<Atlas URI>/oliveconnect" --out /dump

# Restore into the container, with the root account from .env
docker compose cp dump/oliveconnect mongo:/tmp/oliveconnect
docker compose exec mongo sh -c 'mongorestore -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db "$MONGO_APP_DATABASE" /tmp/oliveconnect'
rm -rf dump
docker compose restart backend
```

## Everyday commands

```bash
docker compose logs -f nginx            # access log: rt= response time, cache=HIT/MISS
docker compose logs -f backend
git pull && docker compose up -d --build --wait   # deploy a new version
# (MongoDB 4.4: "mongo" instead of "mongosh")
docker compose exec mongo sh -c 'mongosh -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD"'

# Backup of the database volume
docker compose exec mongo sh -c 'mongodump -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip' > backup-$(date +%F).archive.gz
```

`docker compose down` keeps the data; `docker compose down -v` **deletes the database volume**.

## What Nginx does (frontend/nginx.conf)

- Security: version hidden (`server_tokens off`), security headers, rate limit on `/api/auth/`
  (20/min per IP, burst 10, then 429), hidden files (`.env`, `.git`) refused, upload size capped at 10 MB.
- Performance: gzip, `/assets/` cached by browsers for good (hashed names), `index.html` always
  revalidated, `/api/orchards/map/public` cached 1 min (`X-Cache-Status` header and `cache=` in the log),
  keepalive connections to the backend.

## HTTPS (later)

1. Put `fullchain.pem` and `privkey.pem` in `deploy/certs/` (never committed).
2. `docker-compose.yml`: uncomment the 443 port and the `deploy/certs` volume.
3. `frontend/nginx.conf`: uncomment the redirect and the 443 server block.
4. `.env`: `COOKIE_SECURE=true`, then `docker compose up -d --build`.
5. `sudo ufw allow 443/tcp`.
