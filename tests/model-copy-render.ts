import { test } from "node:test";
import assert from "node:assert/strict";
import type { ReactNode } from "react";
import { isValidElement } from "react";
import { ModelComparison } from "../src/components/weather/ModelComparison";
import { FogModelGuide } from "../src/components/weather/FogModelGuide";
import { evaluateShadow } from "../src/lib/weather/shadow-quality";
import { evaluate } from "../src/lib/weather/quality";
import model from "../src/lib/weather/artifacts/fog-2h-v1.json";

function content(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(content).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return content(node.props.children);
  return "";
}
function comparison(samples: number, positives: number) {
  const quality = { available: true, ...evaluateShadow([], [], "copy-test") };
  for (const source of ["model", "taf", "persistence"] as const)
    Object.assign(quality.paired[source], {
      samples,
      positiveReadings: positives,
      brier: 0.1,
    });
  return quality;
}

test("comparison copy uses Polish forecast and locative case forms", () => {
  for (const [count, word] of [
    [1, "prognozę"],
    [2, "prognozy"],
    [5, "prognoz"],
    [12, "prognoz"],
    [21, "prognoz"],
    [22, "prognozy"],
  ] as const) {
    const text = content(
      ModelComparison({ quality: comparison(count, 1), locale: "pl" }),
    );
    assert.ok(text.includes(`Porównaliśmy ${count} ${word}`));
    assert.ok(text.includes("W 1 przypadku widzialność"));
    assert.ok(!text.includes("1 przypadkach"));
  }
  assert.ok(
    content(ModelComparison({ quality: comparison(66, 2), locale: "pl" })).includes(
      "W 2 przypadkach widzialność",
    ),
  );
});

test("comparison copy uses singular English forecast and case", () => {
  const one = content(
    ModelComparison({ quality: comparison(1, 1), locale: "en" }),
  );
  assert.ok(one.includes("We compared 1 forecast with"));
  assert.ok(one.includes("in 1 case."));
  const many = content(
    ModelComparison({ quality: comparison(66, 2), locale: "en" }),
  );
  assert.ok(many.includes("66 forecasts"));
  assert.ok(many.includes("in 2 cases."));
});

test("one low-visibility outcome cannot look sufficient merely because the table has many comparisons", () => {
  for (const samples of [30, 66, 150])
    for (const locale of ["pl", "en"] as const) {
      const text = content(
        ModelComparison({ quality: comparison(samples, 1), locale }),
      );
      const warning =
        locale === "pl"
          ? "Za mało danych, by wskazać lepszy model."
          : "There is not enough evidence to identify a better model.";
      const table =
        locale === "pl" ? "Porównanie prognoz:" : "Forecast comparison:";
      assert.ok(text.indexOf(warning) >= 0);
      assert.ok(text.indexOf(warning) < text.indexOf(table));
      assert.ok(text.includes(locale === "pl" ? "niezależne przypadki" : "Independent cases"));
    }
});

test("fog guide training count remains grammatical for one example in both languages", () => {
  const original = model.training.samples;
  try {
    model.training.samples = 1;
    const quality = { available: true, ...evaluate([], []), shadow: comparison(1, 1) };
    assert.ok(content(FogModelGuide({ quality, locale: "pl" })).includes("Na 1 przykładzie z lat"));
    assert.ok(content(FogModelGuide({ quality, locale: "en" })).includes("On 1 example from"));
  } finally {
    model.training.samples = original;
  }
});
