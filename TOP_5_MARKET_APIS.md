# Top 5 API-uri Gratuite pentru Date de Bursă

Acest document prezintă cele mai bune 5 API-uri gratuite pentru preluarea cotațiilor, istoricului de prețuri și datelor financiare ale companiilor listate la bursă — util atât pentru dezvoltarea aplicației **InvestFlow**, cât și pentru analiza comparativă din lucrarea de licență.

---

## 1. Yahoo Finance (Chart API / `yahoo-finance2` / `yfinance`)
**Folosit în prezent în InvestFlow.**

- **Ce oferă gratuit:** cotații curente, istoric zilnic OHLCV pe 5–10+ ani, acțiuni **SUA (NASDAQ, NYSE)**, **România (BVB cu sufix `.RO`)**, ETF-uri europene/americane, mărfuri (`GLD`, `GC=F`) și Crypto (`BTC-USD`).
- **Autentificare:** Nu necesită cheie API.
- **Avantaje:**
  - Acoperire globală excelentă, inclusiv **Bursa de Valori București (BVB)** gratuit;
  - Format JSON simplu și rapid, ideal pentru prototipuri și aplicații educaționale.
- **Limitări:**
  - API neoficial (fără SLA garantat); la volume foarte mari de cereri poate aplica *rate-limiting*.
- **Exemplu endpoint:** `https://query1.finance.yahoo.com/v8/finance/chart/AAPL?range=5y&interval=1d`

---

## 2. Finnhub (`finnhub.io`)
Cel mai bun API oficial gratuit pentru **cotații real-time SUA + știri și date de companie**.

- **Ce oferă gratuit:** cotații în timp real (REST + **WebSocket**) pentru piața SUA, profilul companiilor, știri financiare, calendar raportări (*earnings*), recomandări analiști și metrici financiare de bază.
- **Autentificare:** Cheie API gratuită (înregistrare rapidă).
- **Limite plan gratuit:** ~**60 cereri / minut**.
- **Avantaje:**
  - Foarte rapid, documentație excelentă, suport WebSocket pentru actualizări instant pe grafic;
  - Excelent pentru a adăuga secțiuni de **Știri** sau **Date Fundamentale (P/E, Market Cap)** în aplicație.
- **Limitări:**
  - Pe planul gratuit, bursele internaționale (ex. BVB) nu sunt incluse (doar SUA, Forex, Crypto).

---

## 3. Twelve Data (`twelvedata.com`)
Un API oficial modern, ideal pentru **serii de timp și analiză tehnică**.

- **Ce oferă gratuit:** date istorice zilnice și intraday (1min, 5min, 1h, 1day), cotații curente pentru acțiuni SUA, ETF-uri, Forex, Crypto și peste 100 de **indicatori tehnici gata calculați** (SMA, EMA, RSI, MACD, Bollinger).
- **Autentificare:** Cheie API gratuită.
- **Limite plan gratuit:** **800 cereri / zi** (maxim **8 cereri / minut**).
- **Avantaje:**
  - Răspunsuri JSON curate și consistente;
  - Permite cereri *batch* (mai multe simboluri într-un singur apel).
- **Limitări:**
  - Bursele europene secundare (inclusiv BVB) necesită abonament plătit.

---

## 4. Alpha Vantage (`alphavantage.co`)
Unul dintre cele mai cunoscute API-uri oficiale pentru proiecte academice și analiză fundamentală.

- **Ce oferă gratuit:** serii istorice zilnice/săptămânale/lunare, indicatori tehnici, date fundamentale detaliate (*Income Statement*, *Balance Sheet*, *Cash Flow*, *EPS*), Forex, Crypto și sentiment din știri.
- **Autentificare:** Cheie API gratuită.
- **Limite plan gratuit:** **25 cereri / zi** (necesită caching local în baza de date).
- **Avantaje:**
  - Foarte bogat în date fundamentale pentru evaluarea companiilor;
  - Bine documentat și stabil.
- **Limitări:**
  - Limita de 25 cereri/zi este mică fără un strat de cache (ex. SQLite).

---

## 5. Polygon.io (`polygon.io`)
API oficial de nivel profesional/instituțional pentru piața americană.

- **Ce oferă gratuit:** date istorice zilnice (End-of-Day) curate pe ultimii **2 ani** pentru toate acțiunile SUA, detalii despre companii, dividende, stock splits și agregări OHLCV.
- **Autentificare:** Cheie API gratuită.
- **Limite plan gratuit:** **5 cereri / minut**.
- **Avantaje:**
  - Calitate excelentă a datelor, structură profesională, ideal pentru backtesting pe piața SUA.
- **Limitări:**
  - Pe planul gratuit nu oferă prețuri în timp real (doar date de la închiderea zilei) și acoperă exclusiv piața SUA.

---

## Tabel Comparativ Rapid

| API | Cheie API | Limite Gratuit | Piețe SUA | BVB (`.RO`) | Știri / Fundamentale | Ideal pentru |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1. Yahoo Finance** | Nu | Necontorizat (soft limit) | Da | **Da** | Parțial | **Acoperire completă (SUA + BVB + ETF + Crypto)** |
| **2. Finnhub** | Da | 60 req / min | Da (Real-time) | Nu | **Da (Excelent)** | Real-time SUA (WebSocket) + știri + metrici |
| **3. Twelve Data** | Da | 800 req / zi (8/min) | Da | Nu (plătit) | Limitat | Serii intraday + indicatori tehnici |
| **4. Alpha Vantage** | Da | 25 req / zi | Da | Limitat | **Da (Bilant/EPS)** | Analiză fundamentală + caching local |
| **5. Polygon.io** | Da | 5 req / min | Da (EOD 2 ani) | Nu | Dividende / Splits | Date curate SUA & backtesting |

---

## Recomandare pentru InvestFlow (și secțiunea de „Dezvoltări ulterioare” din licență)
- **Yahoo Finance** rămâne cea mai bună alegere principală gratuită deoarece este **singura sursă din top care oferă gratuit atât piața americană (NASDAQ/NYSE), cât și BVB România (`.RO`)**, fără chei API și cu istoric de 5 ani.
- Ca **extensie viitoare**, aplicația poate integra **Finnhub** ca sursă secundară pentru știri financiare, indicatori fundamentali (*P/E Ratio*, *Market Cap*) și flux WebSocket în timp real pe acțiunile din SUA.
