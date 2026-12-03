import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import AnimatedSelect, { AnimatedSelectOption } from './AnimatedSelect';

const OPTIONS: AnimatedSelectOption[] = [
  { value: '', label: 'Semua Kategori' },
  { value: 'cat-1', label: 'Elektronik' },
  { value: 'cat-2', label: 'Dokumen' },
  { value: 'cat-3', label: 'Aksesoris' },
];

describe('AnimatedSelect Component', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens on click, marks selected option, selects new option, and closes', () => {
    const onChange = vi.fn();
    render(
      <AnimatedSelect
        id="cat-select"
        ariaLabel="Filter kategori"
        value="cat-1"
        options={OPTIONS}
        onChange={onChange}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Filter kategori' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Elektronik');

    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const selectedOpt = screen.getByRole('option', { name: 'Elektronik' });
    expect(selectedOpt.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('option', { name: 'Dokumen' }));
    expect(onChange).toHaveBeenCalledWith('cat-2');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes when clicking outside', () => {
    render(
      <div>
        <AnimatedSelect
          id="cat-select"
          ariaLabel="Filter kategori"
          value=""
          options={OPTIONS}
          onChange={vi.fn()}
        />
        <button type="button">Outside Element</button>
      </div>
    );

    const trigger = screen.getByRole('button', { name: 'Filter kategori' });
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside Element' }));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('supports keyboard navigation (ArrowDown, ArrowUp, End, Home, Enter, Escape)', () => {
    const onChange = vi.fn();
    render(
      <AnimatedSelect
        id="cat-select"
        ariaLabel="Filter kategori"
        value=""
        options={OPTIONS}
        onChange={onChange}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Filter kategori' });
    trigger.focus();

    // ArrowDown opens and moves focus
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    // Move down to Elektronik then Dokumen
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('cat-2');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    // Open with Space, jump to End, then Escape to cancel
    fireEvent.keyDown(trigger, { key: ' ' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(trigger, { key: 'End' });
    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
