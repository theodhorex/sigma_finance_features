import { describe, expect, it } from "vitest";
import {
  calculatePaginationWindow,
  buildListQueryString,
  getSingleParam,
} from "@/app/components/list/helpers";

describe("list helpers", () => {
  describe("getSingleParam", () => {
    it("returns undefined for undefined", () => {
      expect(getSingleParam(undefined)).toBeUndefined();
    });

    it("returns string as is", () => {
      expect(getSingleParam("hello")).toBe("hello");
    });

    it("returns first element for string array", () => {
      expect(getSingleParam(["first", "second"])).toBe("first");
    });
  });

  describe("buildListQueryString", () => {
    it("builds query string omitting undefined, null, and empty strings", () => {
      const qs = buildListQueryString({
        month: 10,
        year: 2026,
        q: "",
        category: undefined,
        sumber: null,
        page: 2,
      });
      expect(qs).toBe("month=10&year=2026&page=2");
    });

    it("handles empty params object", () => {
      expect(buildListQueryString({})).toBe("");
    });
  });

  describe("calculatePaginationWindow", () => {
    it("returns empty array for totalPages <= 1", () => {
      expect(calculatePaginationWindow(1, 1)).toEqual([]);
      expect(calculatePaginationWindow(1, 0)).toEqual([]);
    });

    it("returns all pages when totalPages <= 5", () => {
      expect(calculatePaginationWindow(2, 3)).toEqual([1, 2, 3]);
      expect(calculatePaginationWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
    });

    it("windows around current page when near start", () => {
      expect(calculatePaginationWindow(1, 10)).toEqual([1, 2, 3, 4, 5]);
      expect(calculatePaginationWindow(2, 10)).toEqual([1, 2, 3, 4, 5]);
    });

    it("windows around current page when in middle", () => {
      expect(calculatePaginationWindow(5, 10)).toEqual([3, 4, 5, 6, 7]);
    });

    it("windows around current page when near end", () => {
      expect(calculatePaginationWindow(9, 10)).toEqual([6, 7, 8, 9, 10]);
      expect(calculatePaginationWindow(10, 10)).toEqual([6, 7, 8, 9, 10]);
    });
  });
});
