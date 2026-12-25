import { test } from "node:test";
import assert from "node:assert/strict";
import { acquirePageScrollLock } from "../src/components/weather/page-scroll-lock";

function withBody(
  overflow: string,
  check: (
    body: { style: { overflow: string } },
    acquire: () => () => void,
  ) => void,
) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const body = { style: { overflow } };
  const releases: (() => void)[] = [];
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { body },
  });
  try {
    check(body, () => {
      const release = acquirePageScrollLock();
      releases.push(release);
      return release;
    });
  } finally {
    releases.forEach((release) => release());
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("the last overlay restores the body's original overflow", () => {
  withBody("auto", (body, acquire) => {
    const release = acquire();
    assert.equal(body.style.overflow, "hidden");
    release();
    assert.equal(body.style.overflow, "auto");
  });
});

test("a queued popover close cannot unlock an active current-weather modal", () => {
  withBody("", (body, acquire) => {
    const closePopover = acquire();
    const closeModal = acquire();
    closePopover();
    closePopover();
    assert.equal(body.style.overflow, "hidden");
    closeModal();
    assert.equal(body.style.overflow, "");
  });
});

test("closing the newer overlay first leaves the earlier overlay locked", () => {
  withBody("scroll", (body, acquire) => {
    const closeFirst = acquire();
    const closeSecond = acquire();
    closeSecond();
    assert.equal(body.style.overflow, "hidden");
    closeFirst();
    assert.equal(body.style.overflow, "scroll");
  });
});

test("route cleanup and close cleanup are idempotent across later overlays", () => {
  withBody("", (body, acquire) => {
    const unmountFirst = acquire();
    const unmountSecond = acquire();
    unmountFirst();
    unmountSecond();
    assert.equal(body.style.overflow, "");
    unmountFirst();
    const closeNext = acquire();
    unmountSecond();
    assert.equal(body.style.overflow, "hidden");
    closeNext();
    closeNext();
    assert.equal(body.style.overflow, "");
  });
});

test("an existing body lock is preserved when this feature releases its lock", () => {
  withBody("hidden", (body, acquire) => {
    acquire()();
    assert.equal(body.style.overflow, "hidden");
  });
});

test("acquiring a scroll lock without a browser document is harmless", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Reflect.deleteProperty(globalThis, "document");
  try {
    const release = acquirePageScrollLock();
    assert.doesNotThrow(() => {
      release();
      release();
    });
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
  }
});
