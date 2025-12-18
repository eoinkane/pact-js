import * as chai from 'chai';
import { filterPact, filterPacts } from './pactFilter';
import {
  Pact,
  Interaction,
  InteractionType,
  PactFilterOptions,
} from './types';

const { expect } = chai;

describe('PactFilter', () => {
  const createMockPact = (
    consumerName: string,
    providerName: string,
    interactions: Interaction[]
  ): Pact => ({
    consumer: { name: consumerName },
    provider: { name: providerName },
    interactions,
  });

  const createHttpInteraction = (description: string): Interaction => ({
    description,
    type: 'Synchronous/HTTP',
    request: { method: 'GET', path: '/test' },
    response: { status: 200 },
  });

  const createAsyncMessageInteraction = (description: string): Interaction => ({
    description,
    type: 'Asynchronous/Messages',
  });

  const createSyncMessageInteraction = (description: string): Interaction => ({
    description,
    type: 'Synchronous/Messages',
  });

  describe('filterPact', () => {
    it('should filter out async messages when excluded', () => {
      const pact = createMockPact('consumer', 'provider', [
        createHttpInteraction('HTTP interaction'),
        createAsyncMessageInteraction('Async message'),
        createSyncMessageInteraction('Sync message'),
      ]);

      const filter: PactFilterOptions = {
        exclude: [InteractionType.ASYNC_MESSAGE],
      };

      const result = filterPact(pact, filter);

      expect(result.interactions.length).to.equal(2);
      expect(result.interactions[0].description).to.equal('HTTP interaction');
      expect(result.interactions[1].description).to.equal('Sync message');
    });

    it('should only include HTTP interactions when specified', () => {
      const pact = createMockPact('consumer', 'provider', [
        createHttpInteraction('HTTP interaction'),
        createAsyncMessageInteraction('Async message'),
        createSyncMessageInteraction('Sync message'),
      ]);

      const filter: PactFilterOptions = {
        include: [InteractionType.SYNC_HTTP],
      };

      const result = filterPact(pact, filter);

      expect(result.interactions.length).to.equal(1);
      expect(result.interactions[0].description).to.equal('HTTP interaction');
    });

    it('should include all interactions when no filter is specified', () => {
      const pact = createMockPact('consumer', 'provider', [
        createHttpInteraction('HTTP interaction'),
        createAsyncMessageInteraction('Async message'),
      ]);

      const filter: PactFilterOptions = {};

      const result = filterPact(pact, filter);

      expect(result.interactions.length).to.equal(2);
    });

    it('should handle include taking precedence over exclude', () => {
      const pact = createMockPact('consumer', 'provider', [
        createHttpInteraction('HTTP interaction'),
        createAsyncMessageInteraction('Async message'),
      ]);

      const filter: PactFilterOptions = {
        include: [InteractionType.SYNC_HTTP],
        exclude: [InteractionType.SYNC_HTTP], // Should be ignored
      };

      const result = filterPact(pact, filter);

      expect(result.interactions.length).to.equal(1);
      expect(result.interactions[0].type).to.equal('Synchronous/HTTP');
    });

    it('should handle V3 pacts without explicit type field', () => {
      const pact = createMockPact('consumer', 'provider', [
        {
          description: 'V3 HTTP interaction',
          request: { method: 'GET', path: '/test' },
          response: { status: 200 },
        },
        {
          description: 'V3 Message interaction',
          contents: { foo: 'bar' },
        },
      ]);

      const filter: PactFilterOptions = {
        exclude: [InteractionType.ASYNC_MESSAGE],
      };

      const result = filterPact(pact, filter);

      expect(result.interactions.length).to.equal(1);
      expect(result.interactions[0].description).to.equal('V3 HTTP interaction');
    });
  });

  describe('filterPacts', () => {
    it('should filter multiple pacts', () => {
      const pact1 = createMockPact('consumer1', 'provider', [
        createHttpInteraction('HTTP 1'),
        createAsyncMessageInteraction('Async 1'),
      ]);

      const pact2 = createMockPact('consumer2', 'provider', [
        createHttpInteraction('HTTP 2'),
        createAsyncMessageInteraction('Async 2'),
      ]);

      const filter: PactFilterOptions = {
        exclude: [InteractionType.ASYNC_MESSAGE],
      };

      const result = filterPacts([pact1, pact2], filter);

      expect(result.length).to.equal(2);
      expect(result[0].interactions.length).to.equal(1);
      expect(result[1].interactions.length).to.equal(1);
    });

    it('should remove pacts with no remaining interactions', () => {
      const pact1 = createMockPact('consumer1', 'provider', [
        createHttpInteraction('HTTP 1'),
      ]);

      const pact2 = createMockPact('consumer2', 'provider', [
        createAsyncMessageInteraction('Async 1'),
        createAsyncMessageInteraction('Async 2'),
      ]);

      const filter: PactFilterOptions = {
        include: [InteractionType.SYNC_HTTP],
      };

      const result = filterPacts([pact1, pact2], filter);

      // pact2 should be removed as it has no HTTP interactions
      expect(result.length).to.equal(1);
      expect(result[0].consumer.name).to.equal('consumer1');
    });

    it('should handle empty pact list', () => {
      const filter: PactFilterOptions = {
        exclude: [InteractionType.ASYNC_MESSAGE],
      };

      const result = filterPacts([], filter);

      expect(result.length).to.equal(0);
    });

    it('should include multiple interaction types', () => {
      const pact = createMockPact('consumer', 'provider', [
        createHttpInteraction('HTTP'),
        createAsyncMessageInteraction('Async'),
        createSyncMessageInteraction('Sync'),
      ]);

      const filter: PactFilterOptions = {
        include: [InteractionType.SYNC_HTTP, InteractionType.SYNC_MESSAGE],
      };

      const result = filterPacts([pact], filter);

      expect(result.length).to.equal(1);
      expect(result[0].interactions.length).to.equal(2);
      expect(result[0].interactions[0].description).to.equal('HTTP');
      expect(result[0].interactions[1].description).to.equal('Sync');
    });
  });
});
