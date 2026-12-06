# Baze de Date Graf (*Graph Databases*) în InvestFlow

## Ce este o bază de date graf?

Spre deosebire de o bază de date relațională clasică (precum **SQLite** sau PostgreSQL, care stochează datele în tabele cu rânduri și coloane și folosește `JOIN`-uri), o **bază de date graf** (cel mai cunoscut exemplu: **Neo4j**) stochează datele sub forma unei **rețele** alcătuite din:

- **Noduri (*Nodes*):** entitățile din domeniu (ex. `Activ`, `Sector`, `Țară`, `Furnizor`, `Știre`, `Portofoliu`);
- **Muchii / Relații (*Edges / Relationships*):** legăturile direcționate și ponderate dintre entități (ex. `HOLDS`, `IN_SECTOR`, `DEPENDS_ON`, `CORRELATED_WITH`, `IMPACTS`).

```text
(Portofoliu 1000$) --[HOLDS]--> (NVDA) --[IN_SECTOR]--> (Semiconductors)
                                  |                           ^
                            [DEPENDS_ON]                      |
                                  v                       [IMPACTS]
                               (TSMC)                         |
                                  |                 (Știre: Tarife Cipuri)
                            [LOCATED_IN]
                                  v
                              (Taiwan)
```

---

## Cu ce te poate ajuta concret în **InvestFlow**?

### 1. Detectarea riscului ascuns de concentrare („efectul de domino”)
- Într-un tabel SQL, portofoliul **`1000$`** (`META`, `TSLA`, `AAPL`, `QCOM`, `INTC`, `AMD`, `NVDA`) pare diversificat în 7 companii diferite.
- Într-un **graf**, se vede instant că **4–5 dintre ele converg către același sector (`Semiconductors`) și același lanț de aprovizionare (`TSMC` / `Taiwan`)** — deci un singur șoc afectează simultan peste jumătate din portofoliu.

### 2. Propagarea impactului știrilor către portofoliu (Nivelul 3 de Rebalansare)
- Dacă o știre din API (ex. **GDELT** / **Finnhub**) menționează un eveniment macro (*„tensiuni Taiwan”* sau *„restricții export semiconductori”*), o singură interogare de graf (**Cypher** în Neo4j) parcurge 2–3 legături și identifică automat **exact ce active din portofoliul utilizatorului sunt expuse indirect**, chiar dacă numele companiei nu apare în titlul știrii.

Exemplu de interogare Cypher (Neo4j):
```cypher
MATCH (p:Portfolio {name: '1000$'})-[:HOLDS]->(a:Asset)-[:IN_SECTOR|DEPENDS_ON*1..2]->(target)<-[:IMPACTS]-(n:News)
WHERE n.sentiment < -0.3
RETURN a.symbol AS activ_expus, target.name AS nod_afectat, n.title AS stire, n.sentiment
```

### 3. Recomandări inteligente de diversificare prin Graful de Corelații
- Activele pot fi conectate prin muchii ponderate `-[CORRELATED_WITH {score: 0.84}]->`.
- Când aplicația recomandă **rebalansare**, caută în graf active cu **corelație mică sau negativă** față de ce deține deja utilizatorul (de ex. dacă portofoliul este concentrat pe tech/semiconductori, graful recomandă **Aur `GLD`**, energie sau bănci).

---

## Merită să înlocuiești SQLite cu o bază de date graf?

**Nu să o înlocuiești, ci să le folosești complementar (*Polyglot Persistence*)** — un argument arhitectural foarte solid pentru lucrarea de licență:

- **SQLite / PostgreSQL:** rămâne cea mai bună alegere pentru datele tranzacționale (`users`, `portfolios`, `transactions`, `price_history`).
- **Neo4j (Graph DB):** reprezintă stratul secundar de „inteligență financiară”, dedicat exclusiv **relațiilor dintre companii, sectoare, corelații și știri** pentru motorul de recomandare a rebalansării (și poate rula foarte ușor ca al doilea container în `docker-compose.yml`).
