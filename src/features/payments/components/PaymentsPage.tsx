
import React, { useEffect, useMemo, useState } from 'react';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { toast } from 'sonner';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { PaymentTransactionDrawer } from '@/features/payments/components/PaymentTransactionDrawer';
import { customerTransactionService } from '@/features/customers/api/customers.api';
import { usePaymentTransactions } from '@/features/payments/hooks/usePaymentTransactions';
import type { PaymentTransactionListItem } from '@/features/payments/types';
import { emptyPaymentForm, type PaymentFormState } from '@/features/payments/types';
import { useIntake } from '@/features/intake/IntakeContext';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';
import { computePaymentAmounts } from '@/features/payments/paymentAmounts';
import { DataTable } from '@/components/ui/DataTable';
import type { ColumnDef } from '@/types/ui.interfaces';
import { StatusBadge } from '@/components/ui/StatusBadge';

const PaymentsPage: React.FC = () => {
  const [showNewDrawer, setShowNewDrawer] = useState(false);
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(emptyPaymentForm);
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({
    mode: [],
    type: [],
  });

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
      header: 'Vehicle',
      accessorKey: 'vehicle',
      cell: ({ value }) => <span className="text-gray-900 font-semibold">{value}</span>,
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

  const paymentModeOptions = useMemo(
    () => paymentModes.map((m) => m.name),
    [paymentModes],
  );

  useEffect(() => {
    if (centres.length && !centreId) setCentreId(centres[0].id);
    if (lines.length && !lineId) setLineId(lines[0].id);
    if (adminPcs.length && !adminPcId) setAdminPcId(adminPcs[0].id);
    if (cameras.length && !cameraId) setCameraId(cameras[0].id);
  }, [centres, lines, adminPcs, cameras, centreId, lineId, adminPcId, cameraId]);

  const updatePaymentForm = <K extends keyof PaymentFormState>(
    key: K,
    value: PaymentFormState[K],
  ) => {
    setPaymentForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleOpenDrawer = () => {
    setPaymentForm({
      ...emptyPaymentForm(),
      customerName: intake.customerName ?? '',
      vehicleNumber: intake.plateNumber ?? '',
      paymentMode: paymentModeOptions[0] ?? 'Cash',
      customerId: intake.customerId ?? undefined,
      vehicleRecordId: intake.vehicleRecordId ?? undefined,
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
      toast.error('Customer name and vehicle number are required');
      return;
    }

    let customerId = paymentForm.customerId || intake.customerId;
    let vehicleRecordId = paymentForm.vehicleRecordId || intake.vehicleRecordId;

    if (!customerId || !vehicleRecordId) {
      try {
        const customer = await customerTransactionService.create({
          name: customerName,
          phone: intake.customerPhone || '00000000',
          plate_number: vehicleNumber,
        });
        customerId = customer.id;
        vehicleRecordId = customer.primary_vehicle_record_id ?? undefined;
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

    const { charges, vat } = isFoc ? { charges: 0, vat: 0 } : computePaymentAmounts(grandTotal);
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
      payment_type: paymentForm.paymentMode,
      status: 'Paid',
      charges,
      vat,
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

  const filteredPayments = paymentsApi.items.filter((p) => {
    const modeFilter = activeFilters.mode as string[] | undefined;
    const typeFilter = activeFilters.type as string[] | undefined;
    if (modeFilter?.length && !modeFilter.includes(p.mode)) return false;
    if (typeFilter?.length && !typeFilter.includes(p.type)) return false;
    return true;
  });

  return (
    <div className="w-full flex flex-col relative">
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
        searchValue={paymentsApi.searchQuery}
        onSearchChange={(val) => {
          paymentsApi.setSearchQuery(val);
          paymentsApi.setPage(1);
        }}
        showColumnVisibility={false}
        searchPlaceholder="Search By"
        animatedSearchHints={['Customer', 'Vehicle', 'Transaction ID']}
        /* filterElement={
          <FilterDropdown
            align="right"
            fields={[
              {
                id: 'mode',
                label: 'Payment Mode',
                type: 'select',
                selectType: 'single',
                options: [
                  { label: 'Cash', value: 'Cash' },
                  { label: 'Card', value: 'Card' },
                  { label: 'UPI', value: 'UPI' },
                  { label: 'External API', value: 'External API' },
                ],
                value: activeFilters.mode,
              },
              {
                id: 'type',
                label: 'Payment Type',
                type: 'select',
                selectType: 'multiple',
                options: [
                  { label: 'Paid', value: 'Paid' },
                  { label: 'FOC', value: 'FOC' },
                  { label: 'Pending', value: 'Pending' },
                  { label: 'Cancelled', value: 'Cancelled' },
                ],
                value: activeFilters.type,
              },
            ]}
            onChange={(updated) => {
              setActiveFilters(updated);
              paymentsApi.setPage(1);
            }}
          />
        } */
        rightElement={
          <PermissionGate permission={PERMISSIONS.PAYMENTS_CREATE}>
            <button
              onClick={handleOpenDrawer}
              type="button"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#101828] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5H4.5" />
              </svg>
              <span>New Payment</span>
            </button>
          </PermissionGate>
        }
      />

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
