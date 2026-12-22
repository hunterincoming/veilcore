// SPDX-License-Identifier: Apache-2.0
export interface PackageInfo {
  name: string;
  version: string;
  licence: string;
  root: string;
}
export interface LicenceProblem {
  file: string;
  module: string;
  reason: string;
}
export interface BuildPlugin {
  name: string;
  apply?: 'build';
  enforce?: 'pre';
  generateBundle?: (
    options: unknown,
    bundle: Record<
      string,
      { type: string; modules?: Record<string, { renderedLength?: number }>; moduleIds?: string[] }
    >,
  ) => void;
  resolveId?: (source: string, importer?: string) => string | null;
}
export const isCopyleft: (expression: unknown) => boolean;
export const packageOf: (file: string) => PackageInfo | null;
export const problemsIn: (file: string, modules: string[]) => LicenceProblem[];
export const shippedModules: (chunk: {
  modules?: Record<string, { renderedLength?: number }>;
  moduleIds?: string[];
}) => string[];
export const licenceGuard: () => BuildPlugin;
export const MIDNIGHT_ADDRESS_FORMAT: RegExp;
export const withoutSubsquid: (replacementFile: string) => BuildPlugin;
