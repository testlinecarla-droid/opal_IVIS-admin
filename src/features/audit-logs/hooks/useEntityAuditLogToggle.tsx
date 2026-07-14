"use client";

import { useState } from 'react';
import { LogButton } from '@/components/ui/LogButton';
import { EntityAuditLogTable } from '@/features/audit-logs/components/EntityAuditLogTable';

/**
 * Toggle state + Log toolbar button for list pages that can switch to
 * entity-scoped audit logs. Visible to every authenticated user.
 */
export function useEntityAuditLogToggle() {
  const [showLogs, setShowLogs] = useState(false);
  return {
    showLogs,
    openLogs: () => setShowLogs(true),
    closeLogs: () => setShowLogs(false),
  };
}

export function AuditLogToolbarButton({
  onClick,
}: {
  onClick: () => void;
}) {
  return <LogButton onClick={onClick} />;
}

export function EntityAuditLogView({
  entityType,
  onBack,
}: {
  entityType: string;
  onBack: () => void;
}) {
  return <EntityAuditLogTable entityType={entityType} onBack={onBack} />;
}
