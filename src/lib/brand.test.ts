import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND, ECOSYSTEM_PRODUCTS, pageTitle } from "./brand";

describe("BUILD by DOT product identity & PWA manifest", () => {
  it("exposes BUILD as primary app name and BUILD by DOT as endorsed full name", () => {
    expect(BRAND.appName).toBe("BUILD");
    expect(BRAND.appFullName).toBe("BUILD by DOT");
    expect(BRAND.endorsement).toBe("by DOT");
    expect(BRAND.ecosystemName).toBe("DOT");
    expect(BRAND.parentName).toBe("Avantage Group");
    expect(pageTitle("Command Centre")).toBe("Command Centre — BUILD");
  });

  it("maintains clear product boundaries across the DOT and Avantage ecosystem", () => {
    const names = ECOSYSTEM_PRODUCTS.map((p) => p.name);
    expect(names).toEqual(["BUILD by DOT", "PING by DOT", "GRIOT AI", "AURION"]);
    const current = ECOSYSTEM_PRODUCTS.filter((p) => p.status === "this-app");
    expect(current).toHaveLength(1);
    expect(current[0]?.id).toBe("build");
  });

  it("ships a compliant BUILD PWA webmanifest and icons", () => {
    const manifestRaw = fs.readFileSync(
      path.resolve("public/manifest.webmanifest"),
      "utf-8",
    );
    const manifest = JSON.parse(manifestRaw) as {
      name: string;
      short_name: string;
      display: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.name).toBe("BUILD by DOT");
    expect(manifest.short_name).toBe("BUILD");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of manifest.icons) {
      const iconPath = path.resolve("public", icon.src.replace(/^\/+/, ""));
      expect(fs.existsSync(iconPath)).toBe(true);
    }
    expect(fs.existsSync(path.resolve("public/offline.html"))).toBe(true);
    expect(fs.existsSync(path.resolve("public/sw.js"))).toBe(true);
  });
});
