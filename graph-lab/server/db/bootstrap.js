import { graphClient } from './graphClient.js';
import {
  SECTORS,
  COUNTRIES,
  SUPPLIERS,
  ASSETS,
  PORTFOLIOS,
  DEPENDENCIES,
  MACRO_EVENTS,
} from './seedData.js';

async function createIndexes() {
  const provider = graphClient.getConfig().provider;
  const labels = ['Asset', 'Portfolio', 'Sector', 'Country', 'Supplier', 'MacroEvent'];

  for (const label of labels) {
    try {
      if (provider === 'memgraph') {
        await graphClient.run(`CREATE INDEX ON :${label}(id);`, {}, { record: false });
      } else {
        await graphClient.run(
          `CREATE INDEX ${label.toLowerCase()}_id_idx IF NOT EXISTS FOR (n:${label}) ON (n.id)`,
          {},
          { record: false }
        );
      }
    } catch {
      // Index may already exist; ignore safely
    }
  }
}

export async function seedKnowledgeGraph({ forceReset = false } = {}) {
  await createIndexes();

  if (forceReset) {
    await graphClient.run('MATCH (n) DETACH DELETE n', {}, { label: 'Reset Graph' });
  } else {
    const check = await graphClient.run(
      'MATCH (a:Asset) RETURN count(a) AS cnt',
      {},
      { label: 'Check Seed Status', record: false }
    );
    if ((check.rows[0]?.cnt || 0) >= ASSETS.length) {
      return { seeded: false, message: 'Graph already populated' };
    }
  }

  // 1. Sectors
  await graphClient.run(
    `UNWIND $items AS s
     MERGE (n:Sector {id: s.id})
     SET n.name = s.name, n.riskTier = s.riskTier, n.nodeType = 'Sector'`,
    { items: SECTORS },
    { label: 'Seed Sectors' }
  );

  // 2. Countries
  await graphClient.run(
    `UNWIND $items AS c
     MERGE (n:Country {id: c.id})
     SET n.name = c.name, n.code = c.code, n.region = c.region, n.nodeType = 'Country'`,
    { items: COUNTRIES },
    { label: 'Seed Countries' }
  );

  // 3. Suppliers + LOCATED_IN
  await graphClient.run(
    `UNWIND $items AS sup
     MERGE (n:Supplier {id: sup.id})
     SET n.name = sup.name, n.role = sup.role, n.nodeType = 'Supplier'
     WITH n, sup
     MATCH (c:Country {id: sup.countryId})
     MERGE (n)-[:LOCATED_IN]->(c)`,
    { items: SUPPLIERS },
    { label: 'Seed Suppliers' }
  );

  // 4. Assets + IN_SECTOR + LOCATED_IN
  await graphClient.run(
    `UNWIND $items AS a
     MERGE (n:Asset {id: a.id})
     SET n.symbol = a.symbol,
         n.name = a.name,
         n.currency = a.currency,
         n.marketCapB = a.marketCapB,
         n.beta = a.beta,
         n.volatility = coalesce(n.volatility, 0.25),
         n.rsi = coalesce(n.rsi, 50.0),
         n.annualReturn = coalesce(n.annualReturn, 0.12),
         n.lastPrice = coalesce(n.lastPrice, 100.0),
         n.nodeType = 'Asset'
     WITH n, a
     MATCH (s:Sector {id: a.sectorId})
     MERGE (n)-[:IN_SECTOR]->(s)
     WITH n, a
     MATCH (c:Country {id: a.countryId})
     MERGE (n)-[:LOCATED_IN]->(c)`,
    {
      items: ASSETS.map(({ factors, ...rest }) => rest),
    },
    { label: 'Seed Assets & Sector/Country Links' }
  );

  // 5. Portfolios + HOLDS
  for (const pf of PORTFOLIOS) {
    await graphClient.run(
      `MERGE (p:Portfolio {id: $id})
       SET p.name = $name, p.currency = $currency, p.mode = $mode, p.nodeType = 'Portfolio'
       WITH p
       UNWIND $holdings AS h
       MATCH (a:Asset {id: h.symbol})
       MERGE (p)-[r:HOLDS]->(a)
       SET r.weight = h.weight, r.amount = h.amount`,
      pf,
      { label: `Seed Portfolio: ${pf.name}`, record: false }
    );
  }

  // 6. Supply chain dependencies (DEPENDS_ON)
  await graphClient.run(
    `UNWIND $deps AS d
     MATCH (src {id: d.from})
     MATCH (dst {id: d.to})
     MERGE (src)-[r:DEPENDS_ON]->(dst)
     SET r.criticality = d.criticality, r.reason = d.reason`,
    { deps: DEPENDENCIES },
    { label: 'Seed Supply-Chain Dependencies' }
  );

  // 7. Macro Events & News (IMPACTS)
  for (const evt of MACRO_EVENTS) {
    await graphClient.run(
      `MERGE (e:MacroEvent {id: $id})
       SET e.name = $title, e.title = $title, e.sentiment = $sentiment,
           e.severity = $severity, e.category = $category, e.nodeType = 'MacroEvent'
       WITH e
       UNWIND $impacts AS imp
       MATCH (t {id: imp.targetId})
       MERGE (e)-[r:IMPACTS]->(t)
       SET r.weight = imp.weight`,
      evt,
      { label: `Seed MacroEvent: ${evt.id}`, record: false }
    );
  }

  return { seeded: true, assetsCount: ASSETS.length, portfoliosCount: PORTFOLIOS.length };
}
