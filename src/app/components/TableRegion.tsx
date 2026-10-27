export function TableRegion({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="reader-table">
      <p className="table-help" id={id + "-help"}>
        If columns are off screen, scroll sideways. Keyboard: Tab to the table
        region, then use Left and Right Arrow.
      </p>
      <div
        className="tablewrap"
        role="region"
        aria-label={label}
        aria-describedby={id + "-help"}
        tabIndex={0}
      >
        {children}
      </div>
    </div>
  );
}
