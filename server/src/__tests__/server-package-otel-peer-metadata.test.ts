import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Infrastructure tracing providers and exporters remain optional peers.
 * Company connection tests use the resource utility and OTLP serializers as
 * regular dependencies, without creating a provider or enabling tracing.
 * `instrumentation.test.ts` guards opt-in provider initialization and fail-open
 * bootstrap when the optional provider packages are absent.
 */

const RUNTIME_OTEL_PACKAGES = [
  "@opentelemetry/sdk-node",
  "@opentelemetry/auto-instrumentations-node",
  "@opentelemetry/semantic-conventions",
  "@opentelemetry/exporter-trace-otlp-proto",
] as const;

const OPTIONAL_EXPORTER_PACKAGES = [
  "@opentelemetry/exporter-trace-otlp-grpc",
  "@opentelemetry/exporter-trace-otlp-http",
] as const;

const OTEL_PACKAGES = [...RUNTIME_OTEL_PACKAGES, ...OPTIONAL_EXPORTER_PACKAGES] as const;
const packageJsonPath = fileURLToPath(new URL("../../package.json", import.meta.url));

describe("server package OpenTelemetry peer metadata", () => {
  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  };

  it.each(RUNTIME_OTEL_PACKAGES)(
    "installs %s as a normal runtime dependency",
    (packageName) => {
      expect(packageJson.dependencies?.[packageName]).toBeDefined();
      expect(packageJson.devDependencies?.[packageName]).toBeUndefined();
    },
  );

  it.each(OPTIONAL_EXPORTER_PACKAGES)(
    "keeps %s out of normal dependencies",
    (packageName) => {
      expect(packageJson.dependencies?.[packageName]).toBeUndefined();
      expect(packageJson.devDependencies?.[packageName]).toBeUndefined();
    },
  );

  it.each(OTEL_PACKAGES)(
    "declares %s as an optional peer for compatible self-hosted installs",
    (packageName) => {
      expect(packageJson.peerDependencies?.[packageName]).toBeDefined();
      expect(packageJson.peerDependenciesMeta?.[packageName]?.optional).toBe(true);
    },
  );

  it("keeps @opentelemetry/api as a normal dependency", () => {
    expect(packageJson.dependencies?.["@opentelemetry/api"]).toBeDefined();
    expect(packageJson.peerDependencies?.["@opentelemetry/api"]).toBeUndefined();
  });

  it.each(["@opentelemetry/resources", "@opentelemetry/otlp-transformer"])(
    "provides %s for explicit company connection tests",
    (packageName) => {
      expect(packageJson.dependencies?.[packageName]).toBeDefined();
    },
  );
});
