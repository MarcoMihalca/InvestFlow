# Top 10 API-uri pentru Știri Financiare, Geopolitice și Analiză Fundamentală

Acest document reunește cele mai bune 10 API-uri (cu planuri gratuite sau complet gratuite) pentru colectarea știrilor despre bursă, economie și evenimente globale — ca bază pentru **analiză fundamentală, analiză de sentiment și recomandări automate de rebalansare a portofoliului** în **InvestFlow**.

---

## 1. Finnhub News API (`finnhub.io`)
Cel mai echilibrat API gratuit pentru **știri pe companii individuale + știri generale de piață**.

- **Ce oferă:** știri filtrate exact pe ticker (`AAPL`, `NVDA`, `TSLA` etc.), știri pe categorii (`general`, `forex`, `crypto`, `merger`), plus date fundamentale de bază și calendar *earnings*.
- **Plan gratuit:** **60 cereri / minut** (foarte generos).
- **De ce ajută la rebalansare:** detectează rapid știri specifice unei companii din portofoliu (raportări trimestriale, procese, lansări, achiziții).

---

## 2. Alpha Vantage — News & Sentiment API (`alphavantage.co`)
Unul dintre cele mai valoroase API-uri pentru **analiză de sentiment gata calculată cu AI**.

- **Ce oferă:** articole financiare din surse majore + **scor de sentiment per articol și per ticker** (*Bullish*, *Somewhat Bullish*, *Neutral*, *Somewhat Bearish*, *Bearish*), plus filtrare pe topic-uri macro (*economy_fiscal*, *economy_monetary*, *energy_transportation*, *technology*).
- **Plan gratuit:** **25 cereri / zi** (recomandat cu caching în SQLite).
- **De ce ajută la rebalansare:** îți oferă direct scor numeric de sentiment fără să antrenezi propriul model NLP.

---

## 3. Marketaux (`marketaux.com`)
API dedicat 100% **știrilor financiare globale cu identificare automată de entități și sentiment**.

- **Ce oferă:** știri financiare agregate global, mapate automat pe simboluri bursiere, industrii și țări, împreună cu scor de sentiment (`-1` la `+1`).
- **Plan gratuit:** **100 cereri / zi**.
- **De ce ajută la rebalansare:** ideal pentru a agrega sentimentul pe sectoare (ex. semiconductori: `NVDA`, `AMD`, `INTC`, `MU`, `QCOM`) și a detecta riscul de concentrare sectorială.

---

## 4. GDELT Project API (`gdeltproject.org`)
**100% gratuit, fără cheie API** — monitorizează în timp real **evenimentele globale și geopolitice**.

- **Ce oferă:** indexează știrile din toată lumea (peste 100 de limbi, inclusiv română) despre conflicte geopolitice, sancțiuni comerciale, tarife vamale, crize energetice, alegeri și lanțuri de aprovizionare, oferind scoruri de ton (*Average Tone*) și volum de acoperire mediatică.
- **Plan gratuit:** **Complet gratuit / Open Data**.
- **De ce ajută la rebalansare:** surprinde șocurile macro din „viața reală” (ex. tensiuni geopolitice → semnal de creștere a expunerii pe active defensive precum **Aur / `GLD`**).

---

## 5. NewsAPI (`newsapi.org`)
Cel mai popular agregator general de știri din presa internațională de top.

- **Ce oferă:** articole din surse precum Reuters, Bloomberg, CNBC, Financial Times, Wall Street Journal, BBC și presa tech; filtrare după cuvinte cheie, domenii, dată și categorie (`business`, `technology`, `general`).
- **Plan gratuit:** **100 cereri / zi** (pentru dezvoltare/proiecte academice).
- **De ce ajută la rebalansare:** foarte ușor de interogat pe teme largi (ex. `"Federal Reserve interest rate"`, `"semiconductor tariffs"`, `"AI regulation"`).

---

## 6. GNews API (`gnews.io`)
Alternativă rapidă și curată la NewsAPI, cu **suport foarte bun pentru limba română**.

- **Ce oferă:** știri globale și locale filtrate după țară (`ro`, `us`, `gb`), limbă (`ro`, `en`) și subiect (`business`, `world`, `technology`).
- **Plan gratuit:** **100 cereri / zi**.
- **De ce ajută la rebalansare:** excelent pentru a monitoriza știrile economice locale despre **BVB România** (Banca Transilvania, Hidroelectrica, OMV Petrom, decizii BNR, taxe).

---

## 7. NewsData.io (`newsdata.io`)
Aggregator global multi-țară cu filtrare avansată pe categorii economice și politice.

- **Ce oferă:** știri din peste 200 de țări (inclusiv România și SUA), categorii `business`, `politics`, `world`, `technology`, căutare full-text și arhivă recentă.
- **Plan gratuit:** **200 credite / zi**.
- **De ce ajută la rebalansare:** permite combinarea știrilor politice/macro cu cele de business printr-un singur endpoint.

---

## 8. Financial Modeling Prep — FMP (`financialmodelingprep.com`)
Ideal pentru **analiză fundamentală + știri oficiale de companie și calendar macroeconomic**.

- **Ce oferă:** știri pe acțiuni, *press releases* oficiale, rapoarte trimestriale, indicatori fundamentali (*P/E*, *PEG*, *ROE*, *Debt-to-Equity*, *Free Cash Flow*) și calendar economic (inflație, dobânzi, PIB).
- **Plan gratuit:** **250 cereri / zi**.
- **De ce ajută la rebalansare:** combină știrile cu sănătatea financiară reală a companiei (ex. dacă o acțiune scade pe știri negative, verifici dacă fundamentele s-au deteriorat sau e doar panică temporară).

---

## 9. Polygon.io — Ticker News (`polygon.io`)
Știri curate, structurate strict pe simbolurile bursei americane.

- **Ce oferă:** flux de știri pe tickere NASDAQ/NYSE, cu etichete de sentiment și rezumat (*insights*) per companie menționată.
- **Plan gratuit:** **5 cereri / minut**.
- **De ce ajută la rebalansare:** mapare foarte curată pe simbolurile din portofoliile SUA (`100$`, `500$`, `1000$`).

---

## 10. FRED API — Federal Reserve Economic Data (`fred.stlouisfed.org`)
**100% gratuit** — API-ul oficial al **Rezervei Federale SUA (Fed)** pentru date macroeconomice.

- **Ce oferă:** serii oficiale actualizate pentru inflație (`CPIAUCSL`), rata dobânzii Fed (`FEDFUNDS`), rata șomajului (`UNRATE`), PIB (`GDP`) și curba randamentelor (`T10Y2Y` — indicator clasic de recesiune).
- **Plan gratuit:** **Complet gratuit** (cu cheie API gratuită, limite foarte mari).
- **De ce ajută la rebalansare:** ancorează recomandările de rebalansare în realitatea macroeconomică (ex. creștere rapidă a dobânzilor / inversare curbă randamente → reducere expunere pe acțiuni *high-beta* tech și creștere pe **Aur `GLD`** / cash / ETF-uri defensive).

---

## Tabel Comparativ Rapid

| # | API | Plan Gratuit | Sentiment AI inclus | Știri pe Ticker | Macro / Geopolitică | Suport România (BVB/RO) |
| :-: | :--- | :--- | :---: | :---: | :---: | :---: |
| 1 | **Finnhub** | 60 req/min | Parțial | **Da** | Da | Limitat |
| 2 | **Alpha Vantage** | 25 req/zi | **Da (Bullish/Bearish)** | **Da** | **Da** | Limitat |
| 3 | **Marketaux** | 100 req/zi | **Da (-1..+1)** | **Da** | Da | Parțial |
| 4 | **GDELT Project** | **Nelimitat (Open)** | **Da (Tone)** | Nu | **Excelent** | **Da** |
| 5 | **NewsAPI** | 100 req/zi | Nu | Căutare text | **Da** | Parțial |
| 6 | **GNews** | 100 req/zi | Nu | Căutare text | Da | **Da (RO)** |
| 7 | **NewsData.io** | 200 credite/zi | Plan plătit | Căutare text | **Da** | **Da (RO)** |
| 8 | **FMP** | 250 req/zi | Nu | **Da + Fundamentale** | **Da (Calendar)** | Limitat |
| 9 | **Polygon.io** | 5 req/min | **Da (Insights)** | **Da (SUA)** | Nu | Nu |
| 10 | **FRED (Fed)** | **Gratuit (Oficial)** | N/A (Date macro) | Nu | **Excelent (Macro)** | Global/SUA |

---

## Cum ar arăta un Motor de Recomandare a Rebalansării în InvestFlow

Pentru o arhitectură solidă (și foarte bine văzută la licență), combinația ideală gratuită este:

1. **Nivel Micro (per activ din portofoliu):** **Finnhub** sau **Marketaux / Alpha Vantage** — monitorizează știrile și scorul de sentiment pentru fiecare ticker deținut (`AAPL`, `NVDA`, `MU`, `GLD` etc.).
2. **Nivel Macro & Geopolitic:** **GDELT** (evenimente globale / tensiuni / tarife) + **FRED** (inflație, dobânzi Fed, risc recesiune) + **GNews** (pentru știri locale BVB România).
3. **Reguli de Rebalansare (Semnale către utilizator):**
   - **Alertă de concentrare:** dacă un activ sau sector (ex. semiconductori în portofoliul `1000$`) depășește un prag (ex. `> 40%` din portofoliu) și sentimentul pe știri devine negativ (`< -0.3`), aplicația sugerează marcarea parțială a profitului.
   - **Alertă defensivă (Risk-Off):** dacă **GDELT** detectează șoc geopolitic major sau **FRED** indică inflație în creștere, aplicația sugerează creșterea ponderii pe active defensive (ex. **Aur `GLD`**, **S&P 500 `SPY`** sau cash).
   - **Alertă de oportunitate (Buy the Dip):** dacă un activ scade tehnic (`RSI < 30`), dar datele fundamentale (**FMP**) și știrile (**Finnhub/Alpha Vantage**) rămân pozitive, aplicația semnalează posibilă zonă de acumulare.
