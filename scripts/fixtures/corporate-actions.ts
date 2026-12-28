// Six corporate actions on one fictional account, as IBKR's Flex query lays them out: a 4 for 1 split, a 1 for 10 reverse split with cash in lieu, a merger in shares, one for cash, one for shares and cash, and a symbol change. Every name and figure is made up.
const trade = (sym: string, date: string, side: "BUY" | "SELL", qty: number, price: number, extra = "") =>
  `<Trade accountId="U1" currency="USD" assetCategory="STK" symbol="${sym}" tradeDate="${date}" quantity="${side === "SELL" ? -qty : qty}" tradePrice="${price}" netCash="${side === "SELL" ? qty * price : -qty * price}" buySell="${side}" levelOfDetail="EXECUTION" ${extra}/>`;
const pos = (sym: string, qty: number, price: number, cost: number) =>
  `<OpenPosition accountId="U1" currency="USD" assetCategory="STK" symbol="${sym}" position="${qty}" markPrice="${price}" positionValue="${qty * price}" costBasisMoney="${cost}" levelOfDetail="SUMMARY" />`;
const ca = (sym: string, date: string, type: string, qty: number, description: string, extra = "") =>
  `<CorporateAction accountId="U1" currency="USD" assetCategory="STK" symbol="${sym}" reportDate="${date}" type="${type}" quantity="${qty}" description="${description}" ${extra}/>`;

export const CORPORATE_ACTIONS_XML = `<FlexQueryResponse><FlexStatements><FlexStatement accountId="U1" fromDate="20260101" toDate="20260710">
<AccountInformation accountId="U1" currency="USD" />
<OpenPositions>
${pos("AAA", 20, 110, 2000)}
${pos("BBB", 10, 25, 207.5)}
${pos("DDD", 25, 90, 2000)}
${pos("GGG", 20, 80, 1500)}
${pos("III", 20, 12, 200)}
</OpenPositions>
<Trades>
${trade("AAA", "20260302", "BUY", 10, 400)}
${trade("AAA", "20260701", "SELL", 20, 110)}
${trade("BBB", "20260202", "BUY", 105, 2)}
${trade("CCC", "20260115", "BUY", 50, 40)}
${trade("EEE", "20260210", "BUY", 20, 30)}
${trade("FFF", "20260310", "BUY", 40, 50)}
${trade("HHH", "20260401", "BUY", 30, 10)}
${trade("III", "20260705", "SELL", 10, 12)}
</Trades>
<CorporateActions>
${ca("AAA", "20260610", "FS", 30, "AAA(US0000000001) SPLIT 4 FOR 1 (AAA, AAA INC, US0000000001)")}
${ca("BBB", "20260615", "RS", -105, "BBB(US0000000002) SPLIT 1 FOR 10 (BBB, BBB CORP, US0000000022)", 'proceeds="12.5" amount="12.5"')}
${ca("BBB", "20260615", "RS", 10, "BBB(US0000000002) SPLIT 1 FOR 10 (BBB, BBB CORP, US0000000022)")}
${ca("CCC", "20260620", "TC", -50, "CCC(US0000000003) MERGED(ACQUISITION) WITH US0000000004 1 FOR 2 (DDD, DDD HOLDINGS, US0000000004)")}
${ca("DDD", "20260620", "TC", 25, "CCC(US0000000003) MERGED(ACQUISITION) WITH US0000000004 1 FOR 2 (DDD, DDD HOLDINGS, US0000000004)", 'value="2250"')}
${ca("EEE", "20260628", "TC", -20, "EEE(US0000000005) MERGED(ACQUISITION) FOR USD 45.00 PER SHARE (EEE, EEE CO, US0000000005)", 'proceeds="900" amount="900"')}
${ca("FFF", "20260629", "TC", -40, "FFF(US0000000006) MERGED(ACQUISITION) WITH US0000000007 1 FOR 2 AND USD 15.00 (GGG, GGG GROUP, US0000000007)", 'proceeds="600" amount="600"')}
${ca("GGG", "20260629", "TC", 20, "FFF(US0000000006) MERGED(ACQUISITION) WITH US0000000007 1 FOR 2 AND USD 15.00 (GGG, GGG GROUP, US0000000007)", 'value="1600"')}
${ca("HHH", "20260630", "IC", -30, "HHH(US0000000008) CUSIP/ISIN CHANGE TO (US0000000009) (III, III INC, US0000000009)")}
${ca("III", "20260630", "IC", 30, "HHH(US0000000008) CUSIP/ISIN CHANGE TO (US0000000009) (III, III INC, US0000000009)")}
</CorporateActions>
</FlexStatement></FlexStatements></FlexQueryResponse>`;
