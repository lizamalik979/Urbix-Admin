import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { fetchAllPages, type FetchedPage } from "./fetchAllPages";

const pages = (count: number, total = count * 2) => async (page: number): Promise<FetchedPage<number>> => ({
  success: true,
  items: [page * 10, page * 10 + 1],
  pagination: { total, hasNextPage: page < count },
});

describe("fetchAllPages", () => {
  test("reads every page until the server has no next page", async () => {
    const res = await fetchAllPages(pages(3), 50);
    assert.deepEqual(res.items, [10, 11, 20, 21, 30, 31]);
    assert.equal(res.truncated, false);
    assert.equal(res.total, 6);
  });

  test("reports truncation when the cap is hit with pages left", async () => {
    const res = await fetchAllPages(pages(5), 2);
    assert.equal(res.items.length, 4);
    assert.equal(res.truncated, true);
    assert.equal(res.total, 10);
  });

  test("a failed page throws with the server's message instead of returning a partial list", async () => {
    const fetchPage = async (page: number): Promise<FetchedPage<number>> =>
      page === 3 ? { success: false, message: "Too many requests", items: [] } : pages(5)(page);
    await assert.rejects(fetchAllPages(fetchPage, 50), /Too many requests/);
  });
});
