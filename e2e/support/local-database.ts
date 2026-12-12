// The docker-compose.yml database (`npm run db:up`). The password is the local-only dummy from
// that file; CI passes its own service-container URLs instead.
export const LOCAL_DATABASE_URL =
  "postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia";
