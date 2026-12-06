# GraphRAG vs. GraphSAGE în Analiza Financiară și InvestFlow

Atât **GraphRAG**, cât și **GraphSAGE** combină inteligența artificială cu **bazele de date graf** (*Knowledge Graphs / Graph Databases*), dar rezolvă probleme diferite și complementare:
- **GraphRAG** lucrează cu **LLM-uri și text** (știri, rapoarte, raționament și explicații în limbaj natural);
- **GraphSAGE** este o **rețea neuronală pe grafuri (GNN)** dedicată **predicțiilor numerice, scorurilor de risc și învățării de reprezentări (*embeddings*)**.

---

## 1. Ce este **GraphRAG** (*Graph Retrieval-Augmented Generation*)?

### Definiție
O evoluție a arhitecturii **RAG** (*Retrieval-Augmented Generation*), în care informațiile externe nu sunt căutate doar ca fragmente izolate de text într-o bază vectorială, ci sunt structurate într-un **Knowledge Graph** (noduri + relații + comunități tematice).

### Cum funcționează
1. Din articole de presă, știri financiare și rapoarte ale companiilor se extrag entități (`NVDA`, `TSMC`, `Semiconductors`, `Taiwan`, `Tarife SUA`) și relațiile dintre ele.
2. Când utilizatorul pune o întrebare sau se cere o analiză de portofoliu, sistemul **parcurge lanțurile de relații din graf** și furnizează LLM-ului întregul context conectat.
3. LLM-ul generează o explicație coerentă, ancorată în fapte reale din graf (reducând halucinațiile).

### Exemplu concret în InvestFlow
- **Întrebare:** *„Cum îmi este afectat portofoliul `1000$` de noile restricții pe exporturi de semiconductori?”*
- **Flux GraphRAG:** `Știre (Restricții) → Sector (Semiconductors) → NVDA, AMD, QCOM, INTC → Portofoliu 1000$`
- **Rezultat:** o explicație clară în română/engleză care arată exact ce pondere este expusă și ce opțiuni de rebalansare există.

---

## 2. Ce este **GraphSAGE** (*Graph SAmple and aggreGatE*)?

### Definiție
Un algoritm de **Deep Learning pe grafuri (GNN — *Graph Neural Network*)**, propus la Stanford (Hamilton et al.), care învață reprezentări vectoriale numerice (*embeddings*) pentru nodurile unui graf.

### Cum funcționează
1. **Sample (Eșantionare):** pentru fiecare nod (ex. `NVDA`, care are atribute numerice precum `RSI`, `Beta`, `Market Cap`, `Volatilitate`, `Sentiment`), algoritmul selectează un eșantion din vecinii săi direcți (furnizori, competitori, active corelate).
2. **Aggregate (Agregare):** combină atributele vecinilor (prin medie, pooling sau LSTM) cu atributele nodului propriu printr-o rețea neuronală, obținând un vector numeric care surprinde **contextul de rețea** al activului.

### De ce este special? (*Învățare inductivă*)
Spre deosebire de metodele mai vechi care necesitau un graf fix, **GraphSAGE este inductiv**: dacă apare azi un activ nou listat la bursă (un nod nou în graf), îi poate calcula embedding-ul și scorul de risc instant doar pe baza vecinilor săi, fără reantrenarea întregului model.

### Exemplu concret în InvestFlow
- Prezice un **scor numeric de risc / volatilitate** pentru fiecare activ ținând cont și de starea vecinilor lui din graf (dacă furnizorii și competitorii din sector intră în stres, scorul de risc al activului crește automat).
- Identifică active **realmente necorelate** (distanță mare în spațiul de embeddings) pentru recomandări de diversificare.

---

## 3. Comparație directă: GraphRAG vs. GraphSAGE

| Criteriu | **GraphRAG** | **GraphSAGE** |
| :--- | :--- | :--- |
| **Tip de AI** | **LLM + Knowledge Graph** | **Graph Neural Network (Deep Learning)** |
| **Date de intrare** | Text, știri financiare, rapoarte, întrebări | Vectori numerici, features (`RSI`, `Beta`, corelații) |
| **Rezultat (*Output*)** | **Explicații și recomandări** în limbaj natural | **Scoruri numerice, predicții, clasificări, embeddings** |
| **Putere principală** | Raționament multi-hop pe știri și evenimente | Generalizare inductivă pe noduri noi + predicție risc |
| **Rol ideal în InvestFlow** | Asistentul care **explică „DE CE”** să rebalansezi pe baza știrilor reale | Motorul ML care **calculează riscul de rețea** și găsește active de diversificare |

---

## 4. Cum lucrează împreună în InvestFlow (Arhitectură hibridă avansată)

Într-o versiune avansată a aplicației (sau în capitolul de arhitectură / dezvoltări ulterioare din licență), cele două se completează perfect:
1. **GraphSAGE** rulează pe graful financiar (Neo4j / PyTorch Geometric) și calculează **scoruri matematice obiective** de risc sistemic și diversificare pentru fiecare portofoliu.
2. **GraphRAG** preia acele scoruri + știrile recente conectate în graf și îi generează utilizatorului o **notificare clară, personalizată și explicabilă** despre când și de ce ar trebui să rebalanseze portofoliul.
