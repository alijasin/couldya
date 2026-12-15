import { useRef } from "react";
import { Search } from "lucide-react";
import type { CatalogSearch } from "@couldya/sdk";

const inputs = [
  [undefined, "All inputs"],
  ["text", "Text"],
  ["image", "Image"],
  ["form", "Form"],
] as const;

export function CatalogFilters({
  filters,
  onChange,
  count,
}: {
  filters: CatalogSearch;
  onChange: (filters: CatalogSearch) => void;
  count: number;
}) {
  const search = useRef<HTMLInputElement>(null);
  return (
    <search aria-label="Catalog">
      <div className="filters">
        <div className="query">
          <Search size={19} aria-hidden="true" />
          <input
            ref={search}
            type="search"
            aria-label="Search utilities"
            placeholder="Search utilities"
            autoComplete="off"
            spellCheck={false}
            value={filters.query ?? ""}
            onChange={(event) =>
              onChange({ ...filters, query: event.target.value })
            }
          />
        </div>
        <fieldset aria-label="Input type">
          {inputs.map(([input, label]) => (
            <label key={label}>
              <input
                type="radio"
                name="input-type"
                checked={filters.input === input}
                onChange={() => onChange({ ...filters, input })}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      </div>
      <div className="line matches">
        <span role="status">
          {count
            ? count + (count === 1 ? " utility" : " utilities")
            : "No matching utilities"}
        </span>
        {(filters.query || filters.input) && (
          <button
            onClick={() => {
              onChange({});
              search.current?.focus();
            }}
          >
            Clear filters
          </button>
        )}
      </div>
    </search>
  );
}
