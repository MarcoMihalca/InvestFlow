import {
  buildPriceMapForSymbol,
  enumerateDates,
  formatDateISO,
  getEarliestStoredPriceDate,
  lookupAssetName,
  normalizeSymbol,
  parseDateISO,
  todayISO,
} from './marketService.js';

const EPS = 1e-8;
export const BROKER_FEE_RATE = 0.0015; // 0.15% automatic broker commission

export function calculateAutoFee(quantity, price) {
  const gross = Number(quantity) * Number(price);
  if (!Number.isFinite(gross) || gross <= 0) return 0;
  return Number((gross * BROKER_FEE_RATE).toFixed(2));
}

export function sortTransactionsChronologically(transactions) {
  return [...transactions].sort((a, b) => {
    const d = a.trade_date.localeCompare(b.trade_date);
    if (d !== 0) return d;
    if (a.type !== b.type) return a.type === 'BUY' ? -1 : 1;
    return (a.id || 0) - (b.id || 0);
  });
}

export function validateTransactionsChronologically(
  transactions,
  options = { isDemo: false, initialCash: 0, currency: 'USD' }
) {
  const sorted = sortTransactionsChronologically(transactions);
  const holdings = new Map();
  const isDemo = Boolean(options?.isDemo);
  let cash = Number(options?.initialCash || 0);
  const currency = options?.currency || 'USD';

  for (const tx of sorted) {
    const sym = normalizeSymbol(tx.symbol);
    const qty = Number(tx.quantity);
    const price = Number(tx.price);
    const fee = Number(tx.fee || 0);
    const cur = holdings.get(sym) || 0;

    if (tx.type === 'BUY') {
      const totalCost = qty * price + fee;
      if (isDemo && cash + 0.01 < totalCost) {
        return {
          valid: false,
          error: `Fonduri insuficiente în contul demo la data ${tx.trade_date}. Disponibil: ${cash.toFixed(2)} ${currency}, necesar: ${totalCost.toFixed(2)} ${currency}.`,
        };
      }
      if (isDemo) {
        cash -= totalCost;
      }
      holdings.set(sym, cur + qty);
    } else {
      const next = cur - qty;
      if (next < -EPS) {
        return {
          valid: false,
          error: `Nu poți vinde ${qty} unități de ${sym} la data ${tx.trade_date}. Cantitate disponibilă la acea dată: ${Number(cur.toFixed(6))}.`,
        };
      }
      holdings.set(sym, Math.max(0, next));
      if (isDemo) {
        cash += Math.max(0, qty * price - fee);
      }
    }
  }
  return { valid: true, finalCash: Number(cash.toFixed(2)) };
}

export function getRangeStartDate(range, earliestDateISO, endISO) {
  if (!earliestDateISO) return endISO;
  if (!range || range === 'ALL') return earliestDateISO;

  const end = parseDateISO(endISO);
  const start = new Date(end.getTime());

  switch (range.toUpperCase()) {
    case '1M':
      start.setUTCMonth(start.getUTCMonth() - 1);
      break;
    case '3M':
      start.setUTCMonth(start.getUTCMonth() - 3);
      break;
    case '6M':
      start.setUTCMonth(start.getUTCMonth() - 6);
      break;
    case '1Y':
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      break;
    default:
      return earliestDateISO;
  }

  const rangeISO = formatDateISO(start);
  return rangeISO > earliestDateISO ? rangeISO : earliestDateISO;
}

export function computePortfolioOverview(portfolio, rawTransactions, range = 'ALL') {
  const sortedTx = sortTransactionsChronologically(rawTransactions);
  const endISO = todayISO();
  const isDemo = Boolean(portfolio.is_demo);
  const initialCash = Number(portfolio.initial_cash || 0);

  if (sortedTx.length === 0) {
    return {
      portfolio: {
        ...portfolio,
        is_demo: isDemo,
        initial_cash: initialCash,
      },
      range,
      summary: {
        isDemo,
        initialCash,
        cashBalance: isDemo ? Number(initialCash.toFixed(2)) : 0,
        totalEquity: isDemo ? Number(initialCash.toFixed(2)) : 0,
        equityPnl: 0,
        equityReturnPct: 0,
        totalValue: 0,
        totalInvested: 0,
        unrealizedPnl: 0,
        realizedPnl: 0,
        totalPnl: 0,
        returnPct: 0,
        totalFees: 0,
        holdingsCount: 0,
        transactionsCount: 0,
        buyCount: 0,
        sellCount: 0,
      },
      holdings: [],
      allocation: [],
      evolution: [],
      markers: [],
      transactions: [],
    };
  }

  const firstTxDate = sortedTx[0].trade_date;
  const latestTxDate = sortedTx[sortedTx.length - 1].trade_date;
  const effectiveEnd = latestTxDate > endISO ? latestTxDate : endISO;

  const txBySymbol = new Map();
  const txByDate = new Map();
  const assetNames = new Map();

  for (const tx of sortedTx) {
    const sym = normalizeSymbol(tx.symbol);
    if (!txBySymbol.has(sym)) txBySymbol.set(sym, []);
    txBySymbol.get(sym).push(tx);

    if (!txByDate.has(tx.trade_date)) txByDate.set(tx.trade_date, []);
    txByDate.get(tx.trade_date).push(tx);

    if (tx.asset_name && tx.asset_name.trim()) {
      assetNames.set(sym, tx.asset_name.trim());
    } else if (!assetNames.has(sym)) {
      assetNames.set(sym, lookupAssetName(sym));
    }
  }

  const priceMaps = new Map();
  const priceSources = new Map();
  for (const [sym, symTxs] of txBySymbol.entries()) {
    const { priceMap, source } = buildPriceMapForSymbol(sym, firstTxDate, effectiveEnd, symTxs);
    priceMaps.set(sym, priceMap);
    priceSources.set(sym, source);
  }

  const allDates = enumerateDates(firstTxDate, effectiveEnd);
  const stateBySymbol = new Map();
  const fullEvolution = [];
  const allMarkers = [];

  let cumulativeRealizedPnl = 0;
  let cumulativeFees = 0;
  let runningCash = isDemo ? initialCash : 0;

  for (const date of allDates) {
    const dayTxs = txByDate.get(date) || [];

    for (const tx of dayTxs) {
      const sym = normalizeSymbol(tx.symbol);
      const st = stateBySymbol.get(sym) || {
        qty: 0,
        costBasis: 0,
        realizedPnl: 0,
        totalFees: 0,
        buyCount: 0,
        sellCount: 0,
      };

      const qty = Number(tx.quantity);
      const price = Number(tx.price);
      const fee = Number(tx.fee || 0);
      cumulativeFees += fee;
      st.totalFees += fee;

      if (tx.type === 'BUY') {
        st.qty += qty;
        st.costBasis += qty * price + fee;
        st.buyCount += 1;
        if (isDemo) {
          runningCash -= qty * price + fee;
        }
      } else {
        const avgCost = st.qty > EPS ? st.costBasis / st.qty : 0;
        const soldQty = Math.min(qty, st.qty);
        const proceeds = soldQty * price - fee;
        const costRemoved = soldQty * avgCost;
        const realized = proceeds - costRemoved;

        st.realizedPnl += realized;
        cumulativeRealizedPnl += realized;
        st.qty = Math.max(0, st.qty - soldQty);
        st.costBasis = st.qty > EPS ? Math.max(0, st.costBasis - costRemoved) : 0;
        st.sellCount += 1;
        if (isDemo) {
          runningCash += Math.max(0, proceeds);
        }
      }

      stateBySymbol.set(sym, st);
    }

    let dayMarketValue = 0;
    let dayInvested = 0;

    for (const [sym, st] of stateBySymbol.entries()) {
      if (st.qty > EPS) {
        const p = priceMaps.get(sym)?.get(date) ?? 0;
        dayMarketValue += st.qty * p;
        dayInvested += st.costBasis;
      }
    }

    const dayUnrealized = dayMarketValue - dayInvested;
    const dayTotalPnl = dayUnrealized + cumulativeRealizedPnl;
    const dayReturnPct = dayInvested > EPS ? (dayUnrealized / dayInvested) * 100 : 0;
    const dayCash = isDemo ? Math.max(0, runningCash) : 0;
    const dayEquity = isDemo ? dayMarketValue + dayCash : dayMarketValue;

    fullEvolution.push({
      date,
      totalValue: Number(dayMarketValue.toFixed(2)),
      totalInvested: Number(dayInvested.toFixed(2)),
      cashBalance: Number(dayCash.toFixed(2)),
      totalEquity: Number(dayEquity.toFixed(2)),
      unrealizedPnl: Number(dayUnrealized.toFixed(2)),
      realizedPnl: Number(cumulativeRealizedPnl.toFixed(2)),
      totalPnl: Number(dayTotalPnl.toFixed(2)),
      returnPct: Number(dayReturnPct.toFixed(2)),
    });

    for (const tx of dayTxs) {
      const sym = normalizeSymbol(tx.symbol);
      allMarkers.push({
        id: tx.id,
        date,
        type: tx.type,
        symbol: sym,
        assetName: assetNames.get(sym) || sym,
        quantity: Number(tx.quantity),
        price: Number(tx.price),
        fee: Number(tx.fee || 0),
        totalAmount: Number((Number(tx.quantity) * Number(tx.price)).toFixed(2)),
        portfolioValueAtDate: Number(dayMarketValue.toFixed(2)),
        portfolioEquityAtDate: Number(dayEquity.toFixed(2)),
        notes: tx.notes || '',
      });
    }
  }

  const holdings = [];
  let totalPortfolioValue = 0;

  for (const [sym, st] of stateBySymbol.entries()) {
    const currentPrice = priceMaps.get(sym)?.get(effectiveEnd) ?? 0;
    const marketValue = st.qty > EPS ? st.qty * currentPrice : 0;
    totalPortfolioValue += marketValue;

    const avgBuyPrice = st.qty > EPS ? st.costBasis / st.qty : 0;
    const unrealizedPnl = marketValue - st.costBasis;
    const unrealizedPnlPct = st.costBasis > EPS ? (unrealizedPnl / st.costBasis) * 100 : 0;

    holdings.push({
      symbol: sym,
      assetName: assetNames.get(sym) || sym,
      quantity: Number(st.qty.toFixed(6)),
      avgBuyPrice: Number(avgBuyPrice.toFixed(4)),
      currentPrice: Number(currentPrice.toFixed(4)),
      priceSource: priceSources.get(sym) || 'estimated',
      costBasis: Number(st.costBasis.toFixed(2)),
      marketValue: Number(marketValue.toFixed(2)),
      unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
      unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2)),
      realizedPnl: Number(st.realizedPnl.toFixed(2)),
      totalPnl: Number((unrealizedPnl + st.realizedPnl).toFixed(2)),
      allocationPct: 0,
      buyCount: st.buyCount,
      sellCount: st.sellCount,
      isOpen: st.qty > EPS,
    });
  }

  for (const h of holdings) {
    h.allocationPct =
      totalPortfolioValue > EPS && h.isOpen
        ? Number(((h.marketValue / totalPortfolioValue) * 100).toFixed(2))
        : 0;
  }

  holdings.sort((a, b) => b.marketValue - a.marketValue || b.totalPnl - a.totalPnl);

  const openHoldings = holdings.filter((h) => h.isOpen);
  const allocation = openHoldings.map((h) => ({
    symbol: h.symbol,
    assetName: h.assetName,
    value: h.marketValue,
    percentage: h.allocationPct,
  }));

  const latestPoint = fullEvolution[fullEvolution.length - 1];
  const buyCount = sortedTx.filter((t) => t.type === 'BUY').length;
  const sellCount = sortedTx.filter((t) => t.type === 'SELL').length;

  const equityPnl = isDemo ? latestPoint.totalEquity - initialCash : latestPoint.totalPnl;
  const equityReturnPct =
    isDemo && initialCash > EPS ? (equityPnl / initialCash) * 100 : latestPoint.returnPct;

  const rangeStart = getRangeStartDate(range, firstTxDate, effectiveEnd);
  const slicedEvolution = fullEvolution.filter((p) => p.date >= rangeStart);
  const slicedMarkers = allMarkers.filter((m) => m.date >= rangeStart);

  return {
    portfolio: {
      ...portfolio,
      is_demo: isDemo,
      initial_cash: initialCash,
    },
    range,
    summary: {
      isDemo,
      initialCash: Number(initialCash.toFixed(2)),
      cashBalance: latestPoint.cashBalance,
      totalEquity: latestPoint.totalEquity,
      equityPnl: Number(equityPnl.toFixed(2)),
      equityReturnPct: Number(equityReturnPct.toFixed(2)),
      totalValue: latestPoint.totalValue,
      totalInvested: latestPoint.totalInvested,
      unrealizedPnl: latestPoint.unrealizedPnl,
      realizedPnl: latestPoint.realizedPnl,
      totalPnl: latestPoint.totalPnl,
      returnPct: latestPoint.returnPct,
      totalFees: Number(cumulativeFees.toFixed(2)),
      holdingsCount: openHoldings.length,
      transactionsCount: sortedTx.length,
      buyCount,
      sellCount,
    },
    holdings,
    allocation,
    evolution: slicedEvolution,
    markers: slicedMarkers,
    transactions: [...sortedTx].reverse(),
  };
}

export function computeAssetEvolution(rawTransactions, rawSymbol, range = 'ALL') {
  const sym = normalizeSymbol(rawSymbol);
  const symTxs = sortTransactionsChronologically(
    rawTransactions.filter((t) => normalizeSymbol(t.symbol) === sym)
  );

  if (symTxs.length === 0) {
    return null;
  }

  const endISO = todayISO();
  const firstTxDate = symTxs[0].trade_date;
  const latestTxDate = symTxs[symTxs.length - 1].trade_date;
  const effectiveEnd = latestTxDate > endISO ? latestTxDate : endISO;

  // Pull deep market history (at least 180 days back, or up to 1-5y from Yahoo Finance)
  const sixMonthsBeforeEnd = parseDateISO(effectiveEnd);
  sixMonthsBeforeEnd.setUTCDate(sixMonthsBeforeEnd.getUTCDate() - 180);
  const minWindowISO = formatDateISO(sixMonthsBeforeEnd);

  const earliestStored = getEarliestStoredPriceDate(sym);
  let chartStart = firstTxDate < minWindowISO ? firstTxDate : minWindowISO;
  if (earliestStored && earliestStored < chartStart) {
    // Cap ALL view at 2 years before end if no earlier tx, or full history back to firstTxDate
    const twoYearsBeforeEnd = parseDateISO(effectiveEnd);
    twoYearsBeforeEnd.setUTCFullYear(twoYearsBeforeEnd.getUTCFullYear() - 2);
    const twoYearsISO = formatDateISO(twoYearsBeforeEnd);
    const desiredStart = firstTxDate < twoYearsISO ? firstTxDate : twoYearsISO;
    chartStart = earliestStored > desiredStart ? earliestStored : desiredStart;
  }

  const { priceMap, source } = buildPriceMapForSymbol(sym, chartStart, effectiveEnd, symTxs);
  const allDates = enumerateDates(chartStart, effectiveEnd);

  const txByDate = new Map();
  let assetName = lookupAssetName(sym);
  for (const tx of symTxs) {
    if (!txByDate.has(tx.trade_date)) txByDate.set(tx.trade_date, []);
    txByDate.get(tx.trade_date).push(tx);
    if (tx.asset_name && tx.asset_name.trim()) assetName = tx.asset_name.trim();
  }

  let qty = 0;
  let costBasis = 0;
  let realizedPnl = 0;

  const fullSeries = [];
  const allMarkers = [];

  for (const date of allDates) {
    const dayTxs = txByDate.get(date) || [];
    for (const tx of dayTxs) {
      const q = Number(tx.quantity);
      const p = Number(tx.price);
      const fee = Number(tx.fee || 0);

      if (tx.type === 'BUY') {
        qty += q;
        costBasis += q * p + fee;
      } else {
        const avg = qty > EPS ? costBasis / qty : 0;
        const sold = Math.min(q, qty);
        realizedPnl += sold * p - fee - sold * avg;
        qty = Math.max(0, qty - sold);
        costBasis = qty > EPS ? Math.max(0, costBasis - sold * avg) : 0;
      }

      allMarkers.push({
        id: tx.id,
        date,
        type: tx.type,
        symbol: sym,
        assetName,
        quantity: q,
        price: p,
        fee,
        totalAmount: Number((q * p).toFixed(2)),
        notes: tx.notes || '',
      });
    }

    const marketPrice = priceMap.get(date) ?? 0;
    const avgCost = qty > EPS ? costBasis / qty : null;

    fullSeries.push({
      date,
      price: Number(marketPrice.toFixed(4)),
      avgCost: avgCost !== null ? Number(avgCost.toFixed(4)) : null,
      quantityHeld: Number(qty.toFixed(6)),
      positionValue: Number((qty * marketPrice).toFixed(2)),
    });
  }

  const latest = fullSeries[fullSeries.length - 1];
  const avgBuyPrice = qty > EPS ? costBasis / qty : 0;
  const unrealizedPnl = qty * latest.price - costBasis;
  const unrealizedPnlPct = costBasis > EPS ? (unrealizedPnl / costBasis) * 100 : 0;

  const rangeStart = getRangeStartDate(range, chartStart, effectiveEnd);
  const slicedSeries = fullSeries.filter((p) => p.date >= rangeStart);
  const slicedMarkers = allMarkers.filter((m) => m.date >= rangeStart);

  return {
    symbol: sym,
    assetName,
    priceSource: source,
    range,
    metrics: {
      currentPrice: latest.price,
      quantityHeld: Number(qty.toFixed(6)),
      avgBuyPrice: Number(avgBuyPrice.toFixed(4)),
      costBasis: Number(costBasis.toFixed(2)),
      marketValue: Number((qty * latest.price).toFixed(2)),
      unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
      unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2)),
      realizedPnl: Number(realizedPnl.toFixed(2)),
    },
    series: slicedSeries,
    markers: slicedMarkers,
  };
}
