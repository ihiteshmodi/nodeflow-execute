import { describe, expect, it } from "vitest";
import { createObservable } from "./observable";

describe("observable", () => {
  it("keeps offering the server-rendered value after it has changed", () => {
    const store = createObservable("loading");
    store.set("ready");

    expect([store.get(), store.getInitial()]).toEqual(["ready", "loading"]);
  });
});
