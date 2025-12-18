import { VerifierOptions as PactCoreVerifierOptions } from '@pact-foundation/pact-core';
import { MessageProviderOptions } from '../options';

import { ProxyOptions } from './proxy/types';
import { PactFilterOptions } from './filter/types';

type ExcludedPactNodeVerifierKeys = Exclude<
  keyof PactCoreVerifierOptions,
  'providerBaseUrl'
>;

export type PactNodeVerificationExcludedOptions = Pick<
  PactCoreVerifierOptions,
  ExcludedPactNodeVerifierKeys
>;

export type VerifierOptions = PactNodeVerificationExcludedOptions &
  ProxyOptions &
  Partial<MessageProviderOptions> & {
    /**
     * Optional filter to include/exclude interactions by type
     * Allows providers to filter out specific interaction types during verification
     * @see PactFilterOptions
     */
    pactFilter?: PactFilterOptions;
  };

// Re-export filter types for convenience
export { PactFilterOptions, InteractionType } from './filter/types';
