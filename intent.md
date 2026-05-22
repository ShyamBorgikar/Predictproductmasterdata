# Putaway Control Indicator Predictor

CAP BTP Extension for predicting the putaway control indicator on product master data using the SAP RPT-1 model hosted on SAP AI Core.

## Business challenge

Warehouse operations teams manually assign putaway control indicators on product master records in SAP S/4HANA Cloud Private Edition. This process is error-prone and time-consuming as the correct indicator depends on a combination of product type, material group, and storage conditions. The goal is to leverage the SAP RPT-1 AI model to automate prediction of the putaway control indicator, surface the prediction in a UI, and allow the operator to confirm and trigger the write-back to the S/4HANA product master in a single action.

## Key Milestones

1. **Product data fetched** – User selects a product and relevant attributes (product type, material group, storage conditions) are retrieved from S/4HANA via the Product Master API.
2. **Prediction requested** – Input attributes are sent to the SAP RPT-1 model via SAP AI Core; a predicted putaway control indicator is returned with confidence score.
3. **Prediction reviewed** – The predicted indicator is displayed to the warehouse data steward alongside the current stored value.
4. **Write-back confirmed** – User approves the prediction and triggers an update to the product master record in S/4HANA via the Product Master API.
5. **Update confirmed** – The application confirms the successful update and refreshes the product master view.

## Business Architecture (RBA)

### End-to-End Process

Plan to Fulfill (E2E)

### Process Hierarchy

```
Plan to Fulfill (E2E)
└── Manage Fulfillment (generic)
    └── Manage supply chain data and operations (generic) [BPS-342]
        └── Manage inventory and warehouse operations
        └── Maintain product master data for warehouse management
```

### Summary

Predicting putaway control indicators maps to the "Plan to Fulfill" E2E process under supply chain data and warehouse operations management. The solution is a BTP Extension that bridges the AI prediction capability with the S/4HANA product master maintenance activity.

## Fit Gap Analysis

| Requirement (business) | Standard asset(s) found | API ORD ID | MCP Server ORD ID | Gap? | Notes / assumptions |
| ---------------------- | ----------------------- | ---------- | ----------------- | ---- | ------------------- |
| Fetch product attributes (type, material group, storage conditions) from S/4HANA | SAP S/4HANA Cloud Private Edition – Internal Warehouse Management (SC5130) | `sap.s4:apiResource:OP_API_PRODUCT_SRV_0001:v1` | — | No | Product Master A2X OData API covers all required attributes |
| Invoke AI/ML model to predict putaway control indicator | SAP AI Core + SAP RPT-1 model | SAP AI Core Inference API | — | No | RPT-1 deployed as inference service on AI Core; CAP backend calls it via HTTP |
| Display prediction alongside current value for review | Custom BTP UI | — | — | Yes | No standard Fiori app surfaces AI predictions on product master; custom React UI required |
| Write predicted indicator back to S/4HANA product master | SAP S/4HANA Cloud Private Edition – Internal Warehouse Management (SC5130) | `sap.s4:apiResource:OP_API_PRODUCT_SRV_0001:v1` | — | No | PATCH on A_ProductStorage entity to update WhlseStorageCondition / PutawayControlIndicator |
| Warehouse analytics on prediction acceptance rate | SAP S/4HANA – Warehouse Analytics (SC5646) | — | — | Maybe | Out of scope for MVP; can be addressed with SAP Analytics Cloud in a later phase |

### Key findings

- The Product Master A2X OData API (`OP_API_PRODUCT_SRV_0001`) provides read and update access to the storage view attributes needed as input and output.
- No MCP server is available in the landscape for the Product Master API; the CAP backend will consume it directly via OData.
- SAP RPT-1 is assumed to be a pre-trained classification model deployed as an inference service on SAP AI Core; the CAP service calls it via REST.
- S/4HANA Cloud Private Edition supports the required warehouse management capabilities (SC5130) out of the box.
- The main gap is the prediction UI – no standard SAP app surfaces AI predictions for product master maintenance.
- A React frontend with SAP UI5 Web Components will provide the review-and-confirm workflow.

## Recommendations

### CAP BTP Extension with SAP AI Core RPT-1 Integration

#### Executive Summary

BTP CAP app integrates SAP AI Core RPT-1 predictions with S/4HANA product master.

#### Recommended Solution

Build a CAP Node.js backend on SAP BTP that:
1. Reads product attributes from S/4HANA Cloud Private Edition via the Product Master A2X OData API.
2. Calls the SAP RPT-1 model deployed on SAP AI Core to predict the putaway control indicator.
3. Exposes a CAP OData/REST service consumed by a React + SAP UI5 Web Components frontend.
4. Allows the warehouse data steward to review the prediction and trigger a PATCH update to the S/4HANA product master.

#### Problem Statement

Manual assignment of putaway control indicators is a repetitive, error-prone task. Incorrect indicators lead to suboptimal warehouse slot usage and additional manual correction effort.

#### Affected User Roles

- Warehouse Data Steward / Product Master Maintainer
- Warehouse Manager (oversight and approval)

#### Important factors

##### Reduces manual effort through automation
The RPT-1 model predicts the indicator based on product type, material group, and storage conditions, eliminating manual lookups and decision-making.

##### Keeps human in the loop
The UI surfaces both current and predicted values; the write-back only occurs on explicit user confirmation, preventing unintended mass updates.

##### Reuses existing SAP APIs
The solution leverages the standard Product Master A2X OData API for both read and update, avoiding custom ABAP development on the S/4HANA side.

#### Potential risks

##### AI Core connectivity from BTP
The CAP backend requires a service binding to SAP AI Core. If the AI Core instance is in a different BTP subaccount, additional destination configuration is needed.

##### RPT-1 model accuracy dependency
The quality of predictions depends on the training data used for the RPT-1 model. Low accuracy rates may reduce user trust and adoption.

#### Recommended solution category

BTP Extension

#### Intent fit
88%
