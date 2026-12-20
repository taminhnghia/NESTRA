import type { TicketStatus } from '../types/saas';
import type { DemoUser, MaintenanceTicket, UnifiedDatabaseState } from '../types/domain';
import { addNotification } from './notificationService';

export interface CreateTicketInput {
  roomId: string;
  title: string;
  category: MaintenanceTicket['category'];
  priority: MaintenanceTicket['priority'];
  description: string;
  contractId?: string;
}

export function createMaintenanceTicket(
  state: UnifiedDatabaseState,
  input: CreateTicketInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; ticket: MaintenanceTicket } | { ok: false; error: string } {
  const room = state.rooms.find((r) => r.id === input.roomId);
  if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };
  const bld = state.buildings.find((b) => b.id === room.buildingId);
  if (!input.title.trim()) return { ok: false, error: 'Vui lòng nhập tiêu đề sự cố.' };

  const ticket: MaintenanceTicket = {
    id: `tkt-${Date.now()}`,
    organizationId: room.organizationId,
    roomId: room.id,
    roomCode: room.code,
    buildingName: bld?.name || '',
    contractId: input.contractId,
    reporterUserId: actor.id,
    reporterName: actor.fullName,
    title: input.title.trim(),
    category: input.category,
    priority: input.priority,
    description: input.description.trim() || 'Yêu cầu kiểm tra và hỗ trợ kỹ thuật.',
    estimatedCost: 0,
    status: 'OPEN',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let nextState: UnifiedDatabaseState = {
    ...state,
    tickets: [ticket, ...state.tickets],
    updatedAt: nowIso,
  };

  const landlordId = bld?.landlordUserId || 'usr-landlord-1';
  nextState = addNotification(
    nextState,
    {
      recipientUserId: landlordId,
      organizationId: room.organizationId,
      title: `Bảo trì mới: ${room.code}`,
      message: `${actor.fullName}: ${ticket.title}`,
      type: 'MAINTENANCE',
      linkPath: '/host',
    },
    nowIso
  );

  return { ok: true, nextState, ticket };
}

export function updateMaintenanceTicketStatus(
  state: UnifiedDatabaseState,
  ticketId: string,
  status: TicketStatus,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const target = state.tickets.find((t) => t.id === ticketId);
  if (!target) return state;

  let nextState: UnifiedDatabaseState = {
    ...state,
    tickets: state.tickets.map((t) => (t.id === ticketId ? { ...t, status, updatedAt: nowIso } : t)),
    updatedAt: nowIso,
  };

  if (target.reporterUserId && target.reporterUserId !== actor.id) {
    nextState = addNotification(
      nextState,
      {
        recipientUserId: target.reporterUserId,
        organizationId: target.organizationId,
        title: `Cập nhật bảo trì ${target.roomCode}`,
        message: `"${target.title}" chuyển sang trạng thái ${status}.`,
        type: 'MAINTENANCE',
        linkPath: '/tenant',
      },
      nowIso
    );
  }

  return nextState;
}
