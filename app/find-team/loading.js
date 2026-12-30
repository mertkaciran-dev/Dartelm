export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-6">
      <div className="h-52 rounded-3xl bg-paper" />
      <div className="h-10 w-72 rounded-xl bg-paper" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((item) => <div key={item} className="h-48 rounded-2xl bg-paper" />)}
      </div>
    </div>
  )
}
