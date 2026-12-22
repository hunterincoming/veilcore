// Types for release-manifest.mjs.
// SPDX-License-Identifier: Apache-2.0
import type { BuildFacts, Manifest, ProofFiles } from './release-check.mjs';
export const BUILD_SETTINGS_FILE: string;
export const BUILD_SETTINGS_FORMAT: 'veilcore-build-settings/v1';
export function hashTree(dir: string): Record<string, string>;
export function releaseJsonText(r: { network: string; commit: string; date: string }): string;
export function secretSettingProblem(name: string, value: string): string | null;
export function headersFromConfig(configFile: string): Record<string, string>;
export function proofFilesFor(build: BuildFacts | undefined): ProofFiles | undefined;
export function buildFacts(o: { staticDir: string; settingsFile?: string }): BuildFacts;
export function writeRelease(o: {
  network: string;
  staticDir: string;
  repoRoot?: string;
  commit?: string;
  date?: string;
  uncommittedChanges?: boolean;
  headers?: Record<string, string>;
  build?: BuildFacts;
  proofFiles?: ProofFiles;
  repoCopy?: boolean;
}): { manifest: Manifest; file: string; rel: string; text: string };
export function copyReleaseToRepo(o: { network: string; staticDir: string; commit: string; repoRoot?: string }): { rel: string; file: string; created: boolean };
export function releaseAfterDeploy<T>(o: {
  network: string;
  staticDir: string;
  commit: string;
  repoRoot?: string;
  deploy: () => Promise<T>;
}): Promise<{ result: T; rel?: string; file?: string; created?: boolean; copyError?: string }>;
