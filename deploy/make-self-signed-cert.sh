#!/bin/sh
# Creates the HTTPS certificate Nginx uses (deploy/certs, mounted by docker-compose.yml).
# Usage, on the server:  sh deploy/make-self-signed-cert.sh <server IP or host name>
# Self-signed: browsers show a warning until it is trusted. For a public domain, use Let's Encrypt
# instead and put its fullchain.pem and privkey.pem in deploy/certs.
set -eu

NAME="${1:?usage: sh deploy/make-self-signed-cert.sh <server IP or host name>}"
DIR="$(dirname "$0")/certs"

# Browsers match the certificate on its subjectAltName: IP:... for an address, DNS:... for a name
case "$NAME" in
  *[!0-9.]*) SAN="DNS:$NAME" ;;
  *) SAN="IP:$NAME" ;;
esac

mkdir -p "$DIR"
openssl req -x509 -newkey rsa:2048 -nodes -days 825 -sha256 \
  -subj "/CN=$NAME" -addext "subjectAltName=$SAN" \
  -keyout "$DIR/privkey.pem" -out "$DIR/fullchain.pem"
chmod 600 "$DIR/privkey.pem"

echo "Certificate for $SAN written to $DIR (valid 825 days)."
