import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  abortProgressSave,
  beginProgressSave,
  createProgressSaveQueue,
  finishProgressSave,
  isCurrentSaveGeneration,
  queueProgressSave,
  shouldDrainQueueAfterSave,
} from "./reading-progress-save";

describe("queueProgressSave", () => {
  it("cancels a pending save when scrolling back near the last saved value", () => {
    let queue = createProgressSaveQueue(40);
    queue = queueProgressSave(queue, 60);
    assert.equal(queue.pending, 60);

    queue = queueProgressSave(queue, 40);
    assert.equal(queue.pending, null);
    assert.equal(queue.lastSaved, 40);
  });
});

describe("finishProgressSave", () => {
  it("keeps pending progress after a failed save so it can retry later", () => {
    let queue = queueProgressSave(createProgressSaveQueue(40), 58);
    const started = beginProgressSave(queue);
    assert.equal(started.value, 58);

    queue = finishProgressSave(started.queue, 58, false);
    assert.equal(queue.lastSaved, 40);
    assert.equal(queue.pending, 58);
    assert.equal(queue.inFlight, null);
    assert.equal(shouldDrainQueueAfterSave(false, queue), false);
  });

  it("does not restore a cancelled in-flight value after that save fails", () => {
    let queue = queueProgressSave(createProgressSaveQueue(40), 58);
    queue = beginProgressSave(queue).queue;
    queue = queueProgressSave(queue, 40);
    assert.equal(queue.pending, null);
    assert.equal(queue.clearedWhileInFlight, true);

    queue = finishProgressSave(queue, 58, false);
    assert.equal(queue.lastSaved, 40);
    assert.equal(queue.pending, null);
    assert.equal(queue.inFlight, null);
  });

  it("advances lastSaved only after a successful save", () => {
    let queue = queueProgressSave(createProgressSaveQueue(40), 58);
    const started = beginProgressSave(queue);
    queue = finishProgressSave(started.queue, 58, true);
    assert.equal(queue.lastSaved, 58);
    assert.equal(queue.pending, null);
  });
});

describe("shouldDrainQueueAfterSave", () => {
  it("does not immediately retry a failed save", () => {
    let queue = queueProgressSave(createProgressSaveQueue(40), 58);
    queue = beginProgressSave(queue).queue;
    queue = finishProgressSave(queue, 58, false);
    assert.equal(shouldDrainQueueAfterSave(false, queue), false);
  });

  it("drains a newer pending value only after the previous save succeeds", () => {
    let queue = queueProgressSave(createProgressSaveQueue(40), 50);
    queue = beginProgressSave(queue).queue;
    queue = queueProgressSave(queue, 70);
    queue = finishProgressSave(queue, 50, true);
    assert.equal(shouldDrainQueueAfterSave(true, queue), true);
    assert.equal(beginProgressSave(queue).value, 70);
  });
});

describe("isCurrentSaveGeneration", () => {
  it("ignores stale or aborted save completions", () => {
    assert.equal(isCurrentSaveGeneration(1, 1, false), true);
    assert.equal(isCurrentSaveGeneration(1, 2, false), false);
    assert.equal(isCurrentSaveGeneration(2, 2, true), false);
  });
});

describe("beginProgressSave", () => {
  it("serializes saves and sends the latest queued value after the in-flight request", () => {
    let queue = queueProgressSave(createProgressSaveQueue(40), 50);
    const first = beginProgressSave(queue);
    assert.equal(first.value, 50);

    queue = queueProgressSave(first.queue, 70);
    const blocked = beginProgressSave(queue);
    assert.equal(blocked.value, null);
    assert.equal(blocked.queue.pending, 70);
    assert.equal(blocked.queue.inFlight, 50);

    queue = finishProgressSave(blocked.queue, 50, true);
    const second = beginProgressSave(queue);
    assert.equal(second.value, 70);
    assert.equal(second.queue.lastSaved, 50);
  });

  it("lets a page-exit abort keep the latest unsaved value", () => {
    let queue = queueProgressSave(createProgressSaveQueue(40), 55);
    queue = beginProgressSave(queue).queue;
    queue = queueProgressSave(queue, 72);
    queue = abortProgressSave(queue);
    assert.equal(queue.inFlight, null);
    assert.equal(queue.pending, 72);
    assert.equal(queue.lastSaved, 40);
  });
});
