// Curated InvestFlow Financial Knowledge Graph Seed Data
// Mirrors the portfolios and assets in MarcoMihalca/InvestFlow + supply chain, sector, country, and macro shock nodes.

export const SECTORS = [
  { id: 'SEC_SEMICONDUCTORS', name: 'Semiconductors', riskTier: 'High' },
  { id: 'SEC_BIG_TECH', name: 'Big Tech & Cloud', riskTier: 'Medium-High' },
  { id: 'SEC_EV_AUTO', name: 'Automotive & EV', riskTier: 'High' },
  { id: 'SEC_METALS', name: 'Precious Metals', riskTier: 'Low' },
  { id: 'SEC_CRYPTO', name: 'Crypto & Digital Assets', riskTier: 'Very High' },
  { id: 'SEC_RO_BANKS', name: 'Romanian Banking (BVB)', riskTier: 'Medium' },
  { id: 'SEC_RO_ENERGY', name: 'Romanian Energy & Utilities', riskTier: 'Medium' },
  { id: 'SEC_INDEX_ETF', name: 'Broad Market ETF', riskTier: 'Low-Medium' },
];

export const COUNTRIES = [
  { id: 'CTRY_USA', name: 'United States', code: 'US', region: 'North America' },
  { id: 'CTRY_TAIWAN', name: 'Taiwan', code: 'TW', region: 'East Asia' },
  { id: 'CTRY_NETHERLANDS', name: 'Netherlands', code: 'NL', region: 'Europe' },
  { id: 'CTRY_ROMANIA', name: 'Romania', code: 'RO', region: 'Europe' },
  { id: 'CTRY_GLOBAL', name: 'Global / Decentralized', code: 'GL', region: 'Global' },
];

export const SUPPLIERS = [
  { id: 'SUP_TSMC', name: 'TSMC Foundry', role: 'Leading-edge Wafer Fab', countryId: 'CTRY_TAIWAN' },
  { id: 'SUP_ASML', name: 'ASML Lithography', role: 'EUV Lithography Monopoly', countryId: 'CTRY_NETHERLANDS' },
  { id: 'SUP_AWS_CLOUD', name: 'Hyperscale AI Data Centers', role: 'GPU & Cloud Infrastructure', countryId: 'CTRY_USA' },
  { id: 'SUP_BNR', name: 'BNR Monetary Policy', role: 'ROBOR / Interest Rate Anchor', countryId: 'CTRY_ROMANIA' },
];

export const ASSETS = [
  // Semiconductors & Hardware
  { id: 'NVDA', symbol: 'NVDA', name: 'NVIDIA Corp.', currency: 'USD', marketCapB: 3200, beta: 1.72, sectorId: 'SEC_SEMICONDUCTORS', countryId: 'CTRY_USA', factors: { tech: 0.92, semi: 0.96, macro: 0.45, gold: -0.22, ro: 0.10, crypto: 0.35 } },
  { id: 'AMD', symbol: 'AMD', name: 'Advanced Micro Devices', currency: 'USD', marketCapB: 245, beta: 1.68, sectorId: 'SEC_SEMICONDUCTORS', countryId: 'CTRY_USA', factors: { tech: 0.88, semi: 0.93, macro: 0.42, gold: -0.20, ro: 0.08, crypto: 0.30 } },
  { id: 'QCOM', symbol: 'QCOM', name: 'Qualcomm Inc.', currency: 'USD', marketCapB: 190, beta: 1.32, sectorId: 'SEC_SEMICONDUCTORS', countryId: 'CTRY_USA', factors: { tech: 0.78, semi: 0.85, macro: 0.48, gold: -0.15, ro: 0.12, crypto: 0.18 } },
  { id: 'INTC', symbol: 'INTC', name: 'Intel Corp.', currency: 'USD', marketCapB: 105, beta: 1.12, sectorId: 'SEC_SEMICONDUCTORS', countryId: 'CTRY_USA', factors: { tech: 0.62, semi: 0.74, macro: 0.44, gold: -0.10, ro: 0.10, crypto: 0.12 } },
  { id: 'MU', symbol: 'MU', name: 'Micron Technology', currency: 'USD', marketCapB: 120, beta: 1.48, sectorId: 'SEC_SEMICONDUCTORS', countryId: 'CTRY_USA', factors: { tech: 0.80, semi: 0.89, macro: 0.40, gold: -0.18, ro: 0.09, crypto: 0.22 } },

  // Big Tech & Cloud
  { id: 'AAPL', symbol: 'AAPL', name: 'Apple Inc.', currency: 'USD', marketCapB: 3450, beta: 1.24, sectorId: 'SEC_BIG_TECH', countryId: 'CTRY_USA', factors: { tech: 0.85, semi: 0.58, macro: 0.55, gold: -0.12, ro: 0.14, crypto: 0.20 } },
  { id: 'META', symbol: 'META', name: 'Meta Platforms', currency: 'USD', marketCapB: 1480, beta: 1.38, sectorId: 'SEC_BIG_TECH', countryId: 'CTRY_USA', factors: { tech: 0.89, semi: 0.55, macro: 0.48, gold: -0.16, ro: 0.11, crypto: 0.28 } },
  { id: 'AMZN', symbol: 'AMZN', name: 'Amazon.com Inc.', currency: 'USD', marketCapB: 2150, beta: 1.26, sectorId: 'SEC_BIG_TECH', countryId: 'CTRY_USA', factors: { tech: 0.86, semi: 0.52, macro: 0.58, gold: -0.14, ro: 0.12, crypto: 0.22 } },
  { id: 'NFLX', symbol: 'NFLX', name: 'Netflix Inc.', currency: 'USD', marketCapB: 360, beta: 1.30, sectorId: 'SEC_BIG_TECH', countryId: 'CTRY_USA', factors: { tech: 0.74, semi: 0.32, macro: 0.45, gold: -0.10, ro: 0.10, crypto: 0.18 } },
  { id: 'NET', symbol: 'NET', name: 'Cloudflare Inc.', currency: 'USD', marketCapB: 38, beta: 1.65, sectorId: 'SEC_BIG_TECH', countryId: 'CTRY_USA', factors: { tech: 0.82, semi: 0.48, macro: 0.40, gold: -0.18, ro: 0.08, crypto: 0.34 } },

  // EV & Frontier Tech
  { id: 'TSLA', symbol: 'TSLA', name: 'Tesla Inc.', currency: 'USD', marketCapB: 820, beta: 2.05, sectorId: 'SEC_EV_AUTO', countryId: 'CTRY_USA', factors: { tech: 0.72, semi: 0.44, macro: 0.38, gold: -0.24, ro: 0.06, crypto: 0.46 } },
  { id: 'DXYZ', symbol: 'DXYZ', name: 'Destiny Tech100 (SpaceX)', currency: 'USD', marketCapB: 0.6, beta: 1.95, sectorId: 'SEC_EV_AUTO', countryId: 'CTRY_USA', factors: { tech: 0.65, semi: 0.38, macro: 0.30, gold: -0.18, ro: 0.05, crypto: 0.42 } },

  // Safe Haven & Index ETF
  { id: 'GLD', symbol: 'GLD', name: 'SPDR Gold Shares', currency: 'USD', marketCapB: 75, beta: 0.12, sectorId: 'SEC_METALS', countryId: 'CTRY_GLOBAL', factors: { tech: -0.22, semi: -0.26, macro: -0.12, gold: 0.95, ro: 0.04, crypto: 0.15 } },
  { id: 'SPY', symbol: 'SPY', name: 'SPDR S&P 500 ETF', currency: 'USD', marketCapB: 580, beta: 1.00, sectorId: 'SEC_INDEX_ETF', countryId: 'CTRY_USA', factors: { tech: 0.78, semi: 0.62, macro: 0.90, gold: -0.05, ro: 0.25, crypto: 0.25 } },

  // Crypto
  { id: 'BTC-USD', symbol: 'BTC-USD', name: 'Bitcoin USD', currency: 'USD', marketCapB: 1750, beta: 2.15, sectorId: 'SEC_CRYPTO', countryId: 'CTRY_GLOBAL', factors: { tech: 0.38, semi: 0.32, macro: 0.28, gold: 0.18, ro: 0.04, crypto: 0.96 } },
  { id: 'ETH-USD', symbol: 'ETH-USD', name: 'Ethereum USD', currency: 'USD', marketCapB: 380, beta: 2.35, sectorId: 'SEC_CRYPTO', countryId: 'CTRY_GLOBAL', factors: { tech: 0.40, semi: 0.34, macro: 0.26, gold: 0.14, ro: 0.04, crypto: 0.94 } },

  // BVB Romania (.RO)
  { id: 'TLV.RO', symbol: 'TLV.RO', name: 'Banca Transilvania', currency: 'RON', marketCapB: 5.8, beta: 0.78, sectorId: 'SEC_RO_BANKS', countryId: 'CTRY_ROMANIA', factors: { tech: 0.12, semi: 0.08, macro: 0.36, gold: 0.05, ro: 0.92, crypto: 0.04 } },
  { id: 'BRD.RO', symbol: 'BRD.RO', name: 'BRD Groupe Societe Generale', currency: 'RON', marketCapB: 2.9, beta: 0.74, sectorId: 'SEC_RO_BANKS', countryId: 'CTRY_ROMANIA', factors: { tech: 0.10, semi: 0.06, macro: 0.34, gold: 0.06, ro: 0.89, crypto: 0.03 } },
  { id: 'H2O.RO', symbol: 'H2O.RO', name: 'Hidroelectrica S.A.', currency: 'RON', marketCapB: 12.1, beta: 0.62, sectorId: 'SEC_RO_ENERGY', countryId: 'CTRY_ROMANIA', factors: { tech: 0.08, semi: 0.05, macro: 0.28, gold: 0.12, ro: 0.86, crypto: 0.02 } },
  { id: 'SNP.RO', symbol: 'SNP.RO', name: 'OMV Petrom S.A.', currency: 'RON', marketCapB: 9.4, beta: 0.71, sectorId: 'SEC_RO_ENERGY', countryId: 'CTRY_ROMANIA', factors: { tech: 0.10, semi: 0.06, macro: 0.32, gold: 0.16, ro: 0.88, crypto: 0.03 } },
  { id: 'SNG.RO', symbol: 'SNG.RO', name: 'Romgaz S.A.', currency: 'RON', marketCapB: 4.7, beta: 0.66, sectorId: 'SEC_RO_ENERGY', countryId: 'CTRY_ROMANIA', factors: { tech: 0.07, semi: 0.04, macro: 0.29, gold: 0.14, ro: 0.87, crypto: 0.02 } },
];

export const PORTFOLIOS = [
  {
    id: 'PF_100',
    name: '100$',
    currency: 'USD',
    mode: 'Standard',
    holdings: [
      { symbol: 'NFLX', weight: 0.20, amount: 20 },
      { symbol: 'AMZN', weight: 0.50, amount: 50 },
      { symbol: 'NET', weight: 0.30, amount: 30 },
    ],
  },
  {
    id: 'PF_500',
    name: '500$',
    currency: 'USD',
    mode: 'Standard',
    holdings: [
      { symbol: 'GLD', weight: 0.30, amount: 150 },
      { symbol: 'DXYZ', weight: 0.30, amount: 150 },
      { symbol: 'MU', weight: 0.40, amount: 200 },
    ],
  },
  {
    id: 'PF_1000',
    name: '1000$',
    currency: 'USD',
    mode: 'Standard',
    holdings: [
      { symbol: 'META', weight: 0.14, amount: 140 },
      { symbol: 'TSLA', weight: 0.14, amount: 140 },
      { symbol: 'AAPL', weight: 0.14, amount: 140 },
      { symbol: 'QCOM', weight: 0.14, amount: 140 },
      { symbol: 'INTC', weight: 0.12, amount: 120 },
      { symbol: 'AMD', weight: 0.14, amount: 140 },
      { symbol: 'NVDA', weight: 0.18, amount: 180 },
    ],
  },
  {
    id: 'PF_GLOBAL',
    name: 'Portofoliu Global (USD)',
    currency: 'USD',
    mode: 'Standard',
    holdings: [
      { symbol: 'SPY', weight: 0.35, amount: 3500 },
      { symbol: 'NVDA', weight: 0.20, amount: 2000 },
      { symbol: 'GLD', weight: 0.20, amount: 2000 },
      { symbol: 'BTC-USD', weight: 0.15, amount: 1500 },
      { symbol: 'ETH-USD', weight: 0.10, amount: 1000 },
    ],
  },
  {
    id: 'PF_BVB',
    name: 'Cont Demo BVB (RON)',
    currency: 'RON',
    mode: 'Demo',
    holdings: [
      { symbol: 'TLV.RO', weight: 0.28, amount: 14000 },
      { symbol: 'H2O.RO', weight: 0.25, amount: 12500 },
      { symbol: 'SNP.RO', weight: 0.22, amount: 11000 },
      { symbol: 'SNG.RO', weight: 0.15, amount: 7500 },
      { symbol: 'BRD.RO', weight: 0.10, amount: 5000 },
    ],
  },
];

// Supply-chain & critical dependencies (creates the hidden domino-effect risk!)
export const DEPENDENCIES = [
  { from: 'NVDA', to: 'SUP_TSMC', criticality: 0.95, reason: 'Exclusive 4nm/3nm AI GPU fabrication' },
  { from: 'AMD', to: 'SUP_TSMC', criticality: 0.92, reason: 'EPYC & MI300 chiplet fabrication' },
  { from: 'AAPL', to: 'SUP_TSMC', criticality: 0.90, reason: 'Apple Silicon (M-series & A-series)' },
  { from: 'QCOM', to: 'SUP_TSMC', criticality: 0.82, reason: 'Snapdragon flagship SoC wafers' },
  { from: 'INTC', to: 'SUP_TSMC', criticality: 0.45, reason: 'External 3nm compute tile outsourcing' },
  { from: 'SUP_TSMC', to: 'SUP_ASML', criticality: 0.96, reason: 'Sole supplier of High-NA EUV machines' },
  { from: 'INTC', to: 'SUP_ASML', criticality: 0.85, reason: 'Intel 18A EUV lithography tools' },
  { from: 'MU', to: 'SUP_ASML', criticality: 0.72, reason: 'HBM3E DRAM EUV lithography' },
  { from: 'MU', to: 'NVDA', criticality: 0.80, reason: 'HBM3E memory demand tied to NVIDIA GPUs' },
  { from: 'META', to: 'SUP_AWS_CLOUD', criticality: 0.70, reason: 'Massive AI training GPU cluster CapEx' },
  { from: 'AMZN', to: 'SUP_AWS_CLOUD', criticality: 0.85, reason: 'AWS cloud & AI infrastructure core' },
  { from: 'NET', to: 'SUP_AWS_CLOUD', criticality: 0.65, reason: 'Edge compute & enterprise cloud traffic' },
  { from: 'SUP_AWS_CLOUD', to: 'NVDA', criticality: 0.88, reason: 'Hyperscaler dependency on NVIDIA GPUs' },
  { from: 'TLV.RO', to: 'SUP_BNR', criticality: 0.85, reason: 'Net interest margin linked to BNR policy rate' },
  { from: 'BRD.RO', to: 'SUP_BNR', criticality: 0.82, reason: 'RON lending & ROBOR benchmark' },
];

export const MACRO_EVENTS = [
  {
    id: 'EVT_TAIWAN_TARIFFS',
    title: 'Taiwan Strait Chip Export Restrictions & Tariffs',
    sentiment: -0.82,
    severity: 0.90,
    category: 'Geopolitics',
    impacts: [
      { targetId: 'CTRY_TAIWAN', weight: 0.95 },
      { targetId: 'SUP_TSMC', weight: 0.92 },
      { targetId: 'SEC_SEMICONDUCTORS', weight: 0.85 },
    ],
  },
  {
    id: 'EVT_AI_CAPEX_BOOM',
    title: 'Hyperscaler AI Infrastructure CapEx Surge (+40% YoY)',
    sentiment: 0.78,
    severity: 0.80,
    category: 'Technology',
    impacts: [
      { targetId: 'SUP_AWS_CLOUD', weight: 0.90 },
      { targetId: 'SEC_SEMICONDUCTORS', weight: 0.88 },
      { targetId: 'SEC_BIG_TECH', weight: 0.72 },
    ],
  },
  {
    id: 'EVT_FED_RATE_HIKE',
    title: 'Unexpected Fed Rate Hike & Higher-for-Longer Yields',
    sentiment: -0.58,
    severity: 0.75,
    category: 'Monetary Policy',
    impacts: [
      { targetId: 'CTRY_USA', weight: 0.65 },
      { targetId: 'SEC_EV_AUTO', weight: 0.78 },
      { targetId: 'SEC_CRYPTO', weight: 0.80 },
      { targetId: 'SEC_METALS', weight: -0.45 },
    ],
  },
  {
    id: 'EVT_RO_ENERGY_TAX',
    title: 'Romania Energy Sector Regulatory & Fiscal Changes',
    sentiment: -0.62,
    severity: 0.76,
    category: 'Regulation (BVB)',
    impacts: [
      { targetId: 'CTRY_ROMANIA', weight: 0.68 },
      { targetId: 'SEC_RO_ENERGY', weight: 0.90 },
      { targetId: 'SUP_BNR', weight: 0.50 },
    ],
  },
];
