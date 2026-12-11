import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ComparisonResponse, DescriptionGroup } from '../models/oem-comparison';

@Injectable({ providedIn: 'root' })
export class OemComparisonService {
  private readonly baseUrl = '/api/oem';

  constructor(private http: HttpClient) {}

  uploadFolders(
    files: File[],
    descriptionColumn: string,
    similarityThreshold = 0.75
  ): Observable<ComparisonResponse> {
    const formData = new FormData();
    formData.append('descriptionColumn', descriptionColumn);
    formData.append('similarityThreshold', String(similarityThreshold));

    const relativePaths: string[] = [];
    for (const file of files) {
      formData.append('files', file, file.name);
      relativePaths.push(file.webkitRelativePath || file.name);
    }
    formData.append('relativePaths', JSON.stringify(relativePaths));

    return this.http.post<ComparisonResponse>(`${this.baseUrl}/upload`, formData);
  }

  scanServerFolder(
    folderPath: string,
    descriptionColumn: string,
    similarityThreshold = 0.75,
    dataSource: 'excel' | 'database' = 'excel'
  ): Observable<ComparisonResponse> {
    return this.http.post<ComparisonResponse>(`${this.baseUrl}/scan-path`, {
      folderPath,
      descriptionColumn,
      similarityThreshold,
      dataSource
    });
  }

  watchLiveUpdates(): EventSource {
    return new EventSource(`${this.baseUrl}/stream`);
  }

  exportExcel(groups: DescriptionGroup[]): Observable<Blob> {
    return this.http.post<Blob>(`${this.baseUrl}/export`, { groups }, {
      responseType: 'blob' as 'json'
    });
  }
}
