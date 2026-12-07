import { toast } from 'sonner';
import { useEffect, useMemo, useState } from 'react';

import { PERMISSIONS } from '@/constants/permissions';
import { PermissionGate } from '@/components/PermissionGate';

import type { ColumnDef } from '@/types/ui.interfaces';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';

import { useIntake } from '@/features/intake/IntakeContext';
import type { PaymentTransactionListItem } from '@/features/payments/types';
import { customerTransactionService } from '@/features/customers/api/customers.api';
import { emptyPaymentForm, type PaymentFormState } from '@/features/payments/types';
import { usePaymentTransactions } from '@/features/payments/hooks/usePaymentTransactions';
import { PaymentTransactionDrawer } from '@/features/payments/components/PaymentsDrawer';

import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CreateButton } from '@/components/ui/CreateButton';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const PaymentsPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [showNewDrawer, setShowNewDrawer] = useState(false);
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(emptyPaymentForm);

  const intake = useIntake();
  const { centres, lines, cameras, adminPcs, paymentModes } = useMasterLookups({
    include: MASTER_LOOKUP_PRESETS.payments,
  });

  const paymentsApi = usePaymentTransactions();

  const columns = useMemo<ColumnDef<PaymentTransactionListItem>[]>(() => [
    {
      id: 'displayId',
      header: 'Payment ID',
      accessorKey: 'displayId',
      cell: ({ value }) => <span className="font-semibold text-gray-900 underline">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'customer',
      header: 'Customer',
      accessorKey: 'customer',
      cell: ({ value }) => <span className="text-gray-900 font-semibold">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'vehicle',
      header: 'Plate Number',
      accessorKey: 'vehicle',
      cell: ({ value }) => <span className="text-gray-900 font-semibold">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'jobDisplayId',
      header: 'Job ID',
      accessorKey: 'jobDisplayId',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'total',
      header: 'Total',
      accessorKey: 'total',
      cell: ({ value }) => <span className="text-gray-900 font-semibold">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'mode',
      header: 'Mode',
      accessorKey: 'mode',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'type',
      header: 'Type',
      accessorKey: 'type',
      cell: ({ value }) => <StatusBadge status={String(value)} />,
      enableSorting: true,
    },
  ], []);

  const [centreId, setCentreId] = useState('');
  const [lineId, setLineId] = useState('');
  const [adminPcId, setAdminPcId] = useState('');
  const [cameraId, setCameraId] = useState('');

  const paymentModeOptions = useMemo(() => paymentModes.map((m) => m.name), [paymentModes]);

  useEffect(() => {
    if (centres.length && !centreId) setCentreId(centres[0].id);
    if (lines.length && !lineId) setLineId(lines[0].id);
    if (adminPcs.length && !adminPcId) setAdminPcId(adminPcs[0].id);
    if (cameras.length && !cameraId) setCameraId(cameras[0].id);
  }, [centres, lines, adminPcs, cameras, centreId, lineId, adminPcId, cameraId]);

  const updatePaymentForm = <K extends keyof PaymentFormState>(key: K, value: PaymentFormState[K]) => {
    setPaymentForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleOpenDrawer = () => {
    setPaymentForm({
      ...emptyPaymentForm(),
      paymentMode: paymentModeOptions[0] ?? 'Cash',
    });
    setShowNewDrawer(true);
  };

  const handleDrawerOpenChange = (open: boolean) => {
    setShowNewDrawer(open);
    if (!open) {
      setPaymentForm(emptyPaymentForm());
    }
  };

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();

    const customerName = paymentForm.customerName.trim();
    const vehicleNumber = paymentForm.vehicleNumber.trim();

    if (!customerName || !vehicleNumber) {
      toast.error('Customer name and plate number are required');
      return;
    }

    let customerId = paymentForm.customerId;
    let vehicleRecordId = paymentForm.vehicleRecordId;

    if (!customerId || !vehicleRecordId) {
      try {
        const customer = await customerTransactionService.create({
          owner_name: customerName,
          owner_phone_number: intake.customerPhone || '00000000',
          plate_number: vehicleNumber,
        });
        customerId = customer.id;
        vehicleRecordId = customer.vehicle_record_id ?? undefined;
        if (!vehicleRecordId) {
          toast.error('Could not link vehicle to customer');
          return;
        }
      } catch {
        toast.error('Failed to create customer and vehicle');
        return;
      }
    }

    const isFoc = paymentForm.paymentType === 'FOC';
    const grandTotal = isFoc ? 0 : parseFloat(paymentForm.amount) || 0;

    if (!isFoc && grandTotal <= 0) {
      toast.error('Enter a valid amount for paid transactions');
      return;
    }

    const selectedMode = paymentModes.find((m) => m.name === paymentForm.paymentMode);
    const hasJobId = !!paymentForm.jobId.trim();

    const created = await paymentsApi.createPayment({
      customer_id: customerId,
      vehicle_record_id: vehicleRecordId,
      appointment_id: intake.appointmentId,
      anpr_capture_id: intake.anprCaptureId,
      centre_id: centreId || undefined,
      line_id: lineId || undefined,
      admin_pc_id: adminPcId || undefined,
      camera_id: cameraId || undefined,
      payment_type_id: isFoc ? undefined : selectedMode?.id,
      grand_total: grandTotal,
      pay_date: new Date().toISOString(),
      auto_create_job: !hasJobId,
      job_source: 'Booked',
      job_id: hasJobId ? paymentForm.jobId.trim() : undefined,
    });

    if (created) {
      intake.setFromPayment(created);
      handleDrawerOpenChange(false);
      toast.success(created.job_id ? 'Payment recorded — job created' : 'Payment recorded');
    } else if (shouldShowApiErrorToast(paymentsApi.error)) {
      toast.error(paymentsApi.error!);
    }
  };

  const filteredPayments = paymentsApi.items;

  return (
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView entityType="Payments" onBack={closeLogs} />
      ) : (
        <DataTable
          loading={paymentsApi.isLoading}
          data={filteredPayments}
          columns={columns}
          showControls={true}
          showPagination={true}
          serverSidePagination={true}
          totalRows={paymentsApi.total}
          totalPages={paymentsApi.totalPages}
          currentPage={paymentsApi.page}
          onPageChange={paymentsApi.setPage}
          pageSize={paymentsApi.pageSize}
          onPageSizeChange={paymentsApi.setPageSize}
          sortValue={paymentsApi.sort}
          onSortChange={paymentsApi.setSort}
          searchValue={paymentsApi.searchQuery}
          onSearchChange={(val) => {
            paymentsApi.setSearchQuery(val);
            paymentsApi.setPage(1);
          }}
          showColumnVisibility={false}
          searchPlaceholder="Search By"
          animatedSearchHints={['Customer', 'Vehicle', 'Payment ID', 'Mode', 'Type']}
          rightElement={
            <div className="flex items-center gap-2">
              <AuditLogToolbarButton onClick={openLogs} />
              <PermissionGate permission={PERMISSIONS.PAYMENTS_CREATE}>
                <CreateButton label="New Payment" onClick={handleOpenDrawer} />
              </PermissionGate>
            </div>
          }
        />
      )}
      <PaymentTransactionDrawer
        open={showNewDrawer}
        onOpenChange={handleDrawerOpenChange}
        onSubmit={handleCreatePayment}
        form={paymentForm}
        onFormChange={updatePaymentForm}
        paymentModeOptions={paymentModeOptions}
        isSubmitting={paymentsApi.isSubmitting}
      />
    </div>
  );
};

export default PaymentsPage;
