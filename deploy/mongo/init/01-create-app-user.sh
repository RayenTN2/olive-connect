# Runs once, when the mongo-data volume is empty (first start). Creates the account the backend
# uses: read and write on the application database only, never the root account.
# Values come from docker-compose.yml (MONGO_APP_*), themselves read from .env.
# Sourced by the image's entrypoint: "${mongo[@]}" is its shell (mongosh on 5.0+, mongo on 4.4),
# already logged in as root. Passwords are hex (see .env.example), so they are safe inside quotes.
"${mongo[@]}" "$MONGO_APP_DATABASE" <<EOJS
db.createUser({
  user: '$MONGO_APP_USERNAME',
  pwd: '$MONGO_APP_PASSWORD',
  roles: [{ role: 'readWrite', db: '$MONGO_APP_DATABASE' }],
});
EOJS
