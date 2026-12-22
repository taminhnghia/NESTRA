import type { MarketplaceListingView, UnifiedDatabaseState, UserCollection } from '../types/domain';
import { authorizeEntityAction } from './permissionMatrixService';

export const DEFAULT_USER_COLLECTION_NAMES = [
  'Phòng yêu thích',
  'Dự định đi xem',
  'Gần trường',
  'Gần công ty',
  'Đang cân nhắc',
];

export function ensureDefaultUserCollections(
  state: UnifiedDatabaseState,
  userId: string,
  nowIso: string = new Date().toISOString()
): UserCollection[] {
  const existing = (state.userCollections || []).filter((c) => c.userId === userId);
  if (existing.length > 0) return state.userCollections || [];

  const created: UserCollection[] = DEFAULT_USER_COLLECTION_NAMES.map((name, idx) => ({
    id: `ucol-${userId}-${idx + 1}`,
    userId,
    name,
    isDefault: idx === 0,
    items:
      idx === 0
        ? state.savedListingIds.map((listingId) => {
            const l = state.listings.find((x) => x.id === listingId);
            const lu = state.listingUnits.find((x) => x.listingId === listingId);
            const r = lu ? state.rooms.find((x) => x.id === lu.roomId) : undefined;
            return {
              listingId,
              note: '',
              addedAt: nowIso,
              savedPrice: r?.baseRent || 0,
              savedStatus: r?.status || 'AVAILABLE',
            };
          }).filter((item) => Boolean(item.listingId && state.listings.some((x) => x.id === item.listingId)))
        : [],
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  return [...(state.userCollections || []), ...created];
}

export function getUserCollections(state: UnifiedDatabaseState, userId: string): UserCollection[] {
  return (state.userCollections || []).filter((c) => c.userId === userId);
}

export function createUserCollection(
  state: UnifiedDatabaseState,
  userId: string,
  name: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; collection: UserCollection } | { ok: false; error: string } {
  const clean = name.trim();
  if (!clean) return { ok: false, error: 'Vui lòng nhập tên danh sách.' };
  const all = ensureDefaultUserCollections(state, userId, nowIso);
  if (all.some((c) => c.userId === userId && c.name.toLowerCase() === clean.toLowerCase())) {
    return { ok: false, error: 'Tên danh sách này đã tồn tại.' };
  }
  const collection: UserCollection = {
    id: `ucol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    name: clean,
    items: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return {
    ok: true,
    collection,
    nextState: { ...state, userCollections: [...all, collection], updatedAt: nowIso },
  };
}

export function renameUserCollection(
  state: UnifiedDatabaseState,
  userId: string,
  collectionId: string,
  newName: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const clean = newName.trim();
  if (!clean) return { ok: false, error: 'Tên danh sách không được để trống.' };
  const target = (state.userCollections || []).find((c) => c.id === collectionId);
  if (!target) return { ok: false, error: 'Không tìm thấy danh sách của bạn.' };
  const auth = authorizeEntityAction(
    { userId, role: 'seeker', organizationIds: [] },
    'UPDATE',
    { entityType: 'FAVORITE', ownerUserId: target.userId }
  );
  if (!auth.allowed) return { ok: false, error: 'Bạn không có quyền đổi tên danh sách này.' };
  return {
    ok: true,
    nextState: {
      ...state,
      userCollections: (state.userCollections || []).map((c) =>
        c.id === collectionId ? { ...c, name: clean, updatedAt: nowIso } : c
      ),
      updatedAt: nowIso,
    },
  };
}

export function deleteUserCollection(
  state: UnifiedDatabaseState,
  userId: string,
  collectionId: string
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const target = (state.userCollections || []).find((c) => c.id === collectionId);
  if (!target) return { ok: false, error: 'Không tìm thấy danh sách.' };
  const auth = authorizeEntityAction(
    { userId, role: 'seeker', organizationIds: [] },
    'DELETE',
    { entityType: 'FAVORITE', ownerUserId: target.userId }
  );
  if (!auth.allowed) return { ok: false, error: 'Bạn không có quyền xóa danh sách này.' };
  if (target.isDefault) return { ok: false, error: 'Không thể xóa danh sách mặc định.' };
  return {
    ok: true,
    nextState: {
      ...state,
      userCollections: (state.userCollections || []).filter((c) => c.id !== collectionId),
    },
  };
}

export function addOrUpdateItemInCollection(
  state: UnifiedDatabaseState,
  userId: string,
  collectionId: string,
  listing: MarketplaceListingView,
  note = '',
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const all = ensureDefaultUserCollections(state, userId, nowIso);
  const updated = all.map((c) => {
    if (c.id !== collectionId || c.userId !== userId) return c;
    const exists = c.items.some((i) => i.listingId === listing.id);
    return {
      ...c,
      items: exists
        ? c.items.map((i) => (i.listingId === listing.id ? { ...i, note } : i))
        : [
            {
              listingId: listing.id,
              note,
              addedAt: nowIso,
              savedPrice: listing.price,
              savedStatus: listing.roomStatus,
            },
            ...c.items,
          ],
      updatedAt: nowIso,
    };
  });
  const savedListingIds = state.savedListingIds.includes(listing.id)
    ? state.savedListingIds
    : [listing.id, ...state.savedListingIds];
  return { ...state, userCollections: updated, savedListingIds, updatedAt: nowIso };
}

export function moveItemBetweenCollections(
  state: UnifiedDatabaseState,
  userId: string,
  listingId: string,
  fromCollectionId: string,
  toCollectionId: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const all = state.userCollections || [];
  const from = all.find((c) => c.id === fromCollectionId && c.userId === userId);
  const to = all.find((c) => c.id === toCollectionId && c.userId === userId);
  if (!from || !to) return state;
  const item = from.items.find((i) => i.listingId === listingId);
  if (!item) return state;

  return {
    ...state,
    userCollections: all.map((c) => {
      if (c.id === fromCollectionId) {
        return { ...c, items: c.items.filter((i) => i.listingId !== listingId), updatedAt: nowIso };
      }
      if (c.id === toCollectionId) {
        const exists = c.items.some((i) => i.listingId === listingId);
        return {
          ...c,
          items: exists ? c.items : [item, ...c.items],
          updatedAt: nowIso,
        };
      }
      return c;
    }),
    updatedAt: nowIso,
  };
}

export function removeItemFromCollection(
  state: UnifiedDatabaseState,
  userId: string,
  collectionId: string,
  listingId: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  return {
    ...state,
    userCollections: (state.userCollections || []).map((c) =>
      c.id === collectionId && c.userId === userId
        ? { ...c, items: c.items.filter((i) => i.listingId !== listingId), updatedAt: nowIso }
        : c
    ),
    updatedAt: nowIso,
  };
}

// ==================================================
// V2.3 UNIVERSAL FAVORITES
// ==================================================
import type { UniversalFavoriteItem, UniversalFavoriteType } from '../types/domain';

function buildFavoriteKey(
  favoriteType: UniversalFavoriteType,
  targetId: string,
  roomId?: string,
  bedId?: string
): string {
  return `${favoriteType}:${targetId}:${roomId || ''}:${bedId || ''}`;
}

export function getUniversalFavorites(
  state: UnifiedDatabaseState,
  userId: string,
  filterType?: UniversalFavoriteType
): UniversalFavoriteItem[] {
  return (state.universalFavorites || []).filter(
    (f) => f.userId === userId && (!filterType || f.favoriteType === filterType)
  );
}

export function addUniversalFavorite(
  state: UnifiedDatabaseState,
  userId: string,
  input: {
    favoriteType: UniversalFavoriteType;
    targetId: string;
    listingId?: string;
    buildingId?: string;
    roomId?: string;
    bedId?: string;
    providerId?: string;
    label: string;
    collectionId?: string;
    note?: string;
    priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  },
  nowIso: string = new Date().toISOString()
):
  | { ok: true; nextState: UnifiedDatabaseState; item: UniversalFavoriteItem; duplicated: boolean }
  | { ok: false; error: string } {
  if (!input.targetId) {
    return { ok: false, error: 'Thiếu mã đối tượng cần lưu.' };
  }
  if (input.favoriteType === 'ROOM_FAVORITE' && !input.roomId) {
    return { ok: false, error: 'Vui lòng chọn đúng phòng cụ thể khi lưu yêu thích theo phòng.' };
  }
  if (input.favoriteType === 'BED_FAVORITE' && (!input.roomId || !input.bedId)) {
    return { ok: false, error: 'Vui lòng chọn đúng phòng và giường cụ thể.' };
  }

  // Strictly validate explicit room belongs to state without substituting another room
  let savedPrice: number | undefined;
  let savedStatus: UniversalFavoriteItem['savedStatus'];
  if (input.roomId) {
    const room = state.rooms.find((r) => r.id === input.roomId);
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng đã chọn. Hệ thống không tự động đổi sang phòng khác.' };
    }
    savedPrice = room.baseRent;
    savedStatus = room.status;
  } else if (input.listingId) {
    const listing = state.listings.find((l) => l.id === input.listingId);
    if (!listing) return { ok: false, error: 'Không tìm thấy tin đăng đã chọn.' };
  }

  const list = state.universalFavorites || [];
  const targetKey = buildFavoriteKey(input.favoriteType, input.targetId, input.roomId, input.bedId);
  const existing = list.find(
    (f) =>
      f.userId === userId &&
      buildFavoriteKey(f.favoriteType, f.targetId, f.roomId, f.bedId) === targetKey
  );
  if (existing) {
    return { ok: true, nextState: state, item: existing, duplicated: true };
  }

  const item: UniversalFavoriteItem = {
    id: `ufav-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    favoriteType: input.favoriteType,
    targetId: input.targetId,
    listingId: input.listingId,
    buildingId: input.buildingId,
    roomId: input.roomId,
    bedId: input.bedId,
    providerId: input.providerId,
    label: input.label.trim() || input.targetId,
    collectionId: input.collectionId,
    note: (input.note || '').trim(),
    priority: input.priority || 'MEDIUM',
    savedPrice,
    savedStatus,
    addedAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    item,
    duplicated: false,
    nextState: {
      ...state,
      universalFavorites: [item, ...list],
      updatedAt: nowIso,
    },
  };
}

export function updateUniversalFavorite(
  state: UnifiedDatabaseState,
  userId: string,
  favoriteId: string,
  patch: Partial<Pick<UniversalFavoriteItem, 'note' | 'priority' | 'collectionId'>>,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  return {
    ...state,
    universalFavorites: (state.universalFavorites || []).map((f) =>
      f.id === favoriteId && f.userId === userId
        ? { ...f, ...patch, updatedAt: nowIso }
        : f
    ),
    updatedAt: nowIso,
  };
}

export function removeUniversalFavorite(
  state: UnifiedDatabaseState,
  userId: string,
  favoriteId: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  return {
    ...state,
    universalFavorites: (state.universalFavorites || []).filter(
      (f) => !(f.id === favoriteId && f.userId === userId)
    ),
    updatedAt: nowIso,
  };
}

export function getUniversalFavoriteDelta(
  state: UnifiedDatabaseState,
  fav: UniversalFavoriteItem
): { priceChanged: boolean; priceDelta: number; statusChanged: boolean; currentStatus?: string; currentPrice?: number } {
  if (!fav.roomId) {
    return { priceChanged: false, priceDelta: 0, statusChanged: false };
  }
  const room = state.rooms.find((r) => r.id === fav.roomId);
  if (!room) {
    return { priceChanged: false, priceDelta: 0, statusChanged: fav.savedStatus !== undefined, currentStatus: 'REMOVED' };
  }
  const priceDelta = fav.savedPrice !== undefined ? room.baseRent - fav.savedPrice : 0;
  return {
    priceChanged: fav.savedPrice !== undefined && room.baseRent !== fav.savedPrice,
    priceDelta,
    statusChanged: fav.savedStatus !== undefined && room.status !== fav.savedStatus,
    currentStatus: room.status,
    currentPrice: room.baseRent,
  };
}

