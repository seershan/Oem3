import { ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit } from '@angular/core';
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

  smartSearch = '';
  selectedOem = 'ALL';
  onlySharedDescriptions = false;
  onlyDifferences = false;

  private eventSource?: EventSource;

  constructor(
    private comparisonService: OemComparisonService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.processFiles();

    this.eventSource = this.comparisonService.watchLiveUpdates();
    this.eventSource.addEventListener('data-updated', () => {
      this.ngZone.run(() => {
        if (this.inputMode === 'path') {
          this.lastUpdated = `Synced at ${new Date().toLocaleTimeString()}`;
          this.processFiles();
          this.cdr.detectChanges();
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
      (file) => /\.(xlsx|xls|xlsm|csv)$/i.test(file.name) && !file.name.startsWith('~$')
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
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.errorMessage = err?.error?.message || 'Failed to load OEM data.';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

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

        // Also match against actual cell values (e.g., "PAOP", "LeadBy", "AntiTheftDiscAmount")
        const matchingValueInGroup =
          !q ||
          group.entries.some((entry) =>
            Object.values(entry.parameters).some((val) =>
              this.matchesFuzzy(String(val ?? ''), q)
            )
          );

        const candidateParams =
          q && !descMatches && !matchingValueInGroup && matchingParams.length
            ? matchingParams
            : group.parameterKeys;

        const nonEmptyParams = candidateParams.filter((pk) =>
          this.visibleOems.some((oem) => this.getParameterValue(group, oem, pk) !== '—')
        );

        if (!nonEmptyParams.length) return null;

        const matchesSearch =
          !q || descMatches || matchingOemsInGroup || matchingParams.length > 0 || matchingValueInGroup;
        const matchesOemDropdown =
          this.selectedOem === 'ALL' || group.entries.some((e) => e.oem === this.selectedOem);
        const matchesShared = !this.onlySharedDescriptions || group.oemCount > 1;
        const matchesDiff = !this.onlyDifferences || group.hasDifferences;

        if (!matchesSearch || !matchesOemDropdown || !matchesShared || !matchesDiff) {
          return null;
        }

        return {
          ...group,
          parameterKeys: nonEmptyParams
        };
      })
      .filter((g): g is DescriptionGroup => g !== null);
  }

  getOemsForGroup(group: DescriptionGroup): string[] {
    return this.visibleOems.filter((oem) =>
      group.parameterKeys.some((param) => this.getParameterValue(group, oem, param) !== '—')
    );
  }

  get activeMatrixOems(): string[] {
    return this.visibleOems.filter((oem) =>
      this.filteredGroups.some((group) =>
        group.parameterKeys.some((param) => this.getParameterValue(group, oem, param) !== '—')
      )
    );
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

    const unique = new Map<string, string>();
    for (const m of matches) {
      const raw = m.parameters[paramKey];
      if (raw === null || raw === undefined) continue;
      for (const part of String(raw).split('|')) {
        const cleaned = part.trim();
        if (cleaned && !unique.has(cleaned.toLowerCase())) {
          unique.set(cleaned.toLowerCase(), cleaned);
        }
      }
    }

    return unique.size ? Array.from(unique.values()).join(' | ') : '—';
  }

  isParameterDifferent(group: DescriptionGroup, paramKey: string): boolean {
    const distinct = new Set<string>();
    for (const oem of this.getOemsForGroup(group)) {
      const val = this.getParameterValue(group, oem, paramKey);
      if (val !== '—') {
        distinct.add(val.toLowerCase());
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
        this.cdr.detectChanges();
      }
    });
  }
}
