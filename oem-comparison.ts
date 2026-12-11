export interface OemEntry {
  oem: string;
  sourceFile: string;
  sheetName: string;
  parameters: Record<string, string | number | null>;
}

export interface DescriptionGroup {
  description: string;
  parameterKeys: string[];
  oemCount: number;
  hasDifferences: boolean;
  entries: OemEntry[];
}

export interface ComparisonResponse {
  totalFilesProcessed: number;
  oemsDetected: string[];
  groups: DescriptionGroup[];
}
