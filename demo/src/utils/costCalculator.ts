import type { RentalListing } from '../types/rental';
import {
  adaptLegacyListingToRoom,
  calculateRoomTrueCost,
  type CostLineItem,
  type TrueCostInput,
  type TrueCostResult,
} from '../services/costCalculatorService';

export type { CostLineItem, TrueCostInput, TrueCostResult };

/**
 * Backward-compatible adapter that delegates ALL cost calculations
 * to the single canonical business formula in `costCalculatorService.ts`.
 * Ensures identical output across every screen for the same inputs.
 */
export function calculateTrueCost(
  listing: RentalListing,
  input: TrueCostInput
): TrueCostResult {
  const adaptedRoom = adaptLegacyListingToRoom(listing);
  return calculateRoomTrueCost(adaptedRoom, {
    ...input,
    hasAC: true,
    vehicles: input.motorbikes,
  });
}
