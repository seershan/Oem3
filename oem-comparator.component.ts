import { Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OemComparisonService } from '../../services/oem-comparison.service';
import { ComparisonResponse, DescriptionGroup } from '../../models/oem-comparison';

@Component({
  selector: 'app-oem-comparator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './oem-comparator.component.html',
  styleUrls: ['./oem-comparator.component.css']
})
export class OemComparatorComponent implements OnInit, OnDestroy {
  inputMode: 'path' | 'upload' | 'database' = 'path';
  viewMode: 'cards' | 'matrix' = 'cards';
  selectedFiles: File[] = [];
  serverFolderPath = '';
  descriptionColumn = 'Description';
  similarityThreshold = 0.75;

  loading = false;
  errorMessage = '';
  lastUpdated = '';
  result: ComparisonResponse | null = null;

  // Smart Search (matches OEMs, Parameters, and Descriptions)
  smartSearch = '';
  selectedOem = 'ALL';
  onlySharedDescriptions = false;
  onlyDifferences = false;

  private eventSource?: EventSource;

  constructor(
    private comparisonService: OemComparisonService,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    this.processFiles();

    this.eventSource = this.comparisonService.watchLiveUpdates();
    this.eventSource.addEventListener('data-updated', () => {
      this.ngZone.run(() => {
        if (this.inputMode === 'path') {
          this.lastUpdated = `Synced at ${new Date().toLocaleTimeString()}`;
          this.processFiles();
        }
      });
    });
  }

  ngOnDestroy(): void {
    this.eventSource?.close();
  }

  onFolderSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    this.selectedFiles = Array.from(input.files).filter(
      (file) => /\.(xlsx|xls)$/i.test(file.name) && !file.name.startsWith('~$')
    );
  }

  processFiles(): void {
    this.errorMessage = '';
    this.loading = true;

    const request$ =
      this.inputMode === 'upload'
        ? this.comparisonService.uploadFolders(
            this.selectedFiles,
            this.descriptionColumn,
            this.similarityThreshold
          )
        : this.comparisonService.scanServerFolder(
            this.serverFolderPath,
            this.descriptionColumn,
            this.similarityThreshold,
            this.inputMode === 'database' ? 'database' : 'excel'
          );

    request$.subscribe({
      next: (data) => {
        this.result = data;
        this.loading = false;
      },
      error: (err) => {
        this.errorMessage = err?.error?.message || 'Failed to load OEM data.';
        this.loading = false;
      }
    });
  }

  // Fuzzy normalizer: "leadby" matches "Lead By", "Lead_By", "Lead-By"
  private compact(text: string): string {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  private matchesFuzzy(haystack: string, query: string): boolean {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const hLower = String(haystack || '').toLowerCase();
    if (hLower.includes(q)) return true;
    const qCompact = this.compact(q);
    return qCompact.length > 0 && this.compact(haystack).includes(qCompact);
  }

  // OEM columns visible in the matrix (filtered if user searches an OEM like "bajaj")
  get visibleOems(): string[] {
    if (!this.result) return [];
    const baseOems =
      this.selectedOem === 'ALL'
        ? this.result.oemsDetected
        : this.result.oemsDetected.filter((o) => o === this.selectedOem);

    const q = this.smartSearch.trim();
    if (!q) return baseOems;

    const matchingOems = baseOems.filter((oem) => this.matchesFuzzy(oem, q));
    return matchingOems.length ? matchingOems : baseOems;
  }

  // Filtered description groups + filtered parameter keys per group
  get filteredGroups(): DescriptionGroup[] {
    if (!this.result) return [];
    const q = this.smartSearch.trim();

    return this.result.groups
      .map((group) => {
        const descMatches = !q || this.matchesFuzzy(group.description, q);
        const matchingOemsInGroup = group.entries.some((e) => this.matchesFuzzy(e.oem, q));
        const matchingParams = q
          ? group.parameterKeys.filter((p) => this.matchesFuzzy(p, q))
          : group.parameterKeys;

        // If query matched specific parameter(s) (e.g. "leadby"), narrow rows to those parameters
        const parameterKeysToShow =
          q && !descMatches && matchingParams.length ? matchingParams : group.parameterKeys;

        const matchesSearch = !q || descMatches || matchingOemsInGroup || matchingParams.length > 0;
        const matchesOemDropdown =
          this.selectedOem === 'ALL' || group.entries.some((e) => e.oem === this.selectedOem);
        const matchesShared = !this.onlySharedDescriptions || group.oemCount > 1;
        const matchesDiff = !this.onlyDifferences || group.hasDifferences;

        if (!matchesSearch || !matchesOemDropdown || !matchesShared || !matchesDiff) {
          return null;
        }

        // If filtering by parameter, only keep groups where at least one visible OEM has a value
        if (q && !descMatches && !matchingOemsInGroup && matchingParams.length > 0) {
          const hasValueForVisibleOem = this.visibleOems.some((oem) =>
            parameterKeysToShow.some((pk) => this.getParameterValue(group, oem, pk) !== '—')
          );
          if (!hasValueForVisibleOem) return null;
        }

        return {
          ...group,
          parameterKeys: parameterKeysToShow
        };
      })
      .filter((g): g is DescriptionGroup => g !== null);
  }

  get totalDifferenceCount(): number {
    return this.filteredGroups.filter((g) => g.hasDifferences).length;
  }

  get sharedGroupCount(): number {
    return this.filteredGroups.filter((g) => g.oemCount > 1).length;
  }

  getParameterValue(group: DescriptionGroup, oem: string, paramKey: string): string {
    const matches = group.entries.filter((e) => e.oem === oem);
    if (!matches.length) return '—';
    const values = matches
      .map((m) => m.parameters[paramKey])
      .filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
    return values.length ? values.join(' | ') : '—';
  }

  isParameterDifferent(group: DescriptionGroup, paramKey: string): boolean {
    const distinct = new Set<string>();
    for (const entry of group.entries) {
      if (!this.visibleOems.includes(entry.oem)) continue;
      const val = entry.parameters[paramKey];
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        distinct.add(String(val).trim());
      }
    }
    return distinct.size > 1;
  }

  downloadExport(): void {
    if (!this.filteredGroups.length) return;
    this.comparisonService.exportExcel(this.filteredGroups).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'oem-parameter-comparison.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => {
        this.errorMessage = 'Could not export the comparison file.';
      }
    });
  }
}
