# HemBudget

En snygg hushållsbudget-app som körs i Docker.

## Snabbstart

### Med Docker Compose (rekommenderat)
```bash
docker compose up -d
```
Öppna sedan http://localhost:3000

### Med Docker direkt
```bash
docker build -t hembudget .
docker run -d -p 3000:3000 -v budget_data:/data --name hembudget hembudget
```

## Funktioner
- 📊 Översikt med KPI-kort (inkomster, utgifter, saldo)
- 📋 Transaktionslista med filtrering per månad och typ
- ➕ Lägg till inkomster och utgifter
- 📈 Kategorisering med visualisering

## Teknikstack
- **Backend**: Node.js + Express
- **Databas**: SQLite (sparas i Docker-volym)
- **Frontend**: Vanilla HTML/CSS/JS

## Data
Databasen sparas i en Docker-volym (`budget_data`) och överlever omstart/uppdatering av containern.
