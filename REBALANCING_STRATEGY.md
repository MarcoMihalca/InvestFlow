# Strategie Hibridă de Rebalansare a Portofoliului — InvestFlow

Acest document descrie comparația dintre **Analiza Tehnică** și **Analiza Fundamentală** și propune arhitectura unui **Model Hibrid pe 3 Niveluri** pentru generarea notificărilor explicabile de rebalansare a portofoliului în **InvestFlow**.

---

## 1. Comparație: Analiza Tehnică vs. Analiza Fundamentală

| Criteriu | Analiza Tehnică | Analiza Fundamentală (+ Știri / Macro) |
| :--- | :--- | :--- |
| **Întrebarea cheie** | **CÂND** să cumperi sau să vinzi? | **CE** activ să deții și **DE CE**? |
| **Surse de date** | Istoricul prețului și volumului (`SMA`, `EMA`, `RSI`, `MACD`, `Bollinger`) | Indicatori financiari (`P/E`, `EPS`, datorii), știri reale, decizii Fed/BNR, geopolitică |
| **Orizont de timp** | Termen scurt și mediu (zile – luni) | Termen mediu și lung (luni – ani) |
| **Automatizare** | Foarte ușoară (100% matematic din seriile de preț Yahoo Finance) | Medie–mare (API-uri de știri/sentiment + date macro) |
| **Avantaj principal** | Detectează rapid supracumpărarea, trendurile și punctele bune de execuție | Surprinde cauza reală a mișcărilor din piață (crize, sancțiuni, raportări financiare) |
| **Limitare principală** | Poate genera semnale false și nu „vede” șocurile din lumea reală | Reacționează lent pe termen scurt |

---

## 2. Modelul Hibrid pe 3 Niveluri pentru Notificarea Rebalansării

Pentru a evita atât semnalele false ale analizei strict tehnice, cât și reacția lentă a analizei strict fundamentale, sistemul de recomandare combină **3 niveluri complementare**:

### Nivelul 1 — Structura Portofoliului (Drift & Risc de concentrare)
*Cel mai important nivel pentru rebalansare — monitorizează echilibrul real al capitalului.*

- **Concentrare pe un singur activ:** verifică dacă un activ depășește o pondere sănătoasă (ex. `> 30%` dintr-un portofoliu diversificat).
- **Concentrare pe sector:** verifică dacă un singur sector depășește un prag de risc (ex. `> 50%`).
  - *Exemplu real din InvestFlow:* în portofoliul **`1000$`**, grupul de semiconductori (`NVDA + AMD + INTC + QCOM`) reprezintă peste **50%** din portofoliu → semnal de diversificare / rebalansare către alte sectoare sau active defensive.
- **Drift față de alocarea țintă:** dacă un activ a crescut puternic și s-a îndepărtat cu `±5%` față de ponderea dorită, se declanșează o notificare de verificare.

---

### Nivelul 2 — Analiza Tehnică (Timing — „CÂND”)
*Determină momentul oportun de execuție folosind motorul de indicatori deja implementat în InvestFlow (`RSI 14`, `SMA 20/50`, `EMA 12/26`, `MACD`, `Bollinger Bands`).*

- **Semnal de marcare parțială a profitului:**
  - `RSI (14) > 70` (supracumpărat) **+** activ supraponderat (Nivelul 1) **+** preț peste banda superioară Bollinger → *moment bun pentru reducere parțială a poziției*.
- **Semnal de acumulare (*Buy the Dip*):**
  - `RSI (14) < 30` (supravândut) **+** activ subponderat **+** trendul pe termen mediu rămâne intact (`SMA 20` / `SMA 50`) → *zonă posibilă de acumulare*.
- **Semnal de schimbare de trend:**
  - Crossover `MACD` (linia MACD trece sub/peste linia Signal) confirmat de `EMA 12 / EMA 26`.

---

### Nivelul 3 — Analiza Fundamentală / Știri & Sentiment („DE CE” — filtru de confirmare)
*Validează sau blochează semnalele de la Nivelurile 1 și 2 folosind evenimentele din lumea reală (via Finnhub, Marketaux, Alpha Vantage, GDELT, FRED).*

- **Filtru anti-capcană (*Falling Knife*):**
  - Dacă `RSI < 30`, **dar** sentimentul pe știri este puternic negativ (ex. scandal, pierderi majore, pierdere contract cheie, sancțiuni), aplicația **NU** recomandă cumpărare, ci avertizează utilizatorul:
    > *„Scădere susținută de știri negative — așteaptă stabilizarea înainte de acumulare.”*
- **Protecție Macro & Geopolitică (*Risk-Off*):**
  - Dacă **GDELT** detectează șocuri geopolitice majore sau **FRED** indică creștere persistentă a inflației / dobânzilor, aplicația recomandă creșterea ponderii pe active defensive (ex. **Aur `GLD`**, **S&P 500 `SPY`** sau păstrare cash).
- **Confirmare fundamentală:**
  - Dacă o scădere tehnică apare pe fondul unor știri neutre/pozitive și fundamente solide, semnalul de acumulare primește încredere ridicată.

---

## 3. Matricea de Decizie (Rezumat)

| Nivel 1 (Pondere) | Nivel 2 (Tehnic) | Nivel 3 (Știri & Macro) | Recomandare către utilizator |
| :--- | :--- | :--- | :--- |
| Activ supraponderat (`>30%`) | `RSI > 70` (Supracumpărat) | Neutru / Negativ | **Rebalansare (Vânzare parțială)** — marchează profit și reduce riscul |
| Activ subponderat | `RSI < 30` (Supravândut) | Pozitiv / Neutru | **Oportunitate acumulare** — suplimentare treptată (DCA) |
| Activ subponderat | `RSI < 30` (Supravândut) | **Puternic negativ** | **Avertisment (Așteaptă)** — risc fundamental / știri negative |
| Expunere mare pe Tech/Growth | Volatilitate ridicată | **Șoc geopolitic / Inflație** | **Rotire defensivă** — crește ponderea pe Aur (`GLD`), `SPY` sau cash |

---

## 4. Avantajele acestui model pentru InvestFlow
- **Explicabilitate completă:** fiecare notificare afișează exact motivele din toate cele 3 niveluri (pondere, valoare RSI/MACD, rezumat știri/sentiment), nu o „cutie neagră”.
- **Scalabilitate:** Nivelurile 1 și 2 funcționează **100% gratuit și instant** pe datele live Yahoo Finance deja integrate (SUA + BVB), iar Nivelul 3 se conectează modular la API-urile din [TOP_10_NEWS_APIS.md](TOP_10_NEWS_APIS.md).
