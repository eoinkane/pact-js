/**
 * Provider Verifier service
 * @module ProviderVerifier
 */
import serviceFactory, {
  VerifierOptions as PactCoreVerifierOptions,
} from '@pact-foundation/pact-core';
import { omit, isEmpty } from 'lodash';
import http from 'http';
import url from 'url';

import { AddressInfo } from 'net';
import logger, { setLogLevel } from '../../common/logger';

import ConfigurationError from '../../errors/configurationError';
import { localAddresses } from '../../common/net';
import { createProxy, waitForServerReady } from './proxy';
import { VerifierOptions } from './types';
import { loadPacts } from './filter/pactLoader';
import { filterPacts } from './filter/pactFilter';
import { writeTempPacts, TempPactFiles } from './filter/tempPactWriter';

export class Verifier {
  private address = 'http://127.0.0.1';

  private stateSetupPath = '/_pactSetup';

  private messageTransportPath = '/_messages';

  private config: VerifierOptions;

  private deprecatedFields: string[] = ['providerStatesSetupUrl'];

  private tempPactFiles?: TempPactFiles;

  constructor(config: VerifierOptions) {
    this.config = config;

    if (this.config.logLevel && !isEmpty(this.config.logLevel)) {
      serviceFactory.logLevel(this.config.logLevel);
      setLogLevel(this.config.logLevel);
    }

    this.deprecatedFields.forEach((f: keyof VerifierOptions) => {
      if (this.config[f]) {
        logger.warn(
          `${f} is deprecated, and will be removed in future versions`
        );
      }
    });

    if (this.config.validateSSL === undefined) {
      this.config.validateSSL = true;
    }

    if (this.config.proxyHost) {
      this.address = `http://${this.config.proxyHost}`;
    }

    if (this.config.changeOrigin === undefined) {
      this.config.changeOrigin = false;

      if (!this.isLocalVerification()) {
        this.config.changeOrigin = true;
        logger.debug(
          `non-local provider address ${this.config.providerBaseUrl} detected, setting 'changeOrigin' to 'true'. This property can be overridden.`
        );
      }
    }

    if (
      !this.config.providerBaseUrl &&
      !this.config.messageProviders &&
      !this?.config?.transports
    ) {
      throw new ConfigurationError(
        "'providerBaseUrl' is mandatory if no 'messageProviders' or 'transports' given"
      );
    }
  }

  /**
   * Verify a HTTP Provider
   *
   * @param config
   */
  public async verifyProvider(): Promise<string> {
    logger.info('Verifying provider');

    if (isEmpty(this.config)) {
      return Promise.reject(
        new ConfigurationError('No configuration provided to verifier')
      );
    }

    // Apply pact filtering if configured
    if (this.config.pactFilter && this.config.pactUrls) {
      await this.applyPactFilter();
    }

    // Start the verification CLI proxy server
    const server = createProxy(
      this.config,
      this.stateSetupPath,
      this.messageTransportPath
    );
    logger.trace(`proxy created, waiting for startup`);

    // Run the verification once the proxy server is available
    return waitForServerReady(server)
      .then((passOn) => {
        logger.trace(
          `Proxy is ready at ${(server.address() as AddressInfo).address}`
        );
        return passOn;
      })
      .then(this.runProviderVerification())
      .then((result) => {
        logger.trace('Verification completed, closing server');
        server.close();
        this.cleanupTempPacts();
        return result;
      })
      .catch((e) => {
        logger.trace(`Verification failed(${e.message}), closing server`);
        server.close();
        this.cleanupTempPacts();
        throw e;
      });
  }

  /**
   * Apply pact filter by loading, filtering, and replacing pact URLs with temp files
   * @private
   */
  private async applyPactFilter(): Promise<void> {
    if (!this.config.pactFilter || !this.config.pactUrls) {
      return;
    }

    logger.info('Applying pact filter');

    try {
      // Load pacts from configured URLs
      const pacts = await loadPacts(this.config.pactUrls);

      // Filter pacts based on interaction type
      const filteredPacts = filterPacts(pacts, this.config.pactFilter);

      if (filteredPacts.length === 0) {
        logger.warn(
          'All pacts were filtered out - no interactions match the filter criteria'
        );
      }

      // Write filtered pacts to temp files
      this.tempPactFiles = writeTempPacts(filteredPacts);

      // Replace pactUrls with temp file paths
      this.config.pactUrls = this.tempPactFiles.paths;

      logger.info('Pact filter applied successfully');
    } catch (error) {
      logger.error(`Failed to apply pact filter: ${error}`);
      throw new ConfigurationError(`Failed to apply pact filter: ${error}`);
    }
  }

  /**
   * Clean up temporary pact files created during filtering
   * @private
   */
  private cleanupTempPacts(): void {
    if (this.tempPactFiles) {
      this.tempPactFiles.cleanup();
      this.tempPactFiles = undefined;
    }
  }

  // Run the Verification CLI process
  private runProviderVerification() {
    return (server: http.Server) => {
      const { port } = server.address() as AddressInfo;
      const opts: PactCoreVerifierOptions = {
        providerStatesSetupUrl: `${this.address}:${port}${this.stateSetupPath}`,
        ...omit(this.config, 'handlers'),
        providerBaseUrl: `${this.address}:${port}`,
        transports: this.config.transports?.concat([
          {
            port,
            path: this.messageTransportPath,
            protocol: 'message',
          },
        ]),
      };
      logger.trace(`Verifying pacts with: ${JSON.stringify(opts)}`);
      return serviceFactory.verifyPacts(opts);
    };
  }

  private isLocalVerification() {
    if (!this.config.providerBaseUrl) {
      return true;
    }

    const u = new url.URL(this.config.providerBaseUrl);
    return (
      localAddresses.includes(u.host) || localAddresses.includes(u.hostname)
    );
  }
}
