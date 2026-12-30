export default function Loading() {
  return (
    <div className="mx-auto max-w-4xl animate-pulse space-y-4">
      <div className="h-40 rounded-3xl bg-paper" />
      {[0, 1, 2].map((item) => <div key={item} className="h-56 rounded-2xl bg-paper" />)}
    </div>
  )
}
