/**
 * Temporary pact file management
 * @module TempPactWriter
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import logger from '../../../common/logger';
import { Pact } from './types';

/**
 * Result of writing pacts to temporary files
 */
export interface TempPactFiles {
  /** Paths to the temporary pact files */
  paths: string[];
  /** Cleanup function to delete the temporary files */
  cleanup: () => void;
}

/**
 * Delete temporary pact files
 *
 * @param filePaths - Array of file paths to delete
 */
const cleanupTempFiles = (filePaths: string[]): void => {
  logger.debug(`Cleaning up ${filePaths.length} temporary pact file(s)`);

  filePaths.forEach((filePath) => {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.debug(`Deleted temporary file: ${filePath}`);
      }
    } catch (error) {
      logger.warn(`Failed to delete temporary file ${filePath}: ${error}`);
    }
  });

  logger.debug('Cleanup complete');
}

/**
 * Write filtered pacts to temporary files
 *
 * This creates temporary pact files that can be passed to the pact-core verifier.
 * The files are created in the system temp directory with a unique prefix.
 *
 * @param pacts - Array of pacts to write
 * @returns Object containing paths to temp files and a cleanup function
 */
export const writeTempPacts = (pacts: Pact[]): TempPactFiles => {
  const tempDir = os.tmpdir();
  const timestamp = Date.now();
  const tempPaths: string[] = [];

  try {
    pacts.forEach((pact, index) => {
      const fileName = `pact-filtered-${timestamp}-${index}-${pact.consumer.name}-${pact.provider.name}.json`;
      const filePath = path.join(tempDir, fileName);

      logger.debug(`Writing filtered pact to: ${filePath}`);

      // Write pact to temp file
      fs.writeFileSync(filePath, JSON.stringify(pact, null, 2), 'utf8');

      tempPaths.push(filePath);
    });

    logger.info(`Wrote ${tempPaths.length} filtered pact(s) to temporary files`);

    // Return paths and cleanup function
    return {
      paths: tempPaths,
      cleanup: () => cleanupTempFiles(tempPaths),
    };
  } catch (error) {
    // If something goes wrong, clean up any files we created
    cleanupTempFiles(tempPaths);
    throw new Error(`Failed to write temporary pact files: ${error}`);
  }
}


