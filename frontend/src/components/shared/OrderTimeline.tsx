import { getOrderTimelineIndex, ORDER_TIMELINE_STATUSES } from '@/lib/order-ui';
import { STATUS_LABELS, type Order, type OrderStatus } from '@/types';

type OrderTimelineProps = {
  order: Pick<Order, 'status' | 'tracking_number' | 'carrier' | 'transfer_slip_uploaded_at' | 'paid_at' | 'updated_at'>;
  compact?: boolean;
};

const STEP_ICON: Record<OrderStatus, string> = {
  pending_payment: 'fa-wallet',
  pending_confirmation: 'fa-receipt',
  paid: 'fa-circle-check',
  confirmed: 'fa-circle-check',
  preparing: 'fa-box-open',
  shipped: 'fa-truck-fast',
  delivered: 'fa-house-circle-check',
  cancelled: 'fa-ban',
};

function getStepMeta(order: OrderTimelineProps['order'], status: OrderStatus) {
  if (status === 'pending_confirmation') return order.transfer_slip_uploaded_at;
  if (status === 'confirmed') return order.paid_at;
  if (status === 'shipped') return order.tracking_number;
  if (status === 'delivered') return order.updated_at;
  return undefined;
}

export function OrderTimeline({ order, compact = false }: OrderTimelineProps) {
  if (order.status === 'cancelled') {
    return (
      <div className="rounded-lg border border-red-400/30 bg-red-500/10 p-4 text-red-100">
        <div className="flex items-center gap-2 font-bold">
          <i className="fa-solid fa-ban"></i>
          {STATUS_LABELS.cancelled}
        </div>
      </div>
    );
  }

  const activeIndex = getOrderTimelineIndex(order.status);

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
      <h3 className="mb-4 font-bold text-light-moss">สถานะออเดอร์</h3>
      <ol className={`grid gap-3 ${compact ? 'grid-cols-2 md:grid-cols-3' : 'md:grid-cols-6'}`}>
        {ORDER_TIMELINE_STATUSES.map((status, index) => {
          const isDone = activeIndex >= index;
          const isCurrent = activeIndex === index;
          const meta = getStepMeta(order, status);

          return (
            <li key={status} className="relative">
              <div
                className={`flex h-full min-h-24 flex-col rounded-lg border p-3 ${
                  isCurrent
                    ? 'border-light-moss bg-light-moss/15 text-light-moss'
                    : isDone
                      ? 'border-green-400/30 bg-green-500/10 text-green-100'
                      : 'border-white/10 bg-black/20 text-white/45'
                }`}
              >
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full border border-current/40">
                  <i className={`fa-solid ${STEP_ICON[status]}`}></i>
                </div>
                <span className="text-sm font-bold leading-tight">{STATUS_LABELS[status]}</span>
                {meta ? <span className="mt-2 break-words text-xs opacity-70">{meta}</span> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
