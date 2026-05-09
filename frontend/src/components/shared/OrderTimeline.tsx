import { getOrderTimelineIndex, ORDER_TIMELINE_STATUSES } from '@/lib/order-ui';
import { STATUS_LABELS, type Order, type OrderStatus } from '@/types';

type OrderTimelineProps = {
  order: Pick<Order, 'status' | 'tracking_number' | 'carrier' | 'transfer_slip_uploaded_at' | 'paid_at' | 'updated_at'>;
  compact?: boolean;
};

const STEP_ICON: Partial<Record<OrderStatus, string>> = {
  pending_payment: 'fa-wallet',
  pending_confirmation: 'fa-receipt',
  paid: 'fa-circle-check',
  confirmed: 'fa-circle-check',
  preparing: 'fa-box-open',
  shipped: 'fa-truck-fast',
  cancelled: 'fa-ban',
};

function getStepMeta(order: OrderTimelineProps['order'], status: OrderStatus) {
  if (status === 'pending_confirmation') return order.transfer_slip_uploaded_at;
  if (status === 'confirmed') return order.paid_at;
  if (status === 'shipped') return order.tracking_number;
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
      <h3 className="mb-5 font-bold text-light-moss">สถานะออเดอร์</h3>
      <div className="relative px-2 pb-1 md:px-0">
        <ol className={`relative z-10 ${compact ? 'space-y-4 md:grid md:grid-cols-5 md:space-y-0' : 'space-y-4 md:grid md:grid-cols-5 md:space-y-0'}`}>
        {ORDER_TIMELINE_STATUSES.map((status, index) => {
          const isDone = activeIndex >= index;
          const isCurrent = activeIndex === index;
          const meta = getStepMeta(order, status);
          const hasNext = index < ORDER_TIMELINE_STATUSES.length - 1;

          return (
            <li key={status} className="relative md:px-2">
              {hasNext ? (
                <span
                  className={`absolute left-[1.375rem] top-11 h-[calc(100%+0.75rem)] w-0.5 rounded-full md:left-[calc(50%+1.375rem)] md:right-[calc(-50%+1.375rem)] md:top-[1.375rem] md:h-0.5 md:w-auto ${
                    activeIndex > index
                      ? 'bg-light-moss shadow-[0_0_12px_rgba(132,204,22,0.35)]'
                      : 'bg-white/15'
                  }`}
                />
              ) : null}
              <div
                className={`relative z-10 flex items-start gap-3 md:flex-col md:items-center md:text-center ${
                  isCurrent ? 'text-light-moss' : isDone ? 'text-green-100' : 'text-white/45'
                }`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 shadow-[0_0_0_5px_rgba(3,19,9,0.95)] ${
                    isCurrent
                      ? 'border-light-moss bg-light-moss/20 text-light-moss'
                      : isDone
                        ? 'border-green-400/60 bg-green-500/20 text-green-100'
                        : 'border-white/20 bg-black/40 text-white/45'
                  }`}
                >
                  <i className={`fa-solid ${STEP_ICON[status]}`}></i>
                </div>
                <div className="min-w-0 md:w-full">
                  <span className="block text-sm font-bold leading-snug">{STATUS_LABELS[status]}</span>
                  {meta ? <span className="mt-1 block break-words text-xs opacity-70">{meta}</span> : null}
                </div>
              </div>
            </li>
          );
        })}
        </ol>
      </div>
    </div>
  );
}
