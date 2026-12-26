import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { brand } from "../shared/brand";
import { firmwareDir } from "../scripts/lib/repoPaths.mjs";

const read = (file: string): string => readFileSync(resolve(__dirname, "..", file), "utf8");
const pkg = JSON.parse(read("package.json")) as Record<string, unknown> & { repository: { url: string } };
const builder = read("electron-builder.yml");
/** First top-level `key: value` of the YAML. */
const yamlTop = (key: string): string | undefined => builder.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, "m"))?.[1];

describe("brand matches package.json", () => {
  it("name and desktop file use the package name", () => {
    expect(pkg.name).toBe(brand.packageName);
    expect(pkg.desktopName).toBe(`${brand.packageName}.desktop`);
  });
  it("productName, description, author and homepage", () => {
    expect(pkg.productName).toBe(brand.name);
    expect(pkg.description).toBe(brand.tagline);
    expect(pkg.author).toBe(brand.author);
    expect(pkg.homepage).toBe(brand.links.website);
  });
  it("repo, source and releases links name the same GitHub repository", () => {
    expect(brand.repo).toMatch(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/);
    expect(brand.links.source).toBe(`https://github.com/${brand.repo}`);
    expect(brand.links.releases).toBe(`https://github.com/${brand.repo}/releases`);
  });
  it("repository points at the source link", () => {
    expect(pkg.repository.url.replace(/\.git$/, "")).toBe(brand.links.source);
  });
});

describe("brand matches electron-builder.yml", () => {
  it("appId, productName and copyright", () => {
    expect(yamlTop("appId")).toBe(brand.appId);
    expect(yamlTop("productName")).toBe(brand.name);
    expect(yamlTop("copyright")).toBe(brand.copyright);
  });
  it("registers the deep-link scheme", () => {
    expect(builder).toMatch(new RegExp(`^protocols:[\\s\\S]*?schemes:\\s*\\n\\s*- ${brand.scheme}\\s*$`, "m"));
    expect(builder).toContain(`x-scheme-handler/${brand.scheme}`);
  });
  it("names the executable and artifacts after the package", () => {
    expect(builder).toMatch(new RegExp(`^\\s+executableName: ${brand.packageName}$`, "m"));
    expect(yamlTop("artifactName")).toMatch(new RegExp(`^${brand.packageName}_`));
  });
  it("ships the notices and the art credits as resources", () => {
    expect(builder).toMatch(/from: THIRD_PARTY_NOTICES\.md\s*\n\s+to: THIRD_PARTY_NOTICES\.md/);
    expect(builder).toMatch(/from: \.\.\/CREDITS\.md\s*\n\s+to: CREDITS\.md/);
  });
});

describe("brand matches the firmware config", () => {
  it("website is project.website of firmware/config.yaml", () => {
    const config = parse(readFileSync(resolve(firmwareDir, "config.yaml"), "utf8")) as { project: { website: string } };
    expect(brand.links.website).toBe(config.project.website);
    expect(brand.links.cli).toBe(`${config.project.website}/cli/`);
  });
});
