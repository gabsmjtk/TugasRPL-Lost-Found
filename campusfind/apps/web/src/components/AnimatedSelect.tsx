import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface AnimatedSelectOption {
  value: string;
  label: string;
}

interface AnimatedSelectProps {
  id?: string;
  ariaLabel: string;
  value: string;
  options: AnimatedSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

const AnimatedSelect: React.FC<AnimatedSelectProps> = ({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  placeholder = 'Pilih...',
  className = '',
}) => {
  const generatedId = useId();
  const triggerId = id || `animated-select-${generatedId}`;
  const listboxId = `${triggerId}-listbox`;

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(() => {
    const idx = options.findIndex((o) => o.value === value);
    return idx >= 0 ? idx : 0;
  });

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLLIElement | null>>([]);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  useEffect(() => {
    if (open) {
      const idx = options.findIndex((o) => o.value === value);
      setHighlightedIndex(idx >= 0 ? idx : 0);
    }
  }, [open, value, options]);

  useEffect(() => {
    if (!open) return;
    const activeEl = optionRefs.current[highlightedIndex];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [open, highlightedIndex]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const selectOption = (opt: AnimatedSelectOption) => {
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (options.length === 0) return;

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
        } else {
          setHighlightedIndex((prev) => (prev + 1) % options.length);
        }
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : options.length - 1);
        } else {
          setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
        }
        break;
      }
      case 'Home': {
        e.preventDefault();
        if (!open) setOpen(true);
        setHighlightedIndex(0);
        break;
      }
      case 'End': {
        e.preventDefault();
        if (!open) setOpen(true);
        setHighlightedIndex(options.length - 1);
        break;
      }
      case 'Enter':
      case ' ': {
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
        } else {
          const target = options[highlightedIndex];
          if (target) selectOption(target);
        }
        break;
      }
      case 'Escape': {
        if (open) {
          e.preventDefault();
          setOpen(false);
          triggerRef.current?.focus();
        }
        break;
      }
      case 'Tab': {
        if (open) {
          setOpen(false);
        }
        break;
      }
      default:
        break;
    }
  };

  const activeDescendantId =
    open && options[highlightedIndex] ? `${listboxId}-opt-${highlightedIndex}` : undefined;

  return (
    <div ref={rootRef} className={`cf-select-root ${className}`} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        onClick={() => setOpen((prev) => !prev)}
        className={`cf-select-trigger ${open ? 'open' : ''}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`cf-select-chevron ${open ? 'open' : ''}`}
        />
      </button>

      <ul
        id={listboxId}
        role="listbox"
        aria-label={ariaLabel}
        aria-hidden={!open}
        className={`cf-select-menu ${open ? 'open' : ''}`}
      >
        {options.map((opt, idx) => {
          const isSelected = opt.value === value;
          const isHighlighted = idx === highlightedIndex;
          return (
            <li
              key={`${opt.value}-${idx}`}
              id={`${listboxId}-opt-${idx}`}
              ref={(el) => {
                optionRefs.current[idx] = el;
              }}
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setHighlightedIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
              }}
              onClick={() => selectOption(opt)}
              className={`cf-select-option ${isSelected ? 'selected' : ''} ${
                isHighlighted ? 'highlighted' : ''
              }`}
            >
              <span className="truncate">{opt.label}</span>
              {isSelected && <Check size={15} className="shrink-0 text-[#8CC0FF]" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default AnimatedSelect;
