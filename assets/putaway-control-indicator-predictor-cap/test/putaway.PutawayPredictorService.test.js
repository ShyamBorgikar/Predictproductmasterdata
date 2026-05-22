'use strict';

const cds = require('@sap/cds');
const { POST, expect } = cds.test(__dirname + '/..');

// ── Helpers to inject/restore AI Core mock ───────────────────────────────────
const aiCoreClient = require('../srv/lib/aiCoreClient');
let originalPredict;

beforeAll(() => {
  originalPredict = aiCoreClient.predict;
});

afterAll(() => {
  aiCoreClient.predict = originalPredict;
});

// ── Tests ────────────────────────────────────────────────────────────────────
describe('PutawayPredictorService – custom handler logic', () => {

  // ── getProductAttributes ──────────────────────────────────────────────────
  describe('getProductAttributes', () => {
    it('returns product attributes for a known mock product', async () => {
      const { data } = await POST('/putaway/getProductAttributes', {
        productId: 'MAT-001',
        plant: '1000'
      });
      expect(data.productId).to.equal('MAT-001');
      expect(data.plant).to.equal('1000');
      expect(data.productType).to.equal('FERT');
      expect(data.productGroup).to.equal('L001');
      expect(data.warehouseProductGroup).to.equal('WG01');
      expect(data.storageConditions).to.equal('01');
      expect(data.temperatureConditionIndicator).to.equal('0001');
      expect(data.currentIndicator).to.equal('A');
    });

    it('returns 404 for an unknown product', async () => {
      try {
        await POST('/putaway/getProductAttributes', {
          productId: 'DOES-NOT-EXIST',
          plant: '1000'
        });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        expect(err.status ?? err.statusCode ?? err.response?.status).to.equal(404);
      }
    });

    it('rejects when productId is missing', async () => {
      try {
        await POST('/putaway/getProductAttributes', { plant: '1000' });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        const code = err.status ?? err.statusCode ?? err.response?.status;
        expect(code).to.be.oneOf([400, 422]);
      }
    });

    it('rejects when plant is missing', async () => {
      try {
        await POST('/putaway/getProductAttributes', { productId: 'MAT-001' });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        const code = err.status ?? err.statusCode ?? err.response?.status;
        expect(code).to.be.oneOf([400, 422]);
      }
    });
  });

  // ── predictPutawayIndicator ───────────────────────────────────────────────
  describe('predictPutawayIndicator', () => {
    it('returns prediction result with correct structure (mock AI Core)', async () => {
      // AI Core is already in mock mode (no AI_CORE_CLIENT_SECRET set)
      const { data } = await POST('/putaway/predictPutawayIndicator', {
        productId: 'MAT-002',
        plant: '1000'
      });
      expect(data.productId).to.equal('MAT-002');
      expect(data.plant).to.equal('1000');
      expect(data.predictedIndicator).to.be.a('string');
      expect(data.confidenceScore).to.be.a('number');
      expect(data.currentIndicator).to.equal('B'); // from mock data for MAT-002
    });

    it('propagates AI Core failure as 502', async () => {
      // Temporarily replace predict with a stub that throws
      aiCoreClient.predict = async () => {
        const err = new Error('AI Core unavailable');
        err.statusCode = 502;
        throw err;
      };

      try {
        await POST('/putaway/predictPutawayIndicator', {
          productId: 'MAT-001',
          plant: '1000'
        });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        const code = err.status ?? err.statusCode ?? err.response?.status;
        expect(code).to.equal(502);
      } finally {
        aiCoreClient.predict = originalPredict;
      }
    });

    it('rejects when productId is missing', async () => {
      try {
        await POST('/putaway/predictPutawayIndicator', { plant: '1000' });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        const code = err.status ?? err.statusCode ?? err.response?.status;
        expect(code).to.be.oneOf([400, 422]);
      }
    });
  });

  // ── confirmPrediction ─────────────────────────────────────────────────────
  describe('confirmPrediction', () => {
    it('returns true for a valid confirmation in mock mode', async () => {
      const { data } = await POST('/putaway/confirmPrediction', {
        productId: 'MAT-003',
        plant: '1000',
        confirmedIndicator: 'B'
      });
      // OData v4 boolean scalar is wrapped in { value: true }
      expect(data.value ?? data).to.equal(true);
    });

    it('rejects when confirmedIndicator is empty', async () => {
      try {
        await POST('/putaway/confirmPrediction', {
          productId: 'MAT-003',
          plant: '1000',
          confirmedIndicator: ''
        });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        const code = err.status ?? err.statusCode ?? err.response?.status;
        expect(code).to.be.oneOf([400, 422]);
      }
    });

    it('rejects when confirmedIndicator is whitespace only', async () => {
      try {
        await POST('/putaway/confirmPrediction', {
          productId: 'MAT-003',
          plant: '1000',
          confirmedIndicator: '   '
        });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        const code = err.status ?? err.statusCode ?? err.response?.status;
        expect(code).to.be.oneOf([400, 422]);
      }
    });

    it('rejects when productId is missing', async () => {
      try {
        await POST('/putaway/confirmPrediction', {
          plant: '1000',
          confirmedIndicator: 'A'
        });
        expect.fail('Expected error was not thrown');
      } catch (err) {
        const code = err.status ?? err.statusCode ?? err.response?.status;
        expect(code).to.be.oneOf([400, 422]);
      }
    });
  });
});
