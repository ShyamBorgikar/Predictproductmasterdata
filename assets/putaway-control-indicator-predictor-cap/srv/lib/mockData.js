'use strict';

/**
 * Mock product data for local development (no S/4HANA system required).
 * Mirrors the fields returned by the Product Master A2X OData API.
 */
const MOCK_PRODUCTS = {
  'MAT-001': {
    ProductType: 'FERT',
    ProductGroup: 'L001',
    WarehouseProductGroup: 'WG01',
    StorageConditions: '01',
    TemperatureConditionInd: '0001',
    WrhsMgmtPtwyAndStkRemovalStrgy: 'A'
  },
  'MAT-002': {
    ProductType: 'ROH',
    ProductGroup: 'L002',
    WarehouseProductGroup: 'WG02',
    StorageConditions: '02',
    TemperatureConditionInd: '0002',
    WrhsMgmtPtwyAndStkRemovalStrgy: 'B'
  },
  'MAT-003': {
    ProductType: 'HALB',
    ProductGroup: 'L003',
    WarehouseProductGroup: 'WG01',
    StorageConditions: '03',
    TemperatureConditionInd: '0001',
    WrhsMgmtPtwyAndStkRemovalStrgy: 'C'
  },
  'MAT-004': {
    ProductType: 'FERT',
    ProductGroup: 'L004',
    WarehouseProductGroup: 'WG03',
    StorageConditions: '01',
    TemperatureConditionInd: '0003',
    WrhsMgmtPtwyAndStkRemovalStrgy: 'A'
  },
  'MAT-005': {
    ProductType: 'VERP',
    ProductGroup: 'L001',
    WarehouseProductGroup: 'WG02',
    StorageConditions: '02',
    TemperatureConditionInd: '0001',
    WrhsMgmtPtwyAndStkRemovalStrgy: 'D'
  }
};

/**
 * Return mock product attributes for a given product ID.
 * Throws a 404-style error if the product ID is not found.
 */
function getMockProduct(productId) {
  const data = MOCK_PRODUCTS[productId];
  if (!data) {
    const known = Object.keys(MOCK_PRODUCTS).join(', ');
    const err = new Error(`Mock product '${productId}' not found. Available mock products: ${known}`);
    err.statusCode = 404;
    throw err;
  }
  return data;
}

module.exports = { getMockProduct, MOCK_PRODUCTS };
