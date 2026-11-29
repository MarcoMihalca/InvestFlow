# Licenta 1 — Aplicație Web pentru Gestiunea Portofoliului Financiar

Aplicație web completă, rulată într-un singur container Docker (`Licenta_1`), pentru administrarea portofoliilor de investiții, înregistrarea tranzacțiilor de cumpărare/vânzare și vizualizarea grafică a evoluției în timp.

- **Adresă locală:** `http://localhost:3000`
- **Container Docker:** `Licenta_1`

---

## Tehnologii folosite și rolul lor

### Frontend (`client/`)
- **React 19 + TypeScript** — interfața web interactivă (pagini de autentificare, dashboard, tabele, formulare modale) cu verificare de tipuri pentru datele financiare.
- **Vite** — bundler rapid pentru compilarea codului TypeScript/React în fișiere statice optimizate (`client/dist`), servite ulterior de backend.
- **Tailwind CSS** — stilizare modernă și responsive (temă dark financiară, carduri KPI, tabele și modale).
- **Chart.js (`react-chartjs-2`)** — generarea graficelor interactive:
  - *Evoluție portofoliu total* (valoare curentă vs. capital investit) cu **marcaje ▲ verzi (cumpărare)** și **▼ roșii (vânzare)**;
  - *Evoluție pe activ individual* (preț istoric, preț mediu de achiziție și marcaje exacte la prețul de execuție);
  - *Alocare portofoliu* (grafic tip Donut pe active).
- **Lucide React** — setul de pictograme din interfață.

### Backend (`server/`)
- **Node.js 22 + Express** — serverul HTTP care expune API-ul REST (`/api/*`) și servește interfața web compilată din `client/dist`.
- **bcryptjs** — criptarea (hashing-ul) parolelor utilizatorilor înainte de salvarea în baza de date.
- **JSON Web Token (`jsonwebtoken`) + `cookie-parser`** — autentificare și menținerea sesiunii (Register, Login, Logout) prin cookie securizat `HTTP-only`.
- **Yahoo Finance Chart API (fetch nativ Node.js)** — preluare automată de cotații live și istoric zilnic pe ultimii 2 ani, atât pentru piețe internaționale (`AAPL`, `NVDA`, `SPY`, `BTC-USD`), cât și pentru **Bursa de Valori București (BVB)** prin simbolurile cu sufix `.RO` (`TLV.RO`, `H2O.RO`, `SNP.RO`, `SNG.RO`, `BRD.RO` etc., exprimate în `RON`), cu fallback automat pentru simboluri personalizate.
- **Mod Demo (Simulare cu Buget Virtual / Paper Trading)** — permite deschiderea unui portofoliu cu o sumă virtuală la alegere (ex. `50.000 RON` sau `10.000 USD`), cumpărarea/vânzarea la prețuri live cu verificare automată a soldului disponibil, depunere/modificare buget și resetare instantă.

### Bază de date & Persistență
- **SQLite (`better-sqlite3`)** — bază de date relațională rapidă, integrată direct în container (fără server separat), cu 4 tabele principale:
  - `users` — conturile utilizatorilor;
  - `portfolios` — portofoliile fiecărui utilizator (nume, monedă, descriere);
  - `transactions` — istoricul de cumpărări (`BUY`) și vânzări (`SELL`);
  - `price_history` — istoricul zilnic al cotațiilor (live sau introduse manual).
- **Volum Docker (`licenta1_data`)** — păstrează fișierul bazei de date (`/app/data/licenta1.db`) chiar și după oprirea sau reconstruirea containerului.

### Infrastructură
- **Docker (build multi-stage) & Docker Compose** — izolează și instalează automat toate dependențele într-un singur container (`Licenta_1`):
  - *Etapa 1 (`client-builder`)*: instalează pachetele frontend și compilează aplicația React;
  - *Etapa 2 (`runtime`)*: instalează dependențele de producție ale serverului Node.js, copiază backend-ul și build-ul frontend și pornește aplicația pe portul `3000`.

---

## Structura proiectului

```text
.
├── Dockerfile                  # Construcția multi-stage a imaginii Docker
├── docker-compose.yml          # Definirea containerului Licenta_1 și a volumului SQLite
├── package.json                # Dependențele backend (Express, SQLite, JWT, bcrypt)
├── server/
│   ├── index.js                # Punctul de intrare Express + servirea frontend-ului
│   ├── db.js                   # Inițializarea SQLite și schema tabelelor
│   ├── auth.js                 # Rute Register, Login, Logout și middleware autentificare
│   ├── marketService.js        # Lista simboluri, sincronizare Yahoo Finance, prețuri manuale
│   ├── portfolioEngine.js      # Calcul P&L, preț mediu, serii zilnice și marcaje Buy/Sell
│   └── routes/portfolios.js    # API CRUD pentru portofolii, tranzacții și date demo
└── client/
    ├── package.json            # Dependențele frontend (React, Vite, Tailwind, Chart.js)
    └── src/
        ├── App.tsx             # Dashboard-ul principal, KPI, tabele și acțiuni
        ├── api.ts              # Clientul HTTP către backend
        ├── types.ts            # Tipurile TypeScript
        └── components/
            ├── AuthView.tsx                # Ecran Login / Register
            ├── PortfolioEvolutionChart.tsx # Grafic evoluție totală + marcaje ▲/▼
            ├── AssetEvolutionChart.tsx     # Grafic pe activ individual + marcaje ▲/▼
            ├── AllocationChart.tsx         # Grafic alocare portofoliu (Donut)
            ├── TransactionModal.tsx        # Formular adăugare/editare cumpărare/vânzare
            ├── PortfolioModal.tsx          # Formular creare/editare portofoliu
            └── PriceModal.tsx              # Formular actualizare manuală preț piață
```

---

## Cum funcționează pe scurt

1. **Autentificare:** utilizatorul își creează cont (`Register`) sau se loghează (`Login`). Serverul verifică datele și setează un cookie JWT `HTTP-only`, folosit automat la toate cererile către API până la `Logout`.
2. **Gestiune portofoliu:** fiecare utilizator poate administra unul sau mai multe portofolii și poate adăuga/edita/șterge tranzacții `BUY`/`SELL`. Serverul validează cronologic tranzacțiile (nu permite vânzarea unei cantități mai mari decât cea deținută la acea dată).
3. **Calcul & grafice:** la afișarea dashboard-ului, `portfolioEngine.js` parcurge cronologic toate tranzacțiile și prețurile zilnice, calculează costul mediu ponderat, profitul realizat/nerealizat și trimite către Chart.js atât seriile de evoluție, cât și coordonatele exacte pentru marcajele de cumpărare (`▲`) și vânzare (`▼`).

---

## Comenzi utile Docker

```powershell
# Pornire / reconstruire container Licenta_1
docker compose up -d --build

# Verificare stare container
docker ps --filter "name=Licenta_1"

# Vizualizare log-uri
docker logs Licenta_1

# Oprire / repornire fără ștergerea datelor
docker compose stop
docker compose start
```
