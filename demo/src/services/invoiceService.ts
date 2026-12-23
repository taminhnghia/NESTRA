import type { DemoUser, Invoice, InvoiceItem, UnifiedDatabaseState } from '../types/domain';

export function generateInvoicesForPeriod(
  state: UnifiedDatabaseState,
  period: string, // MM/YYYY
  organizationId: string | 'all',
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { nextState: UnifiedDatabaseState; createdCount: number; skippedDuplicates: number } {
  const [mm, yyyy] = period.split('/');
  const dueDate = mm && yyyy ? `${yyyy}-${mm}-25` : nowIso.split('T')[0];

  const eligibleContracts = state.contracts.filter(
    (c) =>
      (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON') &&
      (organizationId === 'all' || c.organizationId === organizationId)
  );

  const createdInvoices: Invoice[] = [];
  let skippedDuplicates = 0;

  for (const contract of eligibleContracts) {
    const exists = state.invoices.some(
      (inv) => inv.contractId === contract.id && inv.period === period
    );
    if (exists) {
      skippedDuplicates += 1;
      continue;
    }

    const room = state.rooms.find((r) => r.id === contract.roomId);
    if (!room) continue;

    const elecUsage = Math.max(0, room.currElectricityReading - room.prevElectricityReading);
    const elecAmount = room.electricityMode === 'INCLUDED' ? 0 : elecUsage * (room.electricityRate || 3500);
    const waterAmount = room.waterMode === 'INCLUDED' ? 0 : room.waterMode === 'STATE_RATE' ? 60000 : room.waterRate;
    const netAmount = room.internetMode === 'FLAT' ? room.internetFee : 0;
    const otherFee = room.garbageFee + room.managementFee;
    const totalAmount = contract.monthlyRent + elecAmount + waterAmount + netAmount + otherFee;

    const invId = `inv-${contract.id}-${period.replace('/', '')}`;
    const items: InvoiceItem[] = [
      { id: `${invId}-rent`, label: 'Tiền thuê phòng', category: 'RENT', quantity: 1, unitPrice: contract.monthlyRent, amount: contract.monthlyRent },
      { id: `${invId}-elec`, label: `Tiền điện (${elecUsage} kWh)`, category: 'ELECTRICITY', quantity: elecUsage, unitPrice: room.electricityRate, amount: elecAmount },
      { id: `${invId}-water`, label: 'Tiền nước', category: 'WATER', quantity: 1, unitPrice: waterAmount, amount: waterAmount },
      { id: `${invId}-net`, label: 'Internet / Wifi', category: 'INTERNET', quantity: 1, unitPrice: netAmount, amount: netAmount },
      ...(otherFee > 0
        ? [{ id: `${invId}-srv`, label: 'Phí rác & quản lý', category: 'SERVICE' as const, quantity: 1, unitPrice: otherFee, amount: otherFee }]
        : []),
    ];

    createdInvoices.push({
      id: invId,
      organizationId: contract.organizationId,
      contractId: contract.id,
      roomId: room.id,
      tenantProfileId: contract.tenantProfileId,
      period,
      roomCode: contract.roomCode,
      buildingName: contract.buildingName,
      tenantName: contract.tenantName,
      items,
      rentAmount: contract.monthlyRent,
      electricityAmount: elecAmount,
      waterAmount,
      internetAmount: netAmount,
      otherFee,
      totalAmount,
      paidAmount: 0,
      overpaidAmount: 0,
      dueDate,
      status: 'ISSUED',
      issuedAt: nowIso,
      isFrozen: true,
    });
  }

  const nextState: UnifiedDatabaseState = {
    ...state,
    invoices: [...createdInvoices, ...state.invoices],
    auditLogs:
      createdInvoices.length > 0
        ? [
            {
              id: `aud-invgen-${Date.now()}`,
              actorUserId: actor.id,
              actorName: actor.fullName,
              action: 'INVOICES_BULK_GENERATED',
              entityType: 'INVOICE',
              entityId: period,
              summary: `Tạo ${createdInvoices.length} hóa đơn kỳ ${period} (bỏ qua ${skippedDuplicates} trùng lặp).`,
              createdAt: nowIso,
            },
            ...state.auditLogs,
          ]
        : state.auditLogs,
    updatedAt: nowIso,
  };

  return {
    nextState,
    createdCount: createdInvoices.length,
    skippedDuplicates,
  };
}
