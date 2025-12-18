/**
 * Pact filtering logic
 * @module PactFilter
 */

import logger from '../../../common/logger';
import { Pact, PactFilterOptions, shouldIncludeInteraction } from './types';

/**
 * Filter a pact's interactions based on the filter options
 *
 * @param pact - The pact to filter
 * @param filter - The filter options
 * @returns A new pact object with only the filtered interactions
 */
export const filterPact = (pact: Pact, filter: PactFilterOptions): Pact => {
  logger.debug(
    `Filtering pact ${pact.consumer.name} -> ${pact.provider.name} ` +
      `(${pact.interactions.length} interaction(s))`
  );

  const filteredInteractions = pact.interactions.filter((interaction) =>
    shouldIncludeInteraction(interaction, filter)
  );

  logger.debug(
    `After filtering: ${filteredInteractions.length} interaction(s) remaining`
  );

  // Return a new pact object with filtered interactions
  return {
    ...pact,
    interactions: filteredInteractions,
  };
}

/**
 * Filter multiple pacts based on the filter options
 *
 * This function filters each pact's interactions and removes pacts
 * that have no interactions after filtering (similar to Java implementation)
 *
 * @param pacts - Array of pacts to filter
 * @param filter - The filter options
 * @returns Array of filtered pacts (excludes pacts with no remaining interactions)
 */
export const filterPacts = (
  pacts: Pact[],
  filter: PactFilterOptions
): Pact[] => {
  logger.debug(`Filtering ${pacts.length} pact(s)`);

  const filteredPacts = pacts
    .map((pact) => filterPact(pact, filter))
    .filter((pact) => pact.interactions.length > 0);

  logger.info(
    `Filtered ${pacts.length} pact(s) -> ${filteredPacts.length} pact(s) with interactions`
  );

  return filteredPacts;
}
