-- Disposable database for the migration drift check (`npm run db:drift`). Prisma wipes it on
-- every run, so nothing of value may ever live in it. Runs once, when the volume is first created.
CREATE DATABASE nutrelia_shadow;
