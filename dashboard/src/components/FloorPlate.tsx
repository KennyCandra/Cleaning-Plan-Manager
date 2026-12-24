/** A small sign with the floor's number. */
export const FloorPlate = ({ floor }: { floor: number }) => (
  <span className="num inline-flex min-h-[46px] min-w-[43px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-[5px_17px_5px_5px] bg-primary-soft px-[7px] py-[5px] text-[21px] leading-none font-bold tracking-[-0.5px] text-primary">
    <span className="font-sans text-[8px] leading-[1.2] font-semibold tracking-[0.45px] uppercase">Floor</span>
    {floor}
  </span>
)
