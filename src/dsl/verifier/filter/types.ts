/**
 * Interaction filtering types and utilities
 * @module PactFilter
 */

/**
 * Interaction types as defined in V4 Pact specification
 * These match the interaction types from the Java implementation
 */
export enum InteractionType {
  /**
   * Synchronous HTTP request/response interactions
   */
  SYNC_HTTP = 'Synchronous/HTTP',

  /**
   * Asynchronous message interactions
   */
  ASYNC_MESSAGE = 'Asynchronous/Messages',

  /**
   * Synchronous message interactions
   */
  SYNC_MESSAGE = 'Synchronous/Messages',
}

/**
 * Configuration options for filtering pact interactions
 *
 * Use either 'include' to only verify specific interaction types,
 * or 'exclude' to skip specific interaction types.
 * If both are provided, 'include' takes precedence.
 *
 * @example
 * ```typescript
 * // Exclude async messages (only verify HTTP interactions)
 * const filter: PactFilterOptions = {
 *   exclude: [InteractionType.ASYNC_MESSAGE]
 * };
 *
 * // Only verify HTTP interactions
 * const filter: PactFilterOptions = {
 *   include: [InteractionType.SYNC_HTTP]
 * };
 * ```
 */
export interface PactFilterOptions {
  /**
   * Only verify interactions of these types
   * If specified, all other interaction types will be excluded
   */
  include?: InteractionType[];

  /**
   * Skip interactions of these types
   * All other interaction types will be verified
   */
  exclude?: InteractionType[];
}

/**
 * Represents a pact file with consumer, provider, and interactions
 */
export interface Pact {
  consumer: {
    name: string;
  };
  provider: {
    name: string;
  };
  interactions: Interaction[];
  metadata?: {
    pactSpecification?: {
      version?: string;
    };
  };
}

/**
 * Base interaction structure
 */
export interface Interaction {
  description: string;
  type?: string;
  request?: unknown;
  response?: unknown;
  providerStates?: Array<{
    name: string;
    params?: Record<string, unknown>;
  }>;
  [key: string]: unknown;
}

/**
 * Determine the interaction type from an interaction object
 *
 * For V4 pacts, the type is explicitly specified in the 'type' field.
 * For V3 pacts, we infer the type based on the structure:
 * - If it has request/response, it's a sync HTTP interaction
 * - If it has contents/metadata but no request, it's an async message
 *
 * @param interaction - The interaction to analyze
 * @returns The interaction type
 */
export const getInteractionType = (interaction: Interaction): InteractionType => {
  // V4 pacts have explicit type field
  if (interaction.type) {
    switch (interaction.type) {
      case 'Synchronous/HTTP':
        return InteractionType.SYNC_HTTP;
      case 'Asynchronous/Messages':
        return InteractionType.ASYNC_MESSAGE;
      case 'Synchronous/Messages':
        return InteractionType.SYNC_MESSAGE;
      default:
        // Default to HTTP for unknown types
        return InteractionType.SYNC_HTTP;
    }
  }

  // V3 pacts - infer from structure
  if (interaction.request && interaction.response) {
    return InteractionType.SYNC_HTTP;
  }

  // If it has contents but no request/response, assume it's an async message
  // This is the most common case for V3 message pacts
  return InteractionType.ASYNC_MESSAGE;
}

/**
 * Check if an interaction matches the filter criteria
 *
 * @param interaction - The interaction to check
 * @param filter - The filter options
 * @returns true if the interaction should be included based on the filter
 */
export const shouldIncludeInteraction = (
  interaction: Interaction,
  filter: PactFilterOptions
): boolean => {
  const interactionType = getInteractionType(interaction);

  // If include is specified, only include interactions of those types
  if (filter.include && filter.include.length > 0) {
    return filter.include.includes(interactionType);
  }

  // If exclude is specified, exclude interactions of those types
  if (filter.exclude && filter.exclude.length > 0) {
    return !filter.exclude.includes(interactionType);
  }

  // No filter specified, include everything
  return true;
}


