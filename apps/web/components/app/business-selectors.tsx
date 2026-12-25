"use client";

import * as React from "react";
import {
  BookOpen,
  Building2,
  Car,
  Check,
  ChevronDown,
  Coffee,
  Hammer,
  Laptop,
  MapPin,
  Milk,
  Pill,
  Search,
  Shirt,
  ShoppingBasket,
  ShoppingCart,
  Sofa,
  Sparkles,
  Utensils,
  UtensilsCrossed,
} from "lucide-react";

import {
  getCategoryById,
  getCityById,
  type BusinessCategoryId,
  type MpCityId,
} from "@/lib/business-foundation";
import {
  CATEGORY_EMPTY_MESSAGE,
  CITY_EMPTY_MESSAGE,
  filterBusinessCategories,
  filterSupportedCities,
} from "@/lib/business-selectors";
import { cn } from "@/lib/utils";

const CATEGORY_ICON_MAP: Record<BusinessCategoryId, React.ElementType> = {
  food_restaurants: Utensils,
  general_kirana: ShoppingBasket,
  clothing_fashion: Shirt,
  hotels_lodges: Building2,
  snacks_cafes: Coffee,
  mess_tiffin: UtensilsCrossed,
  beauty_personal_care: Sparkles,
  electronics_mobile: Laptop,
  pharmacy_medical: Pill,
  stationery_books: BookOpen,
  dairy_sweets: Milk,
  hardware_building: Hammer,
  automobile_services: Car,
  home_furniture: Sofa,
  ecommerce_online: ShoppingCart,
};

function useOutsideClose(ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  React.useEffect(() => {
    function handleMouseDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [ref, onClose]);
}

export interface BusinessCategoryComboboxProps {
  id?: string;
  value: BusinessCategoryId | "";
  onChange: (value: BusinessCategoryId) => void;
  error?: string;
  /** Render dropdown in normal flow so scrollable modals never clip options. */
  inlineMenu?: boolean;
}

export function BusinessCategoryCombobox({
  id = "idea-category-combobox",
  value,
  onChange,
  error,
  inlineMenu = false,
}: BusinessCategoryComboboxProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [highlighted, setHighlighted] = React.useState(0);

  const selected = value ? getCategoryById(value) : null;
  const filtered = React.useMemo(() => filterBusinessCategories(query), [query]);
  const listboxId = `${id}-listbox`;

  const close = React.useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useOutsideClose(containerRef, close);

  React.useEffect(() => {
    if (open) {
      searchRef.current?.focus();
    }
  }, [open]);

  function handleSelect(catId: BusinessCategoryId) {
    onChange(catId);
    close();
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((prev) => Math.min(filtered.length - 1, prev + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((prev) => Math.max(0, prev - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filtered[highlighted];
      if (target) handleSelect(target.id);
    }
  }

  const SelectedIcon = selected ? CATEGORY_ICON_MAP[selected.id] : null;

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="type-small font-medium text-ink">
        Business Category
      </label>

      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-invalid={Boolean(error)}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        data-testid="idea-category-trigger"
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-md border bg-surface px-3 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
          error ? "border-danger" : "border-ice",
          selected ? "text-ink" : "text-ink-muted",
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {SelectedIcon && (
            <SelectedIcon
              className="size-4 shrink-0 text-ink"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          )}
          <span className="truncate">
            {selected ? selected.name : "Select your business category"}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-ink-muted transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className={cn(
            "z-50 mt-1 flex w-full flex-col overflow-hidden rounded-lg border border-ice bg-surface shadow-lg",
            !inlineMenu && "absolute top-full left-0",
          )}
          onKeyDown={handleKeyDown}
        >
          <div className="relative border-b border-ice p-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlighted(0);
              }}
              placeholder="Search 15 business categories…"
              aria-label="Search business categories"
              data-testid="idea-category-search"
              className="min-h-9 w-full rounded-md border border-ice bg-linen/40 py-1.5 pr-3 pl-8 text-sm text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
            />
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label="Business categories"
            className="max-h-56 overflow-y-auto p-1"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-ink-muted">
                {CATEGORY_EMPTY_MESSAGE}
              </li>
            ) : (
              filtered.map((cat, idx) => {
                const Icon = CATEGORY_ICON_MAP[cat.id];
                const isSelected = cat.id === value;
                const isActive = idx === highlighted;
                return (
                  <li
                    key={cat.id}
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`category-option-${cat.id}`}
                    onMouseEnter={() => setHighlighted(idx)}
                    onClick={() => handleSelect(cat.id)}
                    className={cn(
                      "flex cursor-pointer items-start justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm",
                      isActive ? "bg-cotton/70" : "hover:bg-linen/70",
                      isSelected && "bg-powder/25",
                    )}
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Icon
                        className="mt-0.5 size-4 shrink-0 text-ink"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="font-medium text-ink">{cat.name}</span>
                        <span className="line-clamp-1 text-[11px] text-ink-muted">
                          {cat.description}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-ink"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export interface CityDistrictComboboxProps {
  id?: string;
  value: MpCityId | "";
  onChange: (value: MpCityId) => void;
  error?: string;
  /** Render dropdown in normal flow so scrollable modals never clip options. */
  inlineMenu?: boolean;
}

export function CityDistrictCombobox({
  id = "idea-city-combobox",
  value,
  onChange,
  error,
  inlineMenu = false,
}: CityDistrictComboboxProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [highlighted, setHighlighted] = React.useState(0);

  const selected = value ? getCityById(value) : null;
  const filtered = React.useMemo(() => filterSupportedCities(query), [query]);
  const listboxId = `${id}-listbox`;

  const close = React.useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useOutsideClose(containerRef, close);

  React.useEffect(() => {
    if (open) {
      searchRef.current?.focus();
    }
  }, [open]);

  function handleSelect(cityId: MpCityId) {
    onChange(cityId);
    close();
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((prev) => Math.min(filtered.length - 1, prev + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((prev) => Math.max(0, prev - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filtered[highlighted];
      if (target) handleSelect(target.id);
    }
  }

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="type-small font-medium text-ink">
        City / District
      </label>

      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-invalid={Boolean(error)}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        data-testid="idea-city-trigger"
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-md border bg-surface px-3 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
          error ? "border-danger" : "border-ice",
          selected ? "text-ink" : "text-ink-muted",
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <MapPin className="size-4 shrink-0 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate">
            {selected ? `${selected.name}, ${selected.state}` : "Select your city"}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-ink-muted transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className={cn(
            "z-50 mt-1 flex w-full flex-col overflow-hidden rounded-lg border border-ice bg-surface shadow-lg",
            !inlineMenu && "absolute top-full left-0",
          )}
          onKeyDown={handleKeyDown}
        >
          <div className="relative border-b border-ice p-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlighted(0);
              }}
              placeholder="Search supported MP cities…"
              aria-label="Search supported cities"
              data-testid="idea-city-search"
              className="min-h-9 w-full rounded-md border border-ice bg-linen/40 py-1.5 pr-3 pl-8 text-sm text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
            />
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label="Supported Madhya Pradesh cities"
            className="max-h-56 overflow-y-auto p-1"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-ink-muted">{CITY_EMPTY_MESSAGE}</li>
            ) : (
              filtered.map((city, idx) => {
                const isSelected = city.id === value;
                const isActive = idx === highlighted;
                return (
                  <li
                    key={city.id}
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`city-option-${city.id}`}
                    onMouseEnter={() => setHighlighted(idx)}
                    onClick={() => handleSelect(city.id)}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm",
                      isActive ? "bg-cotton/70" : "hover:bg-linen/70",
                      isSelected && "bg-powder/25",
                    )}
                  >
                    <div className="flex flex-col">
                      <span className="font-medium text-ink">{city.name}</span>
                      <span className="text-[11px] text-ink-muted">
                        District: {city.district} · {city.state}
                      </span>
                    </div>
                    {isSelected && (
                      <Check
                        className="size-4 shrink-0 text-ink"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
