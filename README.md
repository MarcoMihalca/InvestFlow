# InvestFlow (Licenta 1) — Aplicație Web pentru Gestiunea Portofoliului Financiar

Aplicație web completă, rulată într-un singur container Docker (`Licenta_1`), pentru administrarea portofoliilor de investiții, simulare cu bani virtuali (Mod Demo), cotații live Yahoo Finance (inclusiv BVB România) și analiză grafică cu marcaje de cumpărare/vânzare și indicatori tehnici.

- **URL local:** `http://localhost:3000`
- **Container Docker:** `Licenta_1`

---

## Cum pornești aplicația (How to Launch)

### Cerințe preliminare
- **Docker Desktop** instalat și pornit. *(Nu este necesar să instalezi Node.js sau SQLite local — totul se instalează automat în container.)*

### Pornire rapidă
1. Pornește **Docker Desktop**.
2. Deschide un terminal în folderul proiectului și rulează:
   ```powershell
   docker compose up -d --build
   ```
   *(La pornirile ulterioare, dacă nu ai modificat codul, poți rula simplu `docker compose up -d` sau `docker compose start`.)*
3. Așteaptă câteva secunde ca statusul containerului să devină `healthy`, apoi deschide în browser:
   **http://localhost:3000**

---

## Cont de test preconfigurat (Test Account)

La pornirea aplicației, serverul creează automat (dacă nu există deja) un cont de test cu următoarele portofolii preconfigurate:

- **Email:** `demo@investflow.ro`
- **Parolă:** `demo1234`

Portofolii incluse automat în contul de test:
- **`100$`** *(USD)* — Netflix (`NFLX`, $20), Amazon (`AMZN`, $50), Cloudflare (`NET`, $30)
- **`500$`** *(USD)* — Aur (`GLD`, $150), SpaceX via Destiny Tech100 (`DXYZ`, $150), Micron (`MU`, $200)
- **`1000$`** *(USD)* — Meta (`META`), Tesla (`TSLA`), Apple (`AAPL`), Qualcomm (`QCOM`), Intel (`INTC`), AMD (`AMD`) și NVIDIA (`NVDA`)
- **`100$ (LAST)`**, **`500$ (LAST)`**, **`1000$ (LAST)`** *(USD)* — aceleași alocări, cu toate achizițiile efectuate recent (acum 3 zile) la prețurile live Yahoo Finance
- **`Portofoliu Global (USD)`** — acțiuni SUA, ETF și Crypto cu cumpărări & vânzări
- **`Cont Demo BVB (RON)`** — Mod Demo cu buget virtual de `50.000 RON` pe BVB România

> **Notă despre baza de date:** Fișierul SQLite (`licenta1.db`) **nu este urcat pe GitHub** (este exclus în `.gitignore`), ci rămâne stocat **strict local în volumul Docker (`licenta1_data`)**. Oricine clonează proiectul și rulează `docker compose up -d --build` va primi automat o bază de date locală curată cu acest cont de test preconfigurat (`server/seed.js`).

### Oprire, repornire și log-uri
```powershell
# Verificare stare container
docker ps --filter "name=Licenta_1"

# Vizualizare log-uri server
docker logs Licenta_1

# Oprire container (baza de date SQLite rămâne salvată în volumul licenta1_data)
docker compose stop

# Repornire rapidă
docker compose start

# Reconstruire completă după modificări în cod
docker compose up -d --build
```

---

## Cum folosești aplicația (How to Use)

1. **Autentificare (`Register` / `Login` / `Logout`):**
   - La prima deschidere, intră pe tab-ul **Creează cont** (*Create Account*), introdu nume, email și parolă (minim 6 caractere) — vei fi autentificat automat și vei primi un portofoliu implicit.
   - Poți schimba oricând limba (**`RO` ↔ `EN`**) și tema (**Albă / Întunecată**) din butoanele din colțul dreapta-sus, atât din pagina de login, cât și din dashboard.

2. **Portofoliu Standard vs. Mod Demo (Buget Virtual / Paper Trading):**
   - **Portofoliu Standard:** urmărești tranzacțiile reale de cumpărare/vânzare pe unul sau mai multe portofolii (`RON`, `USD`, `EUR`, `GBP`).
   - **Mod Demo (`Cont Demo Nou`):** creezi un cont cu o sumă virtuală la alegere (ex. `50.000 RON` pentru BVB sau `10.000 USD` pentru SUA/Crypto), cumperi/vinzi la prețuri live cu verificare automată a soldului disponibil, poți depune fonduri virtuale suplimentare sau poți reseta contul oricând.
   - Pentru testare rapidă, în portofoliul gol poți apăsa **Încarcă portofoliu exemplu** (sau **Încarcă exemplu BVB România** pe portofoliile în `RON`).

3. **Adăugare tranzacții (Cumpărare / Vânzare):**
   - Apasă **+ Tranzacție / + Investește** și alege un simbol din listă sau introdu orice ticker valid Yahoo Finance:
     - **BVB România (`RON`):** `TLV.RO`, `H2O.RO`, `SNP.RO`, `SNG.RO`, `BRD.RO`, `EL.RO`, `FP.RO`, `DIGI.RO`, `TGN.RO`
     - **Acțiuni SUA / ETF / Crypto:** `AAPL`, `MSFT`, `NVDA`, `SPY`, `QQQ`, `VWCE.DE`, `BTC-USD`, `ETH-USD`
   - Prețul curent este preluat **live de la Yahoo Finance** (utilizatorul nu poate modifica manual prețul pieței), iar comisionul de broker este calculat automat de server (**`0.15%`**).
   - În Mod Demo ai butoane rapide de alocare (**25% / 50% / 75% / Max**).

4. **Grafice interactive, Zoom/Pan și Indicatori Tehnici (`/`):**
   - **Marcaje pe grafic:** triunghiurile verzi (**▲**) indică cumpărările, iar triunghiurile roșii (**▼**) indică vânzările; trecerea cu mouse-ul afișează detalii complete.
   - **Zoom & Pan:** folosește **rotița mouse-ului** pentru Zoom In/Out, **click + drag** stânga/dreapta pentru a naviga pe axa timpului sau butoanele **`+` / `−` / `Reset`** din colțul graficului.
   - **Scurtătură `/` (Indicatori Tehnici):** apasă tasta **`/`** oriunde pe dashboard (sau butonul **Indicatori /**) pentru a deschide pop-up-ul de căutare și a activa instant:
     - *Overlay pe grafic:* `SMA 20`, `SMA 50`, `EMA 12`, `EMA 26`, `Bollinger Bands (20, 2σ)`
     - *Oscilatori sincronizați sub grafic:* `RSI (14)` (70/30) și `MACD (12, 26, 9)` (linie + Signal + histogramă)
     - *Marcaje:* `Buy / Sell (▲/▼)`, `High / Low` (maxim/minim perioadă), `Cost mediu / Capital investit`.
   - Din tabelul **Istoric Tranzacții** poți filtra, edita, șterge sau face **Export CSV**.

---

## Tehnologii folosite și rolul lor

### Frontend (`client/`)
- **React 19 + TypeScript** — interfața web interactivă cu verificare strictă de tipuri.
- **Vite** — compilare rapidă în fișiere statice optimizate (`client/dist`).
- **Tailwind CSS v4** — stilizare responsive cu suport pentru **temă Dark și temă Light (Albă)** și internaționalizare **RO / EN**.
- **Chart.js (`react-chartjs-2` + `chartjs-plugin-zoom`)** — grafice interactive cu zoom, pan, marcaje ▲/▼, indicatori overlay, sub-grafice RSI/MACD și grafic Donut de alocare.
- **Lucide React** — pictograme UI.

### Backend (`server/`)
- **Node.js 22 + Express** — API REST (`/api/*`) + servirea interfeței React.
- **bcryptjs** — hashing securizat al parolelor.
- **JSON Web Token (`jsonwebtoken`) + `cookie-parser`** — autentificare cu cookie `HTTP-only`.
- **Yahoo Finance Chart API (fetch nativ Node.js)** — cotații live și istoric zilnic până la **5 ani în urmă** pentru piețe globale și **BVB România (`.RO`)**.

### Bază de date & Infrastructură
- **SQLite (`better-sqlite3`)** — bază de date relațională embedded (`users`, `portfolios`, `transactions`, `price_history`) stocată persistent în volumul Docker `licenta1_data`.
- **Docker (multi-stage build) & Docker Compose** — construiește frontend-ul și rulează aplicația complet izolată în containerul `Licenta_1` pe portul `3000`.

---

## Structura proiectului

```text
.
├── Dockerfile                          # Construcție multi-stage (React + Node.js + SQLite)
├── docker-compose.yml                  # Configurare container Licenta_1 și volum persistent
├── package.json                        # Dependențe backend
├── server/
│   ├── index.js                        # Server Express + servire statică frontend
│   ├── db.js                           # Schema SQLite și migrări automate
│   ├── seed.js                         # Creare automată cont de test (demo@investflow.ro)
│   ├── auth.js                         # Rute Register, Login, Logout + middleware JWT
│   ├── marketService.js                # Preluare live & istoric 5y Yahoo Finance (incl. BVB .RO)
│   ├── portfolioEngine.js              # Calcul P&L, comision automat 0.15%, serii zilnice & marcaje
│   └── routes/portfolios.js            # API portofolii, tranzacții, Mod Demo și cotații live
└── client/
    ├── package.json                    # Dependențe frontend (React, Vite, Tailwind, Chart.js, Zoom)
    └── src/
        ├── App.tsx                     # Dashboard principal, KPI, scurtătură "/", tabele & acțiuni
        ├── api.ts                      # Client HTTP către API
        ├── types.ts                    # Tipuri TypeScript
        ├── context/
        │   └── PreferencesContext.tsx  # Stare globală limbă (RO/EN) și temă (Dark/Light)
        ├── i18n/
        │   └── translations.ts         # Dicționare complete RO și EN
        ├── utils/
        │   ├── format.ts               # Formatare monede, procente, date
        │   └── indicators.ts           # Calcul SMA, EMA, Bollinger, RSI (14), MACD (12,26,9), High/Low
        └── components/
            ├── AuthView.tsx                # Pagina Login / Register
            ├── PortfolioEvolutionChart.tsx # Grafic portofoliu + marcaje ▲/▼ + zoom/pan + indicatori
            ├── AssetEvolutionChart.tsx     # Grafic activ individual + marcaje ▲/▼ + zoom/pan + indicatori
            ├── OscillatorPanels.tsx        # Sub-grafice sincronizate RSI (14) și MACD
            ├── IndicatorsModal.tsx         # Pop-up rapid "/" pentru indicatori și marcaje
            ├── AllocationChart.tsx         # Grafic alocare portofoliu (Donut)
            ├── TransactionModal.tsx        # Formular Buy/Sell cu preț live și comision automat
            ├── PortfolioModal.tsx          # Creare/editare portofoliu (Standard / Demo)
            └── DemoCashModal.tsx           # Administrare buget virtual în Mod Demo
```
