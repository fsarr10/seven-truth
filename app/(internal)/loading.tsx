export default function InternalLoading() {
  return (
    <div aria-busy="true" aria-label="Chargement des données" className="space-y-6">
      <div
        className="h-9 w-64 rounded-sm animate-pulse"
        style={{ backgroundColor: 'var(--color-paper-3)' }}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 rounded-sm border animate-pulse"
            style={{
              backgroundColor: 'var(--color-paper-2)',
              borderColor: 'var(--color-border)',
            }}
          />
        ))}
      </div>
      <div
        className="h-72 rounded-sm border animate-pulse"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          borderColor: 'var(--color-border)',
        }}
      />
    </div>
  );
}
