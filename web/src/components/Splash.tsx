// The first thing members see when they open the app
export default function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-7 bg-deep text-white" role="status" aria-label="Opening Zeus Ajor">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="drop"><img src="/icon.svg" width={112} height={112} alt="" className="bob rounded-[23px] shadow-[0_10px_0_#021a0b]" /></span>
      <span className="coin-spin scale-50" />
    </div>
  )
}
