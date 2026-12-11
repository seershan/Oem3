const fs = require('fs');
const path = require('path');
const { collectExcelFilesFromDir, parseExcelFiles } = require('../utils/excelParser');

class ExcelDataSource {
  constructor(defaultDir) {
    this.defaultDir = defaultDir;
  }

  async fetchComparison({ folderPath, descriptionColumn, similarityThreshold }) {
    const targetDir = folderPath ? path.resolve(folderPath) : this.defaultDir;
    if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
      throw Object.assign(new Error(`Folder not found: ${targetDir}`), { status: 404 });
    }

    const fileItems = collectExcelFilesFromDir(targetDir);
    if (!fileItems.length) {
      return { totalFilesProcessed: 0, oemsDetected: [], groups: [] };
    }

    return parseExcelFiles(fileItems, descriptionColumn, similarityThreshold);
  }
}

class DatabaseDataSource {
  /**
   * Future Database Connector:
   * Replace this method with your PostgreSQL, MySQL, MSSQL, or MongoDB query
   * and return { totalFilesProcessed, oemsDetected, groups }.
   */
  async fetchComparison() {
    throw Object.assign(
      new Error(
        'Database source is ready for integration. Configure your DB connection in backend/adapters/dataSourceAdapter.js.'
      ),
      { status: 501 }
    );
  }
}

function getDataSource(sourceType, defaultDir) {
  if (sourceType === 'database') {
    return new DatabaseDataSource();
  }
  return new ExcelDataSource(defaultDir);
}

module.exports = { getDataSource };
