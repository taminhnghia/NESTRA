import type { NestraProSyncAdapter } from '../types/v14';

/**
 * Isolated integration boundary between NESTRA Marketplace and NESTRA Pro.
 * Marketplace operates 100% independently when NESTRA Pro is not connected.
 */
export const demoNestraProSyncAdapter: NestraProSyncAdapter = {
  providerName: 'NESTRA Pro Sync Bridge (Not Connected)',
  isConnected: false,
  async pullAvailabilityUpdates() {
    return [];
  },
  async pushListingLink() {
    return {
      ok: false,
      error: 'NESTRA Pro chưa được kết nối trong chế độ Demo. Danh sách phòng vẫn đồng bộ nội bộ bình thường.',
    };
  },
};
