/**
 * Pact loading utilities
 * @module PactLoader
 */

import * as fs from 'fs';
import * as path from 'path';
import logger from '../../../common/logger';
import { Pact } from './types';

/**
 * Load a pact from a URL
 *
 * @param url - URL to the pact file
 * @returns The parsed pact object
 */
const loadPactFromUrl = async (url: string): Promise<Pact> => {
  // Use dynamic import to avoid bundling issues
  const axios = await import('axios');

  const response = await axios.default.get(url);
  const pact = response.data as Pact;

  logger.debug(
    `Loaded pact from URL: ${pact.consumer.name} -> ${pact.provider.name}`
  );

  return pact;
}

/**
 * Load a pact from a local file
 *
 * @param filePath - Path to the pact file
 * @returns The parsed pact object
 */
const loadPactFromFile = async (filePath: string): Promise<Pact> => {
  // Resolve the file path
  const resolvedPath = path.resolve(filePath);

  // Check if file exists
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Pact file not found: ${resolvedPath}`);
  }

  // Read and parse the file
  const fileContents = fs.readFileSync(resolvedPath, 'utf8');
  const pact = JSON.parse(fileContents) as Pact;

  logger.debug(
    `Loaded pact from file: ${pact.consumer.name} -> ${pact.provider.name}`
  );

  return pact;
}

/**
 * Load a pact file from a file path or URL
 *
 * @param pactPath - Path or URL to the pact file
 * @returns The parsed pact object
 * @throws Error if the pact cannot be loaded or parsed
 */
export const loadPact = async (pactPath: string): Promise<Pact> => {
  logger.debug(`Loading pact from: ${pactPath}`);

  try {
    // Check if it's a URL
    if (pactPath.startsWith('http://') || pactPath.startsWith('https://')) {
      return await loadPactFromUrl(pactPath);
    }

    // Otherwise treat as file path
    return await loadPactFromFile(pactPath);
  } catch (error) {
    logger.error(`Failed to load pact from ${pactPath}: ${error}`);
    throw new Error(`Failed to load pact from ${pactPath}: ${error}`);
  }
}

/**
 * Load multiple pact files
 *
 * @param pactPaths - Array of paths or URLs to pact files
 * @returns Array of parsed pact objects
 */
export const loadPacts = async (pactPaths: string[]): Promise<Pact[]> => {
  logger.debug(`Loading ${pactPaths.length} pact(s)`);

  const pactPromises = pactPaths.map((pactPath) => loadPact(pactPath));
  const pacts = await Promise.all(pactPromises);

  logger.debug(`Successfully loaded ${pacts.length} pact(s)`);

  return pacts;
}
