// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import {
  DEFAULT_PREFERENCES,
  FONT_SIZE_SCALE,
  applyPreferencesToDocument,
  parsePreferences,
} from "./preferences";

describe("preferences helpers", () => {
  it("falls back to defaults for empty or invalid payloads", () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences("bad")).toEqual(DEFAULT_PREFERENCES);
    expect(
      parsePreferences({
        fontFamily: "comic-sans",
        fontSize: "huge",
        reduceMotion: "yes",
        highContrast: true,
        density: "compact",
      }),
    ).toEqual({
      fontFamily: "brand",
      fontSize: "default",
      reduceMotion: false,
      highContrast: true,
      density: "compact",
    });
  });

  it("parses valid preferences cleanly", () => {
    const valid = {
      fontFamily: "inter",
      fontSize: "large",
      reduceMotion: true,
      highContrast: true,
      density: "compact",
    };
    expect(parsePreferences(valid)).toEqual(valid);
  });

  it("exposes documented font-size scale percentages", () => {
    expect(FONT_SIZE_SCALE.small.pct).toBe("90%");
    expect(FONT_SIZE_SCALE.default.pct).toBe("100%");
    expect(FONT_SIZE_SCALE.large.pct).toBe("112.5%");
  });

  it("applies preference data attributes directly onto documentElement", () => {
    applyPreferencesToDocument({
      fontFamily: "inter",
      fontSize: "large",
      reduceMotion: true,
      highContrast: true,
      density: "compact",
    });
    const ds = document.documentElement.dataset;
    expect(ds.fontFamily).toBe("inter");
    expect(ds.fontSize).toBe("large");
    expect(ds.reduceMotion).toBe("true");
    expect(ds.highContrast).toBe("true");
    expect(ds.density).toBe("compact");
  });
});
