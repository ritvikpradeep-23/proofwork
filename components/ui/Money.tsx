import { inr, usd } from "@/lib/format";

/** A rupee price that follows the ₹ / $ switch under Price check. */
export function Money({ inrValue }: { inrValue: number }) {
  return (
    <>
      <span className="cur-inr">{inr(inrValue)}</span>
      <span className="cur-usd">{usd(inrValue)}</span>
    </>
  );
}
