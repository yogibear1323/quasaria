import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dataForPair, pairId, readyForPair, seedLimitPrice, type PairPayload } from "../src/pages/Trade";
import type { Book } from "../src/lib/demo";

const src = readFileSync(new URL("../src/pages/Trade.tsx", import.meta.url), "utf8");

const xlmUsdc = pairId("XLM", "USDC-GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN");
const glacier = pairId("GLACIERQ-GDC4U6RG7XF5CQBZTR2JVV57QFP65PJGNLYNCNN73AIMEZUK5EWMWL5T", "XLM");
const empty: Book = { bids: [], asks: [], source: "horizon" };
const xlmBook: Book = {
  bids: [{ price: 0.12346, amount: 100 }],
  asks: [{ price: 0.12357, amount: 200 }],
  source: "horizon",
};
const glacierBook: Book = {
  bids: [{ price: 0.0000001, amount: 10_000_000 }],
  asks: [{ price: 0.00001, amount: 994_283_106 }],
  source: "horizon",
};

describe("exchange pair payloads", () => {
  it("hides the previous pair's book the moment the selection changes", () => {
    const loaded: PairPayload<Book> = { pair: xlmUsdc, data: xlmBook };
    expect(dataForPair(glacier, loaded, empty)).toEqual(empty);
    expect(readyForPair(glacier, loaded)).toBe(false);
    expect(seedLimitPrice(dataForPair(glacier, loaded, empty))).toBe("");
  });

  it("shows a book only after that pair's own response lands", () => {
    expect(dataForPair(glacier, null, empty)).toEqual(empty);
    expect(readyForPair(glacier, null)).toBe(false);
    const loaded: PairPayload<Book> = { pair: glacier, data: glacierBook };
    expect(dataForPair(glacier, loaded, empty)).toBe(glacierBook);
    expect(readyForPair(glacier, loaded)).toBe(true);
    expect(seedLimitPrice(glacierBook)).toBe((0.00001).toPrecision(4));
    expect(Number(seedLimitPrice(glacierBook))).toBeCloseTo(0.00001, 10);
  });

  it("drops a late response from a pair the user already left", () => {
    let selected = xlmUsdc;
    let loaded: PairPayload<Book> | null = { pair: xlmUsdc, data: xlmBook };
    selected = glacier;
    expect(dataForPair(selected, loaded, empty)).toEqual(empty);
    // The XLM/USDC request resolves after the switch.
    loaded = { pair: xlmUsdc, data: xlmBook };
    expect(dataForPair(selected, loaded, empty).asks[0]?.price).toBeUndefined();
    // GLACIERQ resolves, then an older XLM response arrives again.
    loaded = { pair: glacier, data: glacierBook };
    expect(dataForPair(selected, loaded, empty).asks[0].price).toBe(0.00001);
    loaded = { pair: xlmUsdc, data: xlmBook };
    expect(dataForPair(selected, loaded, empty)).toEqual(empty);
    // Switching back shows XLM again and ignores a late GLACIERQ payload.
    selected = xlmUsdc;
    expect(dataForPair(selected, { pair: glacier, data: glacierBook }, empty)).toEqual(empty);
    expect(dataForPair(selected, { pair: xlmUsdc, data: xlmBook }, empty).bids[0].price).toBe(0.12346);
  });

  it("treats a confirmed empty book as this pair's data, not as still loading", () => {
    const loaded: PairPayload<Book> = { pair: glacier, data: empty };
    expect(readyForPair(glacier, loaded)).toBe(true);
    expect(dataForPair(glacier, loaded, xlmBook)).toEqual(empty);
    expect(seedLimitPrice(empty)).toBe("");
  });

  it("does not seed the limit field from a hardcoded XLM-like price", () => {
    expect(src).not.toContain("0.1234");
    expect(src).toContain("dataForPair(pair, bookState, EMPTY_BOOK)");
    expect(src).toContain("readyForPair(pair, bookState)");
    expect(src).toContain("fetchOrderBook(b, q, false)");
    expect(src).not.toMatch(/demoBook|demoCandles/);
  });
});
