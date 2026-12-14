import { describe, expect, it } from "vitest";
import { isTaskAssignable, isTaskClosed } from "@/lib/tasks";

describe("task status helpers", () => {
  it("treats completed, cancelled and closed work orders as closed", () => {
    for (const s of ["COMPLETED", "CANCELLED", "CLOSED", "completed"]) {
      expect(isTaskClosed(s)).toBe(true);
      expect(isTaskAssignable(s)).toBe(false);
    }
  });

  it("allows assigning open and in-progress work orders", () => {
    for (const s of ["OPEN", "ASSIGNED", "IN_PROGRESS", "", null, undefined]) {
      expect(isTaskAssignable(s)).toBe(true);
    }
  });
});
