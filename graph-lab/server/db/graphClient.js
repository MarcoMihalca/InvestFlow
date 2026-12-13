import neo4j from 'neo4j-driver';

const MAX_TRACE_ENTRIES = 60;

class GraphClient {
  constructor() {
    this.config = {
      provider: (process.env.GRAPH_DB_PROVIDER || 'memgraph').toLowerCase(),
      uri: process.env.GRAPH_DB_URI || 'bolt://memgraph:7687',
      user: process.env.GRAPH_DB_USER || '',
      password: process.env.GRAPH_DB_PASSWORD || '',
    };
    this.driver = null;
    this.traces = [];
    this._initDriver();
  }

  _initDriver() {
    if (this.driver) {
      this.driver.close().catch(() => {});
      this.driver = null;
    }

    const auth =
      this.config.user && this.config.password
        ? neo4j.auth.basic(this.config.user, this.config.password)
        : neo4j.auth.basic('', '');

    this.driver = neo4j.driver(this.config.uri, auth, {
      disableLosslessIntegers: true,
      connectionAcquisitionTimeout: 10000,
    });
  }

  getConfig() {
    return {
      provider: this.config.provider,
      uri: this.config.uri,
      user: this.config.user,
      hasPassword: Boolean(this.config.password),
    };
  }

  async reconfigure({ provider, uri, user = '', password = '' }) {
    const nextProvider = (provider || 'memgraph').toLowerCase();
    const nextUri = uri?.trim() || (nextProvider === 'memgraph' ? 'bolt://memgraph:7687' : '');
    if (!nextUri) {
      throw new Error('Graph DB URI is required.');
    }

    const prevConfig = { ...this.config };
    this.config = {
      provider: nextProvider,
      uri: nextUri,
      user: user ?? '',
      password: password ?? '',
    };
    this._initDriver();

    try {
      await this.verifyConnectivity();
      return this.getConfig();
    } catch (err) {
      // Revert on failed switch
      this.config = prevConfig;
      this._initDriver();
      throw err;
    }
  }

  async verifyConnectivity() {
    const start = performance.now();
    const session = this.driver.session();
    try {
      await session.run('RETURN 1 AS ok');
      return {
        connected: true,
        provider: this.config.provider,
        uri: this.config.uri,
        latencyMs: Math.round((performance.now() - start) * 10) / 10,
      };
    } finally {
      await session.close();
    }
  }

  _normalizeValue(val) {
    if (val === null || val === undefined) return val;
    if (neo4j.isInt(val)) return val.toNumber();
    if (Array.isArray(val)) return val.map((v) => this._normalizeValue(v));
    if (typeof val === 'object') {
      if (val.labels && val.properties) {
        return {
          _id: neo4j.isInt(val.identity) ? val.identity.toNumber() : val.identity,
          labels: val.labels,
          ...this._normalizeValue(val.properties),
        };
      }
      if (val.type && val.properties && val.start !== undefined) {
        return {
          _id: neo4j.isInt(val.identity) ? val.identity.toNumber() : val.identity,
          type: val.type,
          ...this._normalizeValue(val.properties),
        };
      }
      const out = {};
      for (const [k, v] of Object.entries(val)) {
        out[k] = this._normalizeValue(v);
      }
      return out;
    }
    return val;
  }

  recordTrace({ label, cypher, params, durationMs, rowCount, error = null }) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      provider: this.config.provider,
      label: label || 'Cypher Query',
      cypher: cypher.trim(),
      params: params || {},
      durationMs: Math.round(durationMs * 10) / 10,
      rowCount,
      error,
    };
    this.traces.unshift(entry);
    if (this.traces.length > MAX_TRACE_ENTRIES) {
      this.traces.length = MAX_TRACE_ENTRIES;
    }
    return entry;
  }

  getTraces() {
    return this.traces;
  }

  async run(cypher, params = {}, options = {}) {
    const { label = 'Cypher Query', record = true } = options;
    const session = this.driver.session();
    const start = performance.now();
    try {
      const result = await session.run(cypher, params);
      const durationMs = performance.now() - start;
      const rows = result.records.map((rec) => {
        const obj = {};
        for (const key of rec.keys) {
          obj[key] = this._normalizeValue(rec.get(key));
        }
        return obj;
      });
      const trace = record
        ? this.recordTrace({ label, cypher, params, durationMs, rowCount: rows.length })
        : null;
      return { rows, durationMs: Math.round(durationMs * 10) / 10, trace };
    } catch (err) {
      const durationMs = performance.now() - start;
      if (record) {
        this.recordTrace({
          label,
          cypher,
          params,
          durationMs,
          rowCount: 0,
          error: err.message,
        });
      }
      throw err;
    } finally {
      await session.close();
    }
  }

  async close() {
    if (this.driver) {
      await this.driver.close();
    }
  }
}

export const graphClient = new GraphClient();
