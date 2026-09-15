import { useEffect, useRef, useState } from "react";
import { Inbox } from "lucide-react";

/**
 * columns: [{ key, header, render?(row) }]
 * rows: array of data objects
 * onRowClick: (row) => void
 */
export default function DataTable({
  columns,
  rows,
  onRowClick,
  loading,
  emptyText = "No records yet",
}) {
  const tableScrollRef = useRef(null);
  const topScrollRef = useRef(null);
  const [tableWidth, setTableWidth] = useState(0);

  useEffect(() => {
    const tableScroll = tableScrollRef.current;
    const table = tableScroll?.querySelector("table");
    if (!tableScroll || !table) return undefined;

    const updateTableWidth = () => setTableWidth(table.scrollWidth);
    updateTableWidth();

    const resizeObserver = new ResizeObserver(updateTableWidth);
    resizeObserver.observe(table);
    return () => resizeObserver.disconnect();
  }, [columns, rows, loading]);

  const syncFromTop = (event) => {
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  };

  const syncFromTable = (event) => {
    if (topScrollRef.current) {
      topScrollRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  };

  return (
    <div className="table-wrap">
      <div
        ref={topScrollRef}
        onScroll={syncFromTop}
        className="shrink-0 overflow-x-auto overflow-y-hidden border-b border-slate-200/70 dark:border-white/5"
        aria-label="Scroll table horizontally"
      >
        <div style={{ width: tableWidth || "100%", height: 1 }} />
      </div>
      <div
        ref={tableScrollRef}
        onScroll={syncFromTable}
        className="min-w-0 min-h-0 flex-1 overflow-x-auto overflow-y-auto"
      >
        <table className="data-table min-w-max">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-10 text-slate-400"
                >
                  Loading…
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="py-14">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <Inbox size={28} strokeWidth={1.5} />
                    <p className="text-sm">{emptyText}</p>
                  </div>
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((row) => (
                <tr key={row.id} onClick={() => onRowClick?.(row)}>
                  {columns.map((c) => (
                    <td key={c.key}>
                      {c.render ? c.render(row) : (row[c.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
