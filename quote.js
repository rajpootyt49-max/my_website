import { pricing } from './config.js';

const roundTo = (n, step) => Math.round(n / step) * step;

/**
 * Estimate system size, monthly subscription and savings.
 * Input: { units?: number, bill?: number, tariff?: number, plan?: 'basic'|'smart'|'max' }
 * Either monthly units (kWh) or monthly bill (PKR) is required.
 */
export function calculateQuote(input = {}) {
  const errors = [];
  const tariff = input.tariff === undefined || input.tariff === '' ? pricing.defaultTariff : Number(input.tariff);
  if (!Number.isFinite(tariff) || tariff < 10 || tariff > 200) errors.push('Tariff must be between 10 and 200 PKR per unit.');

  let units = input.units === undefined || input.units === '' ? NaN : Number(input.units);
  const bill = input.bill === undefined || input.bill === '' ? NaN : Number(input.bill);
  if (!Number.isFinite(units) && Number.isFinite(bill)) units = bill / tariff;
  if (!Number.isFinite(units)) errors.push('Enter your monthly units or your monthly bill.');
  else if (units < 50 || units > 5000) errors.push('Monthly usage must be between 50 and 5,000 units.');

  const planKey = input.plan || 'smart';
  const plan = pricing.plans[planKey];
  if (!plan) errors.push('Unknown plan.');

  if (errors.length) return { ok: false, errors };

  const rawKw = units / pricing.unitsPerKwMonth;
  const systemKw = Math.min(pricing.maxKw, Math.max(pricing.minKw, Math.ceil(rawKw * 2) / 2));
  const solarUnits = Math.round(systemKw * pricing.unitsPerKwMonth);
  const coveredUnits = Math.min(units, solarUnits);
  const currentBill = Math.round(units * tariff);
  const remainingGridBill = Math.round((units - coveredUnits) * tariff);
  const subscription = roundTo(systemKw * plan.perKw + plan.battery, 100);
  const newTotal = subscription + remainingGridBill;
  const monthlySaving = currentBill - newTotal;

  return {
    ok: true,
    plan: { key: planKey, name: plan.name, backupHours: plan.backupHours },
    systemKw,
    panels: Math.ceil((systemKw * 1000) / 585), // 585 W panels
    monthlyUnits: Math.round(units),
    solarUnits,
    currentBill,
    subscription,
    remainingGridBill,
    newTotal,
    monthlySaving,
    yearlySaving: monthlySaving * 12,
    savingPercent: currentBill > 0 ? Math.round((monthlySaving / currentBill) * 100) : 0,
    co2KgPerYear: Math.round(coveredUnits * 12 * 0.45),
    upfront: 0,
  };
}
