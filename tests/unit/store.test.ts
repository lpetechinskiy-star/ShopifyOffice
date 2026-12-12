import { describe, expect, it } from "vitest";
import { createStore, replaceEqualDeep } from "@/lib/store";

describe("replaceEqualDeep", () => {
  it("keeps the previous object when the data is the same", () => {
    const prev = { a: 1, list: [{ id: "x", n: 2 }], nested: { s: "t" } };
    const next = JSON.parse(JSON.stringify(prev));
    expect(replaceEqualDeep(prev, next)).toBe(prev);
  });

  it("shares unchanged parts and replaces changed ones", () => {
    const prev = {
      at: 1,
      agents: [
        { id: "a", act: "idle" },
        { id: "b", act: "idle" },
      ],
      screen: { q: 0 },
    };
    const next = {
      at: 2,
      agents: [
        { id: "a", act: "idle" },
        { id: "b", act: "working" },
      ],
      screen: { q: 0 },
    };
    const out = replaceEqualDeep(prev, next);
    expect(out).not.toBe(prev);
    expect(out.at).toBe(2);
    expect(out.screen).toBe(prev.screen);
    expect(out.agents).not.toBe(prev.agents);
    expect(out.agents[0]).toBe(prev.agents[0]);
    expect(out.agents[1]).toEqual({ id: "b", act: "working" });
  });

  it("notices added and removed keys", () => {
    expect(
      replaceEqualDeep<Record<string, number>>({ a: 1 }, { a: 1, b: 2 }),
    ).toEqual({ a: 1, b: 2 });
    expect(
      replaceEqualDeep<Record<string, number>>({ a: 1, b: 2 }, { a: 1 }),
    ).toEqual({ a: 1 });
  });
});

describe("createStore", () => {
  it("notifies only when the data really changes", () => {
    const store = createStore({ n: 1, list: [1, 2] });
    let calls = 0;
    store.subscribe(() => calls++);
    store.set({ n: 1, list: [1, 2] });
    expect(calls).toBe(0);
    const list = store.get().list;
    store.set({ n: 2, list: [1, 2] });
    expect(calls).toBe(1);
    expect(store.get().list).toBe(list);
  });
});

describe("office polling", () => {
  it("a poll that only moves the clock leaves every agent as it was", () => {
    const agent = (id: string, activity: string) => ({
      id,
      enabled: true,
      activity,
      activeTask: null,
      queuedCount: 0,
      pendingApprovals: 0,
    });
    const snap = (at: string) => ({
      generatedAt: at,
      agents: [agent("a", "idle"), agent("b", "working")],
    });
    const store = createStore(snap("10:00:00"));
    const agents = store.get().agents;
    // the 3D desks select their agent's activity, the canvas the list
    const activity = () =>
      store.get().agents.find((a) => a.id === "b")?.activity;
    const before = activity();
    store.set(snap("10:00:05"));
    expect(store.get().agents).toBe(agents);
    expect(activity()).toBe(before);
  });
});
