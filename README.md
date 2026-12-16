# QFSR Restprodukter

Daglig kontroll av truckar och telflar. [Öppna appen](https://rest.qfsv.workers.dev).

Kontrollpunkterna är exempel. Stäm av mot maskinernas manualer och era rutiner innan drift. Appen skickar inga automatiska felanmälningar.

## Drift

Cloudflare Worker `rest` använder D1-bindningen `DB`. Gränssnittet och standardloggan ligger i `app.html`. Kör `node build.mjs` efter ändringar och spara även den genererade filen `page.mjs`. Rapporthistorik och konton ligger i D1. Databasen är redan initierad. `schema.sql` beskriver tabellerna.

Kör `node test.mjs` med Node.js 24 för att testa behörigheter och lösenordsbyte i en tillfällig databas. Cloudflare Workers Builds kan distribuera från main med `npx wrangler deploy`. Förvara hemligheter i Cloudflare. Lägg aldrig startkoder, lösenord eller rapporter i Git.

## Administration

- User fyller i kontrollkort och ser egna fel, rapporter och kalkylark.
- Admin ser alla rapporter och kan registrera åtgärder, fordon, bilder, grupper, förare och frågor.
- Superadmin sköter även inloggningskonton, roller, menyordning och logotyp.
- Förarregistret ger namnförslag. Det ger ingen inloggning.
- Fel följs upp per kontrollkort. Markera kortet som åtgärdat först när alla fel har hanterats. Historiken finns kvar under Alla.
- Rapportkalkylarket kan filtreras och exporteras som semikolonseparerad CSV. Ingen extern delning sker.
- migration.sql har körts på qfsr-rest. Den lägger till register, fordonsbilder och åtgärder. Tidigare kontrollkort ligger kvar.

## Gästkontroll

Utan inloggning visas gruppnamn och kontrollfrågor. Föraren skriver sitt namn och maskin-ID manuellt. Uppgifterna är självrapporterade. En gäst får ett kort per start, giltigt i två timmar. Efter inskickning kan ett nytt kort påbörjas. Gäster ser inga sparade rapporter eller register. Konton och behörigheter gäller som tidigare vid inloggning.

## Menyer
Efter inloggning öppnas Kontrollkort som standard. Kontrollkort visar inskickade kontroller. Förarnas kontrollkort öppnar formuläret. Superadmin kan under Menyordning flytta grupper och menyval och dölja flikar separat för dator och mobil. Dolda flikar kan nås via direktlänk med rätt behörighet. Inställningar för logotypen finns i sidhuvudet.

## Maskintimmar och översikt

Truck har maskintimmar som standard. Använd Fordonsgrupper för att ändra detta. Ett timvärde är en avläsning av en löpande räknare. Lämna tomt om värdet saknas. Under Mätarrapportering kan arbetsledningen lägga in separata avläsningar, bevaka saknade värden och ange sista arbetsdag. Datumet gör avläsning obligatorisk på kontrollkort från och med den dagen till månadens slut. Ingen extern avisering sker.

Månadsförändringen använder sista avläsningen i två intilliggande månader. Saknade eller sjunkande värden markeras. Inskickade kort, statistik och export följer kontots läsrättigheter. Separata mätarrapporter visas i kalkylarket men räknas inte som daglig kontroll. Gröna kort visar registrerade kontroller även när fel finns. Felstatus gäller hela kontrollkortet.

Gränssnittet för uppföljning och Excel-exporten har anpassats från QFSV. Appen läser och skriver enbart sin egen D1-databas. Manifestet möjliggör installation där webbläsaren erbjuder det. Internet krävs.
