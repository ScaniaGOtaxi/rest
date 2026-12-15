# QFSR Restprodukter

Daglig kontroll av truckar och traverser. [Öppna appen](https://rest.qfsv.workers.dev).

Kontrollpunkterna är exempel. Stäm av mot maskinernas manualer och era rutiner innan drift. Appen skickar inga automatiska felanmälningar.

## Drift

Cloudflare Worker `rest` använder D1-bindningen `DB`. Gränssnittet och loggan ligger i `worker.mjs`. Rapporthistorik och konton ligger i D1. Databasen är redan initierad. `schema.sql` beskriver tabellerna.

Kör `node test.mjs` med Node.js 24 för att testa behörigheter och lösenordsbyte i en tillfällig databas. Cloudflare Workers Builds kan distribuera från main med `npx wrangler deploy`. Förvara hemligheter i Cloudflare. Lägg aldrig startkoder, lösenord eller rapporter i Git.
