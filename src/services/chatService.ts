import type {
  ChatCardAttachment,
  ChatMessage,
  Conversation,
  DemoUser,
  UnifiedDatabaseState,
} from '../types/domain';

export function canAccessConversation(conv: Conversation, user: DemoUser): boolean {
  if (user.role === 'admin' || user.role === 'super_admin') return true;
  return conv.participantUserIds.includes(user.id);
}

export function getOrCreateConversation(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: {
    otherUserId: string;
    otherUserName?: string;
    otherUserRole?: string;
    listingId?: string;
    roomId?: string;
    requestId?: string;
    offerId?: string;
    roommateProfileId?: string;
    subject: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; conversation: Conversation } | { ok: false; error: string } {
  if (input.otherUserId === user.id) {
    return { ok: false, error: 'Bạn không thể tự tạo hội thoại với chính mình.' };
  }
  const list = state.conversations || [];
  const existing = list.find(
    (c) =>
      c.participantUserIds.includes(user.id) &&
      c.participantUserIds.includes(input.otherUserId) &&
      (input.listingId ? c.listingId === input.listingId : true) &&
      (input.offerId ? c.offerId === input.offerId : true) &&
      (input.requestId ? c.requestId === input.requestId : true)
  );
  if (existing) {
    return { ok: true, nextState: state, conversation: existing };
  }

  const targetUser = state.users.find((u) => u.id === input.otherUserId);
  const conv: Conversation = {
    id: `conv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    listingId: input.listingId,
    roomId: input.roomId,
    requestId: input.requestId,
    offerId: input.offerId,
    roommateProfileId: input.roommateProfileId,
    subject: input.subject.trim() || 'Trao đổi thuê phòng',
    participantUserIds: [user.id, input.otherUserId],
    participantNames: {
      [user.id]: user.fullName,
      [input.otherUserId]: input.otherUserName || targetUser?.fullName || input.otherUserId,
    },
    participantRoles: {
      [user.id]: user.role,
      [input.otherUserId]: input.otherUserRole || targetUser?.role || 'landlord',
    },
    unreadByUserId: { [user.id]: 0, [input.otherUserId]: 0 },
    archivedByUserIds: [],
    blockedByUserIds: [],
    reportedCount: 0,
    lastMessageText: '',
    lastMessageAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    conversation: conv,
    nextState: {
      ...state,
      conversations: [conv, ...list],
      updatedAt: nowIso,
    },
  };
}

export function sendChatMessage(
  state: UnifiedDatabaseState,
  user: DemoUser,
  conversationId: string,
  text: string,
  card?: ChatCardAttachment,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; message: ChatMessage } | { ok: false; error: string } {
  const conv = (state.conversations || []).find((c) => c.id === conversationId);
  if (!conv) return { ok: false, error: 'Không tìm thấy hội thoại.' };
  if (!canAccessConversation(conv, user)) {
    return { ok: false, error: 'Bạn không có quyền gửi tin nhắn trong hội thoại này.' };
  }
  if (conv.blockedByUserIds.length > 0) {
    return { ok: false, error: 'Hội thoại đang bị chặn — không thể gửi thêm tin nhắn.' };
  }
  const cleanText = text.trim();
  if (!cleanText && !card) {
    return { ok: false, error: 'Vui lòng nhập nội dung tin nhắn hoặc đính kèm thẻ thông tin.' };
  }

  const message: ChatMessage = {
    id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    conversationId,
    senderUserId: user.id,
    senderName: user.fullName,
    senderRole: user.role,
    text: cleanText || (card ? `[Thẻ ${card.kind}] ${card.title}` : ''),
    card,
    readByUserIds: [user.id],
    createdAt: nowIso,
  };

  const nextUnread = { ...conv.unreadByUserId };
  for (const pid of conv.participantUserIds) {
    if (pid === user.id) nextUnread[pid] = 0;
    else nextUnread[pid] = (nextUnread[pid] || 0) + 1;
  }

  return {
    ok: true,
    message,
    nextState: {
      ...state,
      chatMessages: [...(state.chatMessages || []), message],
      conversations: (state.conversations || []).map((c) =>
        c.id === conversationId
          ? {
              ...c,
              unreadByUserId: nextUnread,
              lastMessageText: message.text,
              lastMessageAt: nowIso,
              updatedAt: nowIso,
            }
          : c
      ),
      updatedAt: nowIso,
    },
  };
}

export function markConversationRead(
  state: UnifiedDatabaseState,
  user: DemoUser,
  conversationId: string
): UnifiedDatabaseState {
  const conv = (state.conversations || []).find((c) => c.id === conversationId);
  if (!conv || !canAccessConversation(conv, user)) return state;
  return {
    ...state,
    conversations: (state.conversations || []).map((c) =>
      c.id === conversationId
        ? { ...c, unreadByUserId: { ...c.unreadByUserId, [user.id]: 0 } }
        : c
    ),
    chatMessages: (state.chatMessages || []).map((m) =>
      m.conversationId === conversationId && !m.readByUserIds.includes(user.id)
        ? { ...m, readByUserIds: [...m.readByUserIds, user.id] }
        : m
    ),
  };
}

export function toggleArchiveConversation(
  state: UnifiedDatabaseState,
  user: DemoUser,
  conversationId: string
): UnifiedDatabaseState {
  return {
    ...state,
    conversations: (state.conversations || []).map((c) => {
      if (c.id !== conversationId || !canAccessConversation(c, user)) return c;
      const archived = c.archivedByUserIds.includes(user.id)
        ? c.archivedByUserIds.filter((id) => id !== user.id)
        : [...c.archivedByUserIds, user.id];
      return { ...c, archivedByUserIds: archived };
    }),
  };
}

export function blockConversation(
  state: UnifiedDatabaseState,
  user: DemoUser,
  conversationId: string
): UnifiedDatabaseState {
  return {
    ...state,
    conversations: (state.conversations || []).map((c) =>
      c.id === conversationId &&
      canAccessConversation(c, user) &&
      !c.blockedByUserIds.includes(user.id)
        ? { ...c, blockedByUserIds: [...c.blockedByUserIds, user.id] }
        : c
    ),
  };
}

export function reportConversation(
  state: UnifiedDatabaseState,
  user: DemoUser,
  conversationId: string
): UnifiedDatabaseState {
  return {
    ...state,
    conversations: (state.conversations || []).map((c) =>
      c.id === conversationId && canAccessConversation(c, user)
        ? { ...c, reportedCount: c.reportedCount + 1 }
        : c
    ),
  };
}
