/**
 * FLUXORA Phase 3 — Multi-business Finance schemas & deterministic mappers.
 *
 * Preserves SINGLE-SOURCE financial math:
 * - Every category has its own validated, business-authentic input schema.
 * - `mapCategoryInputsToFinanceInputs()` converts those inputs into canonical `FinanceInputs`.
 * - ALL calculations delegate strictly to `calculateFinance()` in `./finance.ts`.
 * - Deterministic lever impacts call `calculateFinance()` directly — AI never calculates numbers.
 */

import { z } from "zod";

import { BUSINESS_CATEGORIES, type BusinessCategoryId } from "./business-foundation";
import { calculateFinance, formatInr, type FinanceInputs, type FinanceOutputs } from "./finance";

export interface CategoryFieldSpec {
  key: string;
  label: string;
  unit: string;
  helperText: string;
  placeholder: string;
  step?: string;
  min?: number;
  max?: number;
  defaultValue: number;
  kind: "currency" | "percent" | "count";
}

export interface CategoryFinanceProfile {
  categoryId: BusinessCategoryId;
  title: string;
  summary: string;
  volumeLabel: string;
  volumeUnit: string;
  fields: readonly CategoryFieldSpec[];
  schema: z.ZodObject<Record<string, z.ZodNumber>>;
  toFinanceInputs: (raw: Record<string, number>) => FinanceInputs;
}

export interface MultiBusinessMetrics {
  categoryId: BusinessCategoryId;
  revenue: number;
  fixedExpenses: number;
  variableExpenses: number;
  grossProfit: number;
  netProfit: number;
  contributionMargin: number;
  breakEvenOrders: number | null;
  monthlyCashRequirement: number;
  startupInvestment: number;
  paybackMonths: number | null;
  profitMarginPct: number | null;
  financeOutputs: FinanceOutputs;
  financeInputs: FinanceInputs;
}

export interface FinancialLeverRecommendation {
  id: string;
  mode: "loss_recovery" | "growth";
  title: string;
  action: string;
  deltaProfitInr: number;
  projectedMonthlyProfit: number;
  source: "deterministic";
}

export interface RevenueVsExpensePoint {
  label: string;
  revenue: number;
  fixedExpenses: number;
  variableExpenses: number;
  netProfit: number;
}

export interface CostBreakdownPoint {
  name: string;
  amount: number;
}

export interface BreakEvenPoint {
  orders: number;
  revenue: number;
  totalCost: number;
  profit: number;
}

export interface RunRatePoint {
  month: string;
  revenue: number;
  expenses: number;
  cumulativeProfit: number;
}

export interface ScenarioComparisonPoint {
  scenario: string;
  profit: number;
}

function numField(min = 0, max = 1e9): z.ZodNumber {
  return z.number().finite().min(min).max(max);
}

function buildSchema(
  fields: readonly CategoryFieldSpec[],
): z.ZodObject<Record<string, z.ZodNumber>> {
  const shape: Record<string, z.ZodNumber> = {};
  for (const field of fields) {
    shape[field.key] = numField(
      field.min ?? 0,
      field.max ?? (field.kind === "percent" ? 100 : 1e9),
    );
  }
  return z.object(shape);
}

function v(raw: Record<string, number>, key: string): number {
  const val = raw[key];
  return typeof val === "number" && Number.isFinite(val) ? val : 0;
}

function pct(raw: Record<string, number>, key: string): number {
  return Math.max(0, Math.min(1, v(raw, key) / 100));
}

function makeProfile(
  categoryId: BusinessCategoryId,
  title: string,
  summary: string,
  volumeLabel: string,
  volumeUnit: string,
  fields: readonly CategoryFieldSpec[],
  toFinanceInputs: (raw: Record<string, number>) => FinanceInputs,
): CategoryFinanceProfile {
  return {
    categoryId,
    title,
    summary,
    volumeLabel,
    volumeUnit,
    fields,
    schema: buildSchema(fields),
    toFinanceInputs,
  };
}

function monthlyOrdersFinance(params: {
  price: number;
  unitCost: number;
  feePct: number;
  returnRate: number;
  returnLoss: number;
  fixedCosts: number;
  adSpend?: number;
  monthlyOrders: number;
  openingInventory?: number;
  packaging?: number;
  websiteBranding?: number;
  registrationLegal?: number;
  otherStartup?: number;
}): FinanceInputs {
  return {
    sellingPriceP: Math.max(0.01, params.price),
    unitCostC: Math.max(0, params.unitCost),
    feePct: Math.max(0, Math.min(1, params.feePct)),
    returnRate: Math.max(0, Math.min(1, params.returnRate)),
    returnLossL: Math.max(0, params.returnLoss),
    fixedCostsF: Math.max(0, params.fixedCosts),
    adSpendA: Math.max(0, params.adSpend ?? 0),
    cpc: 1,
    organicVisits: Math.max(0, params.monthlyOrders),
    conversionRate: params.monthlyOrders > 0 ? 1 : 0,
    startupOpeningInventoryInr: Math.max(0, params.openingInventory ?? 0),
    startupPackagingInr: Math.max(0, params.packaging ?? 0),
    startupWebsiteBrandingInr: Math.max(0, params.websiteBranding ?? 0),
    startupRegistrationLegalInr: Math.max(0, params.registrationLegal ?? 0),
    startupOtherInr: Math.max(0, params.otherStartup ?? 0),
  };
}

const PROFILES: Record<BusinessCategoryId, CategoryFinanceProfile> = {
  food_restaurants: makeProfile(
    "food_restaurants",
    "Food & Restaurants",
    "Model dining and delivery orders with raw materials, staff, rent, commission, and food wastage.",
    "Monthly orders",
    "orders",
    [
      {
        key: "avgOrderValue",
        label: "Average order value",
        unit: "₹",
        helperText: "Average bill per order.",
        placeholder: "350",
        defaultValue: 350,
        min: 1,
        kind: "currency",
      },
      {
        key: "dailyOrders",
        label: "Daily orders",
        unit: "orders/day",
        helperText: "Average orders per day (×30/mo).",
        placeholder: "45",
        defaultValue: 45,
        kind: "count",
      },
      {
        key: "rawMaterialsPerOrder",
        label: "Raw materials per order",
        unit: "₹",
        helperText: "Ingredients cost per order.",
        placeholder: "120",
        defaultValue: 120,
        kind: "currency",
      },
      {
        key: "packagingPerOrder",
        label: "Packaging per order",
        unit: "₹",
        helperText: "Containers, bags, cutlery.",
        placeholder: "20",
        defaultValue: 20,
        kind: "currency",
      },
      {
        key: "deliveryCommissionPct",
        label: "Delivery commission",
        unit: "%",
        helperText: "Blended aggregator commission.",
        placeholder: "18",
        defaultValue: 18,
        max: 100,
        kind: "percent",
      },
      {
        key: "foodWastagePct",
        label: "Food wastage",
        unit: "%",
        helperText: "Share lost to spoilage/wastage.",
        placeholder: "4",
        defaultValue: 4,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyRent",
        label: "Monthly rent",
        unit: "₹",
        helperText: "Kitchen / dining space rent.",
        placeholder: "35000",
        defaultValue: 35000,
        kind: "currency",
      },
      {
        key: "staffSalaries",
        label: "Staff salaries",
        unit: "₹",
        helperText: "Total monthly kitchen & service payroll.",
        placeholder: "65000",
        defaultValue: 65000,
        kind: "currency",
      },
      {
        key: "electricityUtilities",
        label: "Electricity & gas",
        unit: "₹",
        helperText: "Monthly utility bill.",
        placeholder: "18000",
        defaultValue: 18000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Startup setup cost",
        unit: "₹",
        helperText: "Equipment, deposit, branding.",
        placeholder: "400000",
        defaultValue: 400000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgOrderValue"),
        unitCost: v(r, "rawMaterialsPerOrder") + v(r, "packagingPerOrder"),
        feePct: pct(r, "deliveryCommissionPct"),
        returnRate: pct(r, "foodWastagePct"),
        returnLoss: v(r, "rawMaterialsPerOrder") + v(r, "packagingPerOrder"),
        fixedCosts: v(r, "monthlyRent") + v(r, "staffSalaries") + v(r, "electricityUtilities"),
        monthlyOrders: v(r, "dailyOrders") * 30,
        otherStartup: v(r, "startupInvestment"),
      }),
  ),
  general_kirana: makeProfile(
    "general_kirana",
    "General & Kirana Stores",
    "Plan retail sales volume, gross margin, inventory lock-up, expiry loss, and credit sales exposure.",
    "Monthly baskets",
    "sales",
    [
      {
        key: "avgBasket",
        label: "Average bill value",
        unit: "₹",
        helperText: "Typical customer purchase.",
        placeholder: "250",
        defaultValue: 250,
        min: 1,
        kind: "currency",
      },
      {
        key: "monthlySalesCount",
        label: "Monthly bills",
        unit: "bills/mo",
        helperText: "Transactions per month.",
        placeholder: "1800",
        defaultValue: 1800,
        kind: "count",
      },
      {
        key: "grossMarginPct",
        label: "Gross margin",
        unit: "%",
        helperText: "Blended margin over purchase cost.",
        placeholder: "16",
        defaultValue: 16,
        max: 100,
        kind: "percent",
      },
      {
        key: "expiredStockPct",
        label: "Expired / damaged stock",
        unit: "%",
        helperText: "Share lost to expiry or shrinkage.",
        placeholder: "2",
        defaultValue: 2,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyRent",
        label: "Monthly rent",
        unit: "₹",
        helperText: "Shop rent.",
        placeholder: "18000",
        defaultValue: 18000,
        kind: "currency",
      },
      {
        key: "staffSalaries",
        label: "Staff salaries",
        unit: "₹",
        helperText: "Helpers and cashier pay.",
        placeholder: "20000",
        defaultValue: 20000,
        kind: "currency",
      },
      {
        key: "creditSalesPct",
        label: "Credit sales share",
        unit: "%",
        helperText: "Tracked for cash requirement note.",
        placeholder: "15",
        defaultValue: 15,
        max: 100,
        kind: "percent",
      },
      {
        key: "inventoryInvestment",
        label: "Inventory investment",
        unit: "₹",
        helperText: "Opening stock purchase.",
        placeholder: "250000",
        defaultValue: 250000,
        kind: "currency",
      },
    ],
    (r) => {
      const basket = Math.max(0.01, v(r, "avgBasket"));
      const purchaseCost = basket * (1 - pct(r, "grossMarginPct"));
      return monthlyOrdersFinance({
        price: basket,
        unitCost: purchaseCost,
        feePct: 0.005,
        returnRate: pct(r, "expiredStockPct"),
        returnLoss: purchaseCost,
        fixedCosts: v(r, "monthlyRent") + v(r, "staffSalaries"),
        monthlyOrders: v(r, "monthlySalesCount"),
        openingInventory: v(r, "inventoryInvestment"),
      });
    },
  ),
  clothing_fashion: makeProfile(
    "clothing_fashion",
    "Clothing & Fashion",
    "Track purchase cost, selling price, discounts, size returns, seasonal inventory, and marketing.",
    "Monthly pieces",
    "units",
    [
      {
        key: "sellingPrice",
        label: "Selling price",
        unit: "₹",
        helperText: "Listed retail price.",
        placeholder: "1200",
        defaultValue: 1200,
        min: 1,
        kind: "currency",
      },
      {
        key: "purchaseCost",
        label: "Purchase cost per piece",
        unit: "₹",
        helperText: "Wholesale or stitching cost.",
        placeholder: "520",
        defaultValue: 520,
        kind: "currency",
      },
      {
        key: "discountPct",
        label: "Average discount",
        unit: "%",
        helperText: "Seasonal/promo markdown.",
        placeholder: "10",
        defaultValue: 10,
        max: 100,
        kind: "percent",
      },
      {
        key: "returnsPct",
        label: "Return rate",
        unit: "%",
        helperText: "Exchange/return share.",
        placeholder: "12",
        defaultValue: 12,
        max: 100,
        kind: "percent",
      },
      {
        key: "returnLoss",
        label: "Return loss per piece",
        unit: "₹",
        helperText: "Reverse freight / repacking.",
        placeholder: "110",
        defaultValue: 110,
        kind: "currency",
      },
      {
        key: "monthlyUnits",
        label: "Seasonal monthly sales",
        unit: "units/mo",
        helperText: "Expected pieces sold per month.",
        placeholder: "240",
        defaultValue: 240,
        kind: "count",
      },
      {
        key: "marketingSpend",
        label: "Marketing spend",
        unit: "₹",
        helperText: "Ads & local promos per month.",
        placeholder: "20000",
        defaultValue: 20000,
        kind: "currency",
      },
      {
        key: "fixedOverhead",
        label: "Rent & staff",
        unit: "₹",
        helperText: "Store rent + staff overhead.",
        placeholder: "45000",
        defaultValue: 45000,
        kind: "currency",
      },
      {
        key: "inventoryInvestment",
        label: "Opening inventory",
        unit: "₹",
        helperText: "Initial stock buy.",
        placeholder: "180000",
        defaultValue: 180000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "sellingPrice") * (1 - pct(r, "discountPct")),
        unitCost: v(r, "purchaseCost"),
        feePct: 0.02,
        returnRate: pct(r, "returnsPct"),
        returnLoss: v(r, "returnLoss"),
        fixedCosts: v(r, "fixedOverhead"),
        adSpend: v(r, "marketingSpend"),
        monthlyOrders: v(r, "monthlyUnits"),
        openingInventory: v(r, "inventoryInvestment"),
      }),
  ),
  hotels_lodges: makeProfile(
    "hotels_lodges",
    "Hotels & Lodges",
    "Model room nights from room count, ADR, occupancy, housekeeping, maintenance, and operating costs.",
    "Room nights",
    "nights",
    [
      {
        key: "rooms",
        label: "Number of rooms",
        unit: "rooms",
        helperText: "Sellable rooms.",
        placeholder: "12",
        defaultValue: 12,
        kind: "count",
      },
      {
        key: "avgRoomRate",
        label: "Average room rate",
        unit: "₹/night",
        helperText: "Net realized ADR.",
        placeholder: "1800",
        defaultValue: 1800,
        min: 1,
        kind: "currency",
      },
      {
        key: "occupancyPct",
        label: "Occupancy rate",
        unit: "%",
        helperText: "Monthly average occupancy.",
        placeholder: "55",
        defaultValue: 55,
        max: 100,
        kind: "percent",
      },
      {
        key: "housekeepingPerNight",
        label: "Housekeeping per night",
        unit: "₹",
        helperText: "Linen, laundry, amenities.",
        placeholder: "280",
        defaultValue: 280,
        kind: "currency",
      },
      {
        key: "otaFeePct",
        label: "OTA commission",
        unit: "%",
        helperText: "Blended booking platform fee.",
        placeholder: "12",
        defaultValue: 12,
        max: 100,
        kind: "percent",
      },
      {
        key: "operatingCost",
        label: "Operating & staff cost",
        unit: "₹",
        helperText: "Lease, front desk, power.",
        placeholder: "180000",
        defaultValue: 180000,
        kind: "currency",
      },
      {
        key: "maintenanceCost",
        label: "Monthly maintenance",
        unit: "₹",
        helperText: "Repairs and upkeep.",
        placeholder: "25000",
        defaultValue: 25000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Setup investment",
        unit: "₹",
        helperText: "Furnishing & deposit.",
        placeholder: "600000",
        defaultValue: 600000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgRoomRate"),
        unitCost: v(r, "housekeepingPerNight"),
        feePct: pct(r, "otaFeePct"),
        returnRate: 0,
        returnLoss: 0,
        fixedCosts: v(r, "operatingCost") + v(r, "maintenanceCost"),
        monthlyOrders: v(r, "rooms") * 30 * pct(r, "occupancyPct"),
        otherStartup: v(r, "startupInvestment"),
      }),
  ),
  snacks_cafes: makeProfile(
    "snacks_cafes",
    "Snacks & Cafes",
    "Estimate cafe economics from daily footfall, AOV, ingredients, packaging, rent, staff, and wastage.",
    "Monthly orders",
    "orders",
    [
      {
        key: "avgOrderValue",
        label: "Average order value",
        unit: "₹",
        helperText: "Typical ticket per visitor.",
        placeholder: "180",
        defaultValue: 180,
        min: 1,
        kind: "currency",
      },
      {
        key: "dailyFootfall",
        label: "Daily paying orders",
        unit: "orders/day",
        helperText: "Average orders/day (×30/mo).",
        placeholder: "75",
        defaultValue: 75,
        kind: "count",
      },
      {
        key: "ingredientCost",
        label: "Ingredient cost",
        unit: "₹",
        helperText: "Coffee/tea/snack cost per order.",
        placeholder: "55",
        defaultValue: 55,
        kind: "currency",
      },
      {
        key: "packagingCost",
        label: "Packaging per order",
        unit: "₹",
        helperText: "Cups, sleeves, bags.",
        placeholder: "12",
        defaultValue: 12,
        kind: "currency",
      },
      {
        key: "wastagePct",
        label: "Wastage rate",
        unit: "%",
        helperText: "Unsold perishable share.",
        placeholder: "5",
        defaultValue: 5,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyRent",
        label: "Monthly rent",
        unit: "₹",
        helperText: "Outlet rent.",
        placeholder: "28000",
        defaultValue: 28000,
        kind: "currency",
      },
      {
        key: "staffSalaries",
        label: "Staff salaries",
        unit: "₹",
        helperText: "Baristas & helpers.",
        placeholder: "42000",
        defaultValue: 42000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Setup investment",
        unit: "₹",
        helperText: "Machines, interiors, deposit.",
        placeholder: "250000",
        defaultValue: 250000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgOrderValue"),
        unitCost: v(r, "ingredientCost") + v(r, "packagingCost"),
        feePct: 0.015,
        returnRate: pct(r, "wastagePct"),
        returnLoss: v(r, "ingredientCost") + v(r, "packagingCost"),
        fixedCosts: v(r, "monthlyRent") + v(r, "staffSalaries"),
        monthlyOrders: v(r, "dailyFootfall") * 30,
        otherStartup: v(r, "startupInvestment"),
      }),
  ),
  mess_tiffin: makeProfile(
    "mess_tiffin",
    "Mess & Tiffin Services",
    "Plan monthly subscriptions, meal cost, delivery cost, food wastage, and kitchen staff.",
    "Subscribers",
    "plans",
    [
      {
        key: "subscribers",
        label: "Active subscribers",
        unit: "subscribers",
        helperText: "Monthly paying customers.",
        placeholder: "80",
        defaultValue: 80,
        kind: "count",
      },
      {
        key: "monthlySubscription",
        label: "Monthly subscription fee",
        unit: "₹/mo",
        helperText: "Price per subscriber/month.",
        placeholder: "3000",
        defaultValue: 3000,
        min: 1,
        kind: "currency",
      },
      {
        key: "costPerMeal",
        label: "Cost per meal",
        unit: "₹",
        helperText: "Raw materials per meal.",
        placeholder: "38",
        defaultValue: 38,
        kind: "currency",
      },
      {
        key: "mealsPerSubMonth",
        label: "Meals per subscriber/mo",
        unit: "meals",
        helperText: "Usually 50–60 for 2 meals/day.",
        placeholder: "52",
        defaultValue: 52,
        kind: "count",
      },
      {
        key: "deliveryCostPerSub",
        label: "Delivery cost per sub/mo",
        unit: "₹",
        helperText: "Fuel / rider cost per subscriber.",
        placeholder: "200",
        defaultValue: 200,
        kind: "currency",
      },
      {
        key: "wastagePct",
        label: "Food wastage",
        unit: "%",
        helperText: "Share wasted/unclaimed.",
        placeholder: "4",
        defaultValue: 4,
        max: 100,
        kind: "percent",
      },
      {
        key: "staffAndRent",
        label: "Staff, rent & gas",
        unit: "₹",
        helperText: "Monthly fixed kitchen spend.",
        placeholder: "45000",
        defaultValue: 45000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Kitchen setup",
        unit: "₹",
        helperText: "Utensils, tiffins, deposit.",
        placeholder: "120000",
        defaultValue: 120000,
        kind: "currency",
      },
    ],
    (r) => {
      const varCost = v(r, "costPerMeal") * v(r, "mealsPerSubMonth") + v(r, "deliveryCostPerSub");
      return monthlyOrdersFinance({
        price: v(r, "monthlySubscription"),
        unitCost: varCost,
        feePct: 0.01,
        returnRate: pct(r, "wastagePct"),
        returnLoss: varCost * 0.5,
        fixedCosts: v(r, "staffAndRent"),
        monthlyOrders: v(r, "subscribers"),
        otherStartup: v(r, "startupInvestment"),
      });
    },
  ),
  beauty_personal_care: makeProfile(
    "beauty_personal_care",
    "Beauty & Personal Care",
    "Track salon/cosmetic orders, product cost, returns, ad spend, and fixed overhead.",
    "Monthly orders",
    "orders",
    [
      {
        key: "sellingPrice",
        label: "Average price / ticket",
        unit: "₹",
        helperText: "Product or service bill.",
        placeholder: "999",
        defaultValue: 999,
        min: 1,
        kind: "currency",
      },
      {
        key: "unitCost",
        label: "Product / consumable cost",
        unit: "₹",
        helperText: "COGS & packaging.",
        placeholder: "380",
        defaultValue: 380,
        kind: "currency",
      },
      {
        key: "returnRatePct",
        label: "Return / refund rate",
        unit: "%",
        helperText: "RTO or refunds.",
        placeholder: "8",
        defaultValue: 8,
        max: 100,
        kind: "percent",
      },
      {
        key: "returnLoss",
        label: "Return loss",
        unit: "₹",
        helperText: "Cost lost per return.",
        placeholder: "140",
        defaultValue: 140,
        kind: "currency",
      },
      {
        key: "monthlyOrders",
        label: "Monthly orders",
        unit: "orders/mo",
        helperText: "Expected monthly volume.",
        placeholder: "120",
        defaultValue: 120,
        kind: "count",
      },
      {
        key: "adSpend",
        label: "Monthly marketing",
        unit: "₹",
        helperText: "Ads & promotions.",
        placeholder: "25000",
        defaultValue: 25000,
        kind: "currency",
      },
      {
        key: "fixedCosts",
        label: "Fixed costs",
        unit: "₹",
        helperText: "Rent, software, staff.",
        placeholder: "20000",
        defaultValue: 20000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Startup budget",
        unit: "₹",
        helperText: "Stock, branding, setup.",
        placeholder: "150000",
        defaultValue: 150000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "sellingPrice"),
        unitCost: v(r, "unitCost"),
        feePct: 0.025,
        returnRate: pct(r, "returnRatePct"),
        returnLoss: v(r, "returnLoss"),
        fixedCosts: v(r, "fixedCosts"),
        adSpend: v(r, "adSpend"),
        monthlyOrders: v(r, "monthlyOrders"),
        openingInventory: v(r, "startupInvestment"),
      }),
  ),
  electronics_mobile: makeProfile(
    "electronics_mobile",
    "Electronics & Mobile",
    "Model device/accessory sales, low retail margin, warranty returns, and working capital.",
    "Monthly orders",
    "sales",
    [
      {
        key: "avgSalePrice",
        label: "Average sale value",
        unit: "₹",
        helperText: "Blended device/accessory bill.",
        placeholder: "2200",
        defaultValue: 2200,
        min: 1,
        kind: "currency",
      },
      {
        key: "purchaseCost",
        label: "Purchase cost",
        unit: "₹",
        helperText: "Dealer purchase price.",
        placeholder: "1760",
        defaultValue: 1760,
        kind: "currency",
      },
      {
        key: "warrantyReturnPct",
        label: "Return / DOA rate",
        unit: "%",
        helperText: "Defective/return share.",
        placeholder: "3",
        defaultValue: 3,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlySales",
        label: "Monthly sales",
        unit: "sales/mo",
        helperText: "Invoices per month.",
        placeholder: "180",
        defaultValue: 180,
        kind: "count",
      },
      {
        key: "fixedCosts",
        label: "Rent & technician salary",
        unit: "₹",
        helperText: "Monthly overhead.",
        placeholder: "45000",
        defaultValue: 45000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Opening stock & fixtures",
        unit: "₹",
        helperText: "Initial capital.",
        placeholder: "350000",
        defaultValue: 350000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgSalePrice"),
        unitCost: v(r, "purchaseCost"),
        feePct: 0.015,
        returnRate: pct(r, "warrantyReturnPct"),
        returnLoss: v(r, "purchaseCost") * 0.15,
        fixedCosts: v(r, "fixedCosts"),
        monthlyOrders: v(r, "monthlySales"),
        openingInventory: v(r, "startupInvestment"),
      }),
  ),
  pharmacy_medical: makeProfile(
    "pharmacy_medical",
    "Pharmacy & Medical Retail",
    "Estimate chemist bills, blended retail margin, expiry loss, licensed staff, and store rent.",
    "Monthly bills",
    "bills",
    [
      {
        key: "avgBill",
        label: "Average prescription bill",
        unit: "₹",
        helperText: "Typical customer invoice.",
        placeholder: "320",
        defaultValue: 320,
        min: 1,
        kind: "currency",
      },
      {
        key: "grossMarginPct",
        label: "Blended gross margin",
        unit: "%",
        helperText: "OTC + Rx average margin.",
        placeholder: "20",
        defaultValue: 20,
        max: 100,
        kind: "percent",
      },
      {
        key: "expiryPct",
        label: "Expiry loss rate",
        unit: "%",
        helperText: "Non-returnable expiry share.",
        placeholder: "2",
        defaultValue: 2,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyBills",
        label: "Monthly bills",
        unit: "bills/mo",
        helperText: "Invoices per month.",
        placeholder: "1200",
        defaultValue: 1200,
        kind: "count",
      },
      {
        key: "fixedCosts",
        label: "Rent, pharmacist & power",
        unit: "₹",
        helperText: "Monthly fixed overhead.",
        placeholder: "55000",
        defaultValue: 55000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Stock, racks & cold storage",
        unit: "₹",
        helperText: "Setup investment.",
        placeholder: "400000",
        defaultValue: 400000,
        kind: "currency",
      },
    ],
    (r) => {
      const price = Math.max(0.01, v(r, "avgBill"));
      const cost = price * (1 - pct(r, "grossMarginPct"));
      return monthlyOrdersFinance({
        price,
        unitCost: cost,
        feePct: 0.01,
        returnRate: pct(r, "expiryPct"),
        returnLoss: cost,
        fixedCosts: v(r, "fixedCosts"),
        monthlyOrders: v(r, "monthlyBills"),
        openingInventory: v(r, "startupInvestment"),
      });
    },
  ),
  stationery_books: makeProfile(
    "stationery_books",
    "Stationery & Book Stores",
    "Model book/stationery bills, seasonal demand, wholesale margin, and print/copy overhead.",
    "Monthly bills",
    "bills",
    [
      {
        key: "avgBill",
        label: "Average bill",
        unit: "₹",
        helperText: "Average basket value.",
        placeholder: "180",
        defaultValue: 180,
        min: 1,
        kind: "currency",
      },
      {
        key: "grossMarginPct",
        label: "Gross margin",
        unit: "%",
        helperText: "Blended margin.",
        placeholder: "24",
        defaultValue: 24,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyBills",
        label: "Monthly bills",
        unit: "bills/mo",
        helperText: "Average monthly orders.",
        placeholder: "900",
        defaultValue: 900,
        kind: "count",
      },
      {
        key: "fixedCosts",
        label: "Rent & staff",
        unit: "₹",
        helperText: "Shop overhead.",
        placeholder: "28000",
        defaultValue: 28000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Stock & printer setup",
        unit: "₹",
        helperText: "Initial capital.",
        placeholder: "180000",
        defaultValue: 180000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgBill"),
        unitCost: v(r, "avgBill") * (1 - pct(r, "grossMarginPct")),
        feePct: 0.005,
        returnRate: 0.01,
        returnLoss: v(r, "avgBill") * 0.2,
        fixedCosts: v(r, "fixedCosts"),
        monthlyOrders: v(r, "monthlyBills"),
        openingInventory: v(r, "startupInvestment"),
      }),
  ),
  dairy_sweets: makeProfile(
    "dairy_sweets",
    "Dairy & Sweets",
    "Account for milk/mithai ticket size, ingredient cost, high perishability, cold storage, and rent.",
    "Monthly orders",
    "orders",
    [
      {
        key: "avgBill",
        label: "Average bill",
        unit: "₹",
        helperText: "Daily milk or sweet box.",
        placeholder: "220",
        defaultValue: 220,
        min: 1,
        kind: "currency",
      },
      {
        key: "costPerOrder",
        label: "Milk & ingredients cost",
        unit: "₹",
        helperText: "Raw materials + box.",
        placeholder: "135",
        defaultValue: 135,
        kind: "currency",
      },
      {
        key: "spoilagePct",
        label: "Spoilage rate",
        unit: "%",
        helperText: "Perishable loss share.",
        placeholder: "5",
        defaultValue: 5,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyOrders",
        label: "Monthly orders",
        unit: "orders/mo",
        helperText: "Bills per month.",
        placeholder: "1100",
        defaultValue: 1100,
        kind: "count",
      },
      {
        key: "fixedCosts",
        label: "Rent, cold chain & staff",
        unit: "₹",
        helperText: "Fixed monthly bills.",
        placeholder: "55000",
        defaultValue: 55000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Chillers & outlet setup",
        unit: "₹",
        helperText: "Initial capital.",
        placeholder: "300000",
        defaultValue: 300000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgBill"),
        unitCost: v(r, "costPerOrder"),
        feePct: 0.005,
        returnRate: pct(r, "spoilagePct"),
        returnLoss: v(r, "costPerOrder"),
        fixedCosts: v(r, "fixedCosts"),
        monthlyOrders: v(r, "monthlyOrders"),
        otherStartup: v(r, "startupInvestment"),
      }),
  ),
  hardware_building: makeProfile(
    "hardware_building",
    "Hardware & Building Materials",
    "Track larger contractor invoices, wholesale margins, warehouse rent, and inventory capital.",
    "Monthly invoices",
    "invoices",
    [
      {
        key: "avgInvoice",
        label: "Average invoice",
        unit: "₹",
        helperText: "Average order bill.",
        placeholder: "2500",
        defaultValue: 2500,
        min: 1,
        kind: "currency",
      },
      {
        key: "grossMarginPct",
        label: "Gross margin",
        unit: "%",
        helperText: "Blended trade margin.",
        placeholder: "15",
        defaultValue: 15,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyInvoices",
        label: "Monthly invoices",
        unit: "invoices/mo",
        helperText: "Bills per month.",
        placeholder: "220",
        defaultValue: 220,
        kind: "count",
      },
      {
        key: "fixedCosts",
        label: "Godown rent & staff",
        unit: "₹",
        helperText: "Fixed monthly overhead.",
        placeholder: "55000",
        defaultValue: 55000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Bulk stock investment",
        unit: "₹",
        helperText: "Initial capital.",
        placeholder: "500000",
        defaultValue: 500000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgInvoice"),
        unitCost: v(r, "avgInvoice") * (1 - pct(r, "grossMarginPct")),
        feePct: 0.005,
        returnRate: 0.01,
        returnLoss: v(r, "avgInvoice") * 0.05,
        fixedCosts: v(r, "fixedCosts"),
        monthlyOrders: v(r, "monthlyInvoices"),
        openingInventory: v(r, "startupInvestment"),
      }),
  ),
  automobile_services: makeProfile(
    "automobile_services",
    "Automobile Services",
    "Model service jobs, parts cost, bay rent, mechanics payroll, and garage tool investment.",
    "Monthly jobs",
    "jobs",
    [
      {
        key: "avgJobValue",
        label: "Average job value",
        unit: "₹",
        helperText: "Labor + parts bill.",
        placeholder: "900",
        defaultValue: 900,
        min: 1,
        kind: "currency",
      },
      {
        key: "partsCostPerJob",
        label: "Parts & oil per job",
        unit: "₹",
        helperText: "Consumables & spare parts.",
        placeholder: "420",
        defaultValue: 420,
        kind: "currency",
      },
      {
        key: "monthlyJobs",
        label: "Monthly service jobs",
        unit: "jobs/mo",
        helperText: "Vehicles serviced/mo.",
        placeholder: "240",
        defaultValue: 240,
        kind: "count",
      },
      {
        key: "fixedCosts",
        label: "Workshop rent & mechanics",
        unit: "₹",
        helperText: "Fixed monthly overhead.",
        placeholder: "70000",
        defaultValue: 70000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Tools & bay setup",
        unit: "₹",
        helperText: "Initial capital.",
        placeholder: "280000",
        defaultValue: 280000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgJobValue"),
        unitCost: v(r, "partsCostPerJob"),
        feePct: 0.01,
        returnRate: 0,
        returnLoss: 0,
        fixedCosts: v(r, "fixedCosts"),
        monthlyOrders: v(r, "monthlyJobs"),
        otherStartup: v(r, "startupInvestment"),
      }),
  ),
  home_furniture: makeProfile(
    "home_furniture",
    "Home & Furniture",
    "Plan showroom sales, unit purchase cost, transport breakage, rent, and display stock.",
    "Monthly orders",
    "orders",
    [
      {
        key: "avgOrderValue",
        label: "Average order value",
        unit: "₹",
        helperText: "Blended item ticket.",
        placeholder: "8500",
        defaultValue: 8500,
        min: 1,
        kind: "currency",
      },
      {
        key: "unitCost",
        label: "Purchase & delivery cost",
        unit: "₹",
        helperText: "Landed + assembly cost.",
        placeholder: "5600",
        defaultValue: 5600,
        kind: "currency",
      },
      {
        key: "damageReturnPct",
        label: "Damage / return rate",
        unit: "%",
        helperText: "Breakage or return share.",
        placeholder: "3",
        defaultValue: 3,
        max: 100,
        kind: "percent",
      },
      {
        key: "monthlyOrders",
        label: "Monthly orders",
        unit: "orders/mo",
        helperText: "Orders closed/mo.",
        placeholder: "45",
        defaultValue: 45,
        kind: "count",
      },
      {
        key: "fixedCosts",
        label: "Showroom rent & staff",
        unit: "₹",
        helperText: "Fixed monthly overhead.",
        placeholder: "75000",
        defaultValue: 75000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Display stock & showroom",
        unit: "₹",
        helperText: "Initial capital.",
        placeholder: "500000",
        defaultValue: 500000,
        kind: "currency",
      },
    ],
    (r) =>
      monthlyOrdersFinance({
        price: v(r, "avgOrderValue"),
        unitCost: v(r, "unitCost"),
        feePct: 0.015,
        returnRate: pct(r, "damageReturnPct"),
        returnLoss: v(r, "unitCost") * 0.25,
        fixedCosts: v(r, "fixedCosts"),
        monthlyOrders: v(r, "monthlyOrders"),
        openingInventory: v(r, "startupInvestment"),
      }),
  ),
  ecommerce_online: makeProfile(
    "ecommerce_online",
    "E-commerce & Online Businesses",
    "Full D2C funnel with ad spend, CPC, organic traffic, conversion rate, fees, and RTO losses.",
    "Monthly orders",
    "orders",
    [
      {
        key: "sellingPriceP",
        label: "Selling price",
        unit: "₹",
        helperText: "Price before discounts.",
        placeholder: "999",
        defaultValue: 999,
        min: 1,
        kind: "currency",
      },
      {
        key: "unitCostC",
        label: "Landed unit cost",
        unit: "₹",
        helperText: "COGS + packaging + shipping.",
        placeholder: "380",
        defaultValue: 380,
        kind: "currency",
      },
      {
        key: "feePct",
        label: "Payment / platform fee",
        unit: "%",
        helperText: "Blended fee percentage.",
        placeholder: "2.5",
        defaultValue: 2.5,
        max: 100,
        kind: "percent",
      },
      {
        key: "returnRate",
        label: "RTO / return rate",
        unit: "%",
        helperText: "Share of orders returned.",
        placeholder: "8",
        defaultValue: 8,
        max: 100,
        kind: "percent",
      },
      {
        key: "returnLossL",
        label: "Return loss per order",
        unit: "₹",
        helperText: "Outbound + return freight loss.",
        placeholder: "140",
        defaultValue: 140,
        kind: "currency",
      },
      {
        key: "adSpendA",
        label: "Monthly ad spend",
        unit: "₹",
        helperText: "Paid acquisition budget.",
        placeholder: "30000",
        defaultValue: 30000,
        kind: "currency",
      },
      {
        key: "cpc",
        label: "CPC",
        unit: "₹/click",
        helperText: "Average cost per click.",
        placeholder: "12",
        defaultValue: 12,
        min: 0.1,
        kind: "currency",
      },
      {
        key: "organicVisits",
        label: "Organic visits/mo",
        unit: "visits",
        helperText: "Unpaid store visits.",
        placeholder: "900",
        defaultValue: 900,
        kind: "count",
      },
      {
        key: "conversionRate",
        label: "Conversion rate",
        unit: "%",
        helperText: "Share placing an order.",
        placeholder: "2.2",
        defaultValue: 2.2,
        max: 100,
        kind: "percent",
      },
      {
        key: "fixedCostsF",
        label: "Fixed monthly costs",
        unit: "₹",
        helperText: "Tools, software, storage.",
        placeholder: "18000",
        defaultValue: 18000,
        kind: "currency",
      },
      {
        key: "startupInvestment",
        label: "Startup investment",
        unit: "₹",
        helperText: "Stock, branding, legal.",
        placeholder: "150000",
        defaultValue: 150000,
        kind: "currency",
      },
    ],
    (r) => ({
      sellingPriceP: Math.max(0.01, v(r, "sellingPriceP")),
      unitCostC: Math.max(0, v(r, "unitCostC")),
      feePct: pct(r, "feePct"),
      returnRate: pct(r, "returnRate"),
      returnLossL: Math.max(0, v(r, "returnLossL")),
      fixedCostsF: Math.max(0, v(r, "fixedCostsF")),
      adSpendA: Math.max(0, v(r, "adSpendA")),
      cpc: Math.max(0.1, v(r, "cpc")),
      organicVisits: Math.max(0, v(r, "organicVisits")),
      conversionRate: pct(r, "conversionRate"),
      startupOpeningInventoryInr: Math.max(0, v(r, "startupInvestment")),
      startupPackagingInr: 0,
      startupWebsiteBrandingInr: 0,
      startupRegistrationLegalInr: 0,
      startupOtherInr: 0,
    }),
  ),
};

export function getCategoryFinanceProfile(categoryId: BusinessCategoryId): CategoryFinanceProfile {
  return PROFILES[categoryId];
}

export function listCategoryFinanceProfiles(): readonly CategoryFinanceProfile[] {
  return BUSINESS_CATEGORIES.map((cat) => PROFILES[cat.id]);
}

export function getDefaultCategoryValues(categoryId: BusinessCategoryId): Record<string, number> {
  const out: Record<string, number> = {};
  for (const field of PROFILES[categoryId].fields) {
    out[field.key] = field.defaultValue;
  }
  return out;
}

export function calculateCategoryMetrics(
  categoryId: BusinessCategoryId,
  rawValues: Record<string, number>,
): { ok: true; value: MultiBusinessMetrics } | { ok: false; error: string } {
  const profile = PROFILES[categoryId];
  const parsed = profile.schema.safeParse(rawValues);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: `${first?.path.join(".") || "input"}: ${first?.message || "Invalid value"}`,
    };
  }

  const financeInputs = profile.toFinanceInputs(parsed.data);
  const res = calculateFinance(financeInputs);
  if (!res.ok) {
    return { ok: false, error: res.errors[0]?.message ?? "Invalid financial inputs." };
  }

  const out = res.value;
  const revenue = out.orders0 * financeInputs.sellingPriceP * (1 - financeInputs.returnRate);
  const variableExpenses =
    out.orders0 *
      (1 - financeInputs.returnRate) *
      (financeInputs.unitCostC + out.paymentFeePerUnit) +
    out.orders0 * financeInputs.returnRate * financeInputs.returnLossL;
  const fixedExpenses = financeInputs.fixedCostsF + financeInputs.adSpendA;
  const grossProfit = revenue - variableExpenses;
  const netProfit = out.monthlyProfit;
  const monthlyCashRequirement = fixedExpenses + variableExpenses;
  const profitMarginPct = revenue > 0 ? netProfit / revenue : null;

  return {
    ok: true,
    value: {
      categoryId,
      revenue,
      fixedExpenses,
      variableExpenses,
      grossProfit,
      netProfit,
      contributionMargin: out.contributionMargin,
      breakEvenOrders: out.breakEvenOrders,
      monthlyCashRequirement,
      startupInvestment: out.initialInvestmentI,
      paybackMonths: out.paybackMonths,
      profitMarginPct,
      financeOutputs: out,
      financeInputs,
    },
  };
}

/**
 * Compute exact deterministic ₹ impact of candidate levers using `calculateFinance()`.
 * AI only explains these precomputed deltas — never calculates independent results.
 */
export function computeFinancialLevers(inputs: FinanceInputs): FinancialLeverRecommendation[] {
  const baseRes = calculateFinance(inputs);
  if (!baseRes.ok) return [];
  const baseProfit = baseRes.value.monthlyProfit;
  const isLoss = baseProfit < 0;

  const candidates: Array<{
    id: string;
    mode: "loss_recovery" | "growth";
    title: string;
    action: string;
    next: FinanceInputs;
  }> = isLoss
    ? [
        {
          id: "cut-unit-cost-10",
          mode: "loss_recovery",
          title: "Negotiate 10% lower unit cost",
          action: "Renegotiate supplier rates, portion sizing, or packaging bulk pricing.",
          next: { ...inputs, unitCostC: inputs.unitCostC * 0.9 },
        },
        {
          id: "cut-fixed-10",
          mode: "loss_recovery",
          title: "Reduce fixed overhead by 10%",
          action: "Review rent, staffing shifts, utilities, or unused software subscriptions.",
          next: { ...inputs, fixedCostsF: inputs.fixedCostsF * 0.9 },
        },
        {
          id: "raise-price-5",
          mode: "loss_recovery",
          title: "Increase price by 5%",
          action: "Test a 5% price adjustment while monitoring conversion and repeat orders.",
          next: { ...inputs, sellingPriceP: inputs.sellingPriceP * 1.05 },
        },
        {
          id: "trim-ads-15",
          mode: "loss_recovery",
          title: "Trim marketing spend by 15%",
          action: "Pause lowest-performing ad sets to cut immediate monthly burn.",
          next: { ...inputs, adSpendA: inputs.adSpendA * 0.85 },
        },
      ]
    : [
        {
          id: "lift-volume-10",
          mode: "growth",
          title: "Grow monthly volume by 10%",
          action: "Improve retention, repeat reminders, or local referral bundles.",
          next: {
            ...inputs,
            organicVisits: inputs.organicVisits * 1.1,
            conversionRate: Math.min(1, inputs.conversionRate),
          },
        },
        {
          id: "improve-cost-5",
          mode: "growth",
          title: "Save 5% on unit cost",
          action: "Lock bulk vendor discounts to expand contribution margin.",
          next: { ...inputs, unitCostC: inputs.unitCostC * 0.95 },
        },
        {
          id: "lower-returns-2",
          mode: "growth",
          title: "Reduce returns/wastage by 2 pts",
          action: "Improve quality checks, sizing clarity, or batch prep planning.",
          next: { ...inputs, returnRate: Math.max(0, inputs.returnRate - 0.02) },
        },
      ];

  const results: FinancialLeverRecommendation[] = [];
  for (const item of candidates) {
    const nextRes = calculateFinance(item.next);
    if (!nextRes.ok) continue;
    const projected = nextRes.value.monthlyProfit;
    results.push({
      id: item.id,
      mode: item.mode,
      title: item.title,
      action: item.action,
      deltaProfitInr: projected - baseProfit,
      projectedMonthlyProfit: projected,
      source: "deterministic",
    });
  }
  return results.sort((a, b) => b.deltaProfitInr - a.deltaProfitInr);
}

export function buildRevenueVsExpensesData(metrics: MultiBusinessMetrics): RevenueVsExpensePoint[] {
  return [
    {
      label: "Current month",
      revenue: Math.round(metrics.revenue),
      fixedExpenses: Math.round(metrics.fixedExpenses),
      variableExpenses: Math.round(metrics.variableExpenses),
      netProfit: Math.round(metrics.netProfit),
    },
  ];
}

export function buildCostBreakdownData(metrics: MultiBusinessMetrics): CostBreakdownPoint[] {
  return [
    { name: "Variable costs", amount: Math.round(metrics.variableExpenses) },
    { name: "Fixed overhead", amount: Math.round(metrics.financeInputs.fixedCostsF) },
    { name: "Marketing / ads", amount: Math.round(metrics.financeInputs.adSpendA) },
  ];
}

export function buildBreakEvenSeries(metrics: MultiBusinessMetrics): BreakEvenPoint[] {
  const baseOrders = Math.max(10, Math.round(metrics.financeOutputs.orders0 || 100));
  const be = metrics.breakEvenOrders ?? baseOrders;
  const maxOrders = Math.max(baseOrders * 1.6, be * 1.4, 20);
  const steps = 6;
  const points: BreakEvenPoint[] = [];
  const inp = metrics.financeInputs;
  for (let i = 0; i <= steps; i++) {
    const orders = Math.round((maxOrders * i) / steps);
    const rev = orders * inp.sellingPriceP * (1 - inp.returnRate);
    const varCost =
      orders * (1 - inp.returnRate) * (inp.unitCostC + metrics.financeOutputs.paymentFeePerUnit) +
      orders * inp.returnRate * inp.returnLossL;
    const totalCost = inp.fixedCostsF + inp.adSpendA + varCost;
    points.push({
      orders,
      revenue: Math.round(rev),
      totalCost: Math.round(totalCost),
      profit: Math.round(rev - totalCost),
    });
  }
  return points;
}

/**
 * Constant run-rate 6-month illustrative projection (NOT historical trend data).
 */
export function buildRunRateSeries(metrics: MultiBusinessMetrics): RunRatePoint[] {
  const points: RunRatePoint[] = [];
  let cumulative = -metrics.startupInvestment;
  for (let m = 1; m <= 6; m++) {
    cumulative += metrics.netProfit;
    points.push({
      month: `M${m}`,
      revenue: Math.round(metrics.revenue),
      expenses: Math.round(metrics.monthlyCashRequirement),
      cumulativeProfit: Math.round(cumulative),
    });
  }
  return points;
}

export function buildScenarioComparisonData(
  p10: number,
  p50: number,
  p90: number,
): ScenarioComparisonPoint[] {
  return [
    { scenario: "Worst (P10)", profit: Math.round(p10) },
    { scenario: "Expected (P50)", profit: Math.round(p50) },
    { scenario: "Best (P90)", profit: Math.round(p90) },
  ];
}

export function formatCategoryLeverSummary(levers: FinancialLeverRecommendation[]): string[] {
  return levers.slice(0, 3).map((lever) => {
    const sign = lever.deltaProfitInr >= 0 ? "+" : "";
    return `${lever.title}: ${sign}${formatInr(lever.deltaProfitInr)} monthly impact (projected ${formatInr(lever.projectedMonthlyProfit)}).`;
  });
}
