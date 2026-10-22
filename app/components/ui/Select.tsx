// Pemilih menu tarik-turun bertema untuk menggantikan <select> bawaan peramban.
// API sengaja mirip <select>: value, onChange(event.target.value), disabled, name, id, children <option>.

"use client";

import React, {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

interface ParsedOption {
  value: string;
  label: string;
  disabled: boolean;
}

/** Mengurai <option> (termasuk di dalam <optgroup>, fragmen, dan hasil map) menjadi daftar datar. */
function parseOptions(children: ReactNode): ParsedOption[] {
  const result: ParsedOption[] = [];
  const visit = (nodes: ReactNode) => {
    Children.forEach(nodes, (node) => {
      if (!isValidElement(node)) return;
      const props = node.props as { value?: string | number; children?: ReactNode; disabled?: boolean };
      if (node.type === "option") {
        const label = Children.toArray(props.children).join("");
        result.push({
          value: props.value !== undefined ? String(props.value) : label,
          label,
          disabled: Boolean(props.disabled),
        });
      } else if (props.children) {
        visit(props.children);
      }
    });
  };
  visit(children);
  return result;
}

export interface SelectProperties
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value" | "defaultValue" | "multiple" | "size"> {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  children?: ReactNode;
}

export function Select({
  id,
  name,
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  className = "",
  children,
  onBlur,
  title,
  ...rest
}: SelectProperties) {
  const generatedId = useId();
  const triggerId = id ?? `select-${generatedId}`;
  const listId = `${triggerId}-list`;
  const options = useMemo(() => parseOptions(children), [children]);

  const [internal, setInternal] = useState(defaultValue !== undefined ? String(defaultValue) : "");
  const controlled = value !== undefined;
  const current = controlled ? String(value) : internal;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; maxHeight: number; above: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: "", timer: 0 as unknown as ReturnType<typeof setTimeout> });

  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const flip = below < 180 && above > below;
    const maxHeight = Math.min(288, Math.max(120, flip ? above : below));
    setRect({
      left: r.left,
      top: flip ? r.top - 6 : r.bottom + 6,
      width: r.width,
      maxHeight,
      above: flip,
    });
  }, []);

  const close = useCallback(() => setOpen(false), []);

  const openList = useCallback(() => {
    if (disabled) return;
    place();
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : options.findIndex((o) => !o.disabled));
    setOpen(true);
  }, [disabled, options, place, selectedIndex]);

  const choose = useCallback(
    (index: number) => {
      const option = options[index];
      if (!option || option.disabled) return;
      if (!controlled) setInternal(option.value);
      onChange?.({ target: { value: option.value, name }, currentTarget: { value: option.value, name } } as unknown as ChangeEvent<HTMLSelectElement>);
      setOpen(false);
      triggerRef.current?.focus();
    },
    [controlled, name, onChange, options]
  );

  // Tutup bila klik di luar, halaman digulir, atau jendela diubah ukurannya.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return;
      close();
    };
    const onScroll = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      close();
    };
    // Esc menutup daftar saja; fase tangkap mencegah dialog di belakangnya ikut tertutup.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      close();
      triggerRef.current?.focus();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, close]);

  // Pastikan opsi aktif terlihat.
  useLayoutEffect(() => {
    if (!open || activeIndex < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex, rect]);

  const move = (step: 1 | -1, from = activeIndex) => {
    if (options.length === 0) return;
    let next = from;
    for (let i = 0; i < options.length; i += 1) {
      next = (next + step + options.length) % options.length;
      if (!options[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp":
        e.preventDefault();
        if (!open) openList();
        else move(e.key === "ArrowDown" ? 1 : -1);
        return;
      case "Home":
      case "End":
        if (!open) return;
        e.preventDefault();
        setActiveIndex(e.key === "Home" ? options.findIndex((o) => !o.disabled) : options.length - 1 - [...options].reverse().findIndex((o) => !o.disabled));
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        if (!open) openList();
        else choose(activeIndex);
        return;
      case "Tab":
        if (open) close();
        return;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          clearTimeout(typeahead.current.timer);
          typeahead.current.text += e.key.toLowerCase();
          typeahead.current.timer = setTimeout(() => (typeahead.current.text = ""), 600);
          const from = open ? activeIndex : selectedIndex;
          const hit = [...options.keys()]
            .map((i) => (i + from + 1) % options.length)
            .find((i) => !options[i].disabled && options[i].label.toLowerCase().startsWith(typeahead.current.text));
          if (hit !== undefined) {
            if (open) setActiveIndex(hit);
            else choose(hit);
          }
        }
    }
  };

  const triggerClass = [
    "field select-trigger flex items-center justify-between gap-2 text-left",
    disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
    className.replace(/\bappearance-none\b|\bcursor-pointer\b|\bpr-8\b/g, ""),
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${triggerId}-opt-${activeIndex}` : undefined}
        aria-required={required || undefined}
        aria-label={rest["aria-label"]}
        aria-labelledby={rest["aria-labelledby"]}
        title={title}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        onBlur={(e) => {
          onBlur?.(e as unknown as React.FocusEvent<HTMLSelectElement>);
        }}
        className={triggerClass}
        data-value={current}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? ""}</span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path
            fillRule="evenodd"
            d="M5.22 8.22a.75.75 0 011.06 0L10 11.94l3.72-3.72a.75.75 0 111.06 1.06l-4.25 4.25a.75.75 0 01-1.06 0L5.22 9.28a.75.75 0 010-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      {/* Cermin <select> tersembunyi: nilai tetap ikut formulir dan semua opsi tetap ada di markup. */}
      <select
        hidden
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        value={current}
        required={required}
        disabled={disabled}
        onChange={() => undefined}
      >
        {children}
      </select>
      {open && rect && typeof document !== "undefined"
        ? createPortal(
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={rest["aria-label"]}
              style={{
                position: "fixed",
                left: rect.left,
                width: rect.width,
                maxHeight: rect.maxHeight,
                ...(rect.above ? { bottom: window.innerHeight - rect.top } : { top: rect.top }),
              }}
              className="select-list z-[200] min-w-[8rem] overflow-y-auto rounded-[var(--radius-ctl)] border border-line bg-surface p-1 shadow-xl"
            >
              {options.map((option, index) => {
                const isSelected = index === selectedIndex;
                const isActive = index === activeIndex;
                return (
                  <li
                    key={`${option.value}-${index}`}
                    id={`${triggerId}-opt-${index}`}
                    role="option"
                    data-index={index}
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onPointerEnter={() => !option.disabled && setActiveIndex(index)}
                    onPointerDown={(e) => e.preventDefault() /* fokus tetap di pemicu */}
                    onClick={() => choose(index)}
                    className={`flex items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-xs font-medium ${
                      option.disabled
                        ? "cursor-not-allowed opacity-40"
                        : isSelected
                          ? "cursor-pointer bg-pill text-pill-fg"
                          : isActive
                            ? "cursor-pointer bg-surface-2 text-fg"
                            : "cursor-pointer text-fg"
                    }`}
                  >
                    <span className="min-w-0 truncate">{option.label || " "}</span>
                    {isSelected ? (
                      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="size-4 shrink-0">
                        <path
                          fillRule="evenodd"
                          d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 011.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : null}
                  </li>
                );
              })}
            </ul>,
            document.body
          )
        : null}
    </>
  );
}

export default Select;
