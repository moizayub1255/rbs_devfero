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
  return (
    <div className="table-wrap">
      <div className="min-w-0 min-h-0 flex-1 overflow-x-auto overflow-y-auto">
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
