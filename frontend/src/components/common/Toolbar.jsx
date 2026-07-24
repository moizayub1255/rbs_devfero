import { Search, Plus, Download } from 'lucide-react';

export default function Toolbar({ search, onSearchChange, placeholder = 'Search…', filters, onAdd, addLabel, onExport }) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-4">
      <div className="relative flex-1 min-w-[200px]">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="input pl-9"
        />
      </div>
      {filters}
      <div className="flex items-center gap-2 shrink-0">
        {onExport && (
          <button onClick={onExport} className="btn-secondary">
            <Download size={16} /> Export
          </button>
        )}
        {onAdd && (
          <button onClick={onAdd} className="btn-primary">
            <Plus size={16} /> {addLabel || 'Add'}
          </button>
        )}
      </div>
    </div>
  );
}
