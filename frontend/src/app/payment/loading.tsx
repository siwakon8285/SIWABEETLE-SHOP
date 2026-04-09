const shimmerBg = 'linear-gradient(90deg, rgba(255,255,255,0.06) 25%, rgba(255,255,255,0.12) 50%, rgba(255,255,255,0.06) 75%)';
const shimmerBgAlt = 'linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 75%)';
const shimmerBgGreen = 'linear-gradient(90deg, rgba(139,195,74,0.15) 25%, rgba(139,195,74,0.25) 50%, rgba(139,195,74,0.15) 75%)';

export default function PaymentLoading() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-5">
      <div className="glass max-w-[450px] w-full p-[35px]">
        {/* Title skeleton */}
        <div className="text-center mb-[25px]">
          <div className="w-[260px] h-7 mx-auto rounded-lg animate-shimmer"
            style={{ background: shimmerBg, backgroundSize: '200% 100%' }} />
        </div>

        {/* Order summary skeleton */}
        <div className="bg-black/20 p-[15px] rounded-xl mb-5">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex justify-between mb-[10px]">
              <div className="h-[14px] rounded animate-shimmer"
                style={{ width: `${100 + i * 20}px`, background: shimmerBg, backgroundSize: '200% 100%' }} />
              <div className="w-[60px] h-[14px] rounded animate-shimmer"
                style={{ background: shimmerBg, backgroundSize: '200% 100%' }} />
            </div>
          ))}
          <div className="border-t border-white/10 pt-[10px] mt-[10px]">
            <div className="w-[180px] h-5 ml-auto rounded-md animate-shimmer"
              style={{ background: shimmerBg, backgroundSize: '200% 100%' }} />
          </div>
        </div>

        {/* QR skeleton */}
        <div className="flex justify-center mb-5">
          <div className="w-[280px] h-[280px] rounded-2xl border-2 border-white/10 animate-shimmer"
            style={{ background: shimmerBgAlt, backgroundSize: '200% 100%' }} />
        </div>

        {/* Button skeleton */}
        <div className="w-full h-11 rounded-xl animate-shimmer"
          style={{ background: shimmerBgGreen, backgroundSize: '200% 100%' }} />
      </div>
    </div>
  );
}
