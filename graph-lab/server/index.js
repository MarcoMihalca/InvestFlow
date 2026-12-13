import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { apiRouter } from './routes/api.js';
import { graphClient } from './db/graphClient.js';
import { seedKnowledgeGraph } from './db/bootstrap.js';
import { recomputeCorrelations } from './services/correlationEngine.js';
import { trainGraphSage } from './services/graphSageClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use('/api', apiRouter);

// Serve built React frontend in production/Docker
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) res.status(404).json({ error: 'Frontend build not found. Run client build first.' });
  });
});

async function bootstrapWithRetry(maxAttempts = 12) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await graphClient.verifyConnectivity();
      const seedRes = await seedKnowledgeGraph({ forceReset: false });
      console.log(`[GraphLab] DB connected (${graphClient.getConfig().provider}):`, seedRes.message || 'Seeded');
      const corrMeta = await recomputeCorrelations({ window: '1y' });
      console.log(
        `[GraphLab] Correlations ready: ${corrMeta.edgesWritten} edges (live=${corrMeta.liveCount}, fallback=${corrMeta.fallbackCount})`
      );
      trainGraphSage()
        .then((r) => console.log(`[GraphLab] GraphSAGE trained: ${r.nodes?.length || 0} node embeddings`))
        .catch((err) => console.warn('[GraphLab] Initial GraphSAGE training deferred:', err.message));
      return;
    } catch (err) {
      console.warn(`[GraphLab] DB bootstrap attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
      await new Promise((r) => setTimeout(r, 2500));
    }
  }
}

app.listen(PORT, () => {
  console.log(`[GraphLab] Server listening on http://localhost:${PORT}`);
  bootstrapWithRetry();
});
