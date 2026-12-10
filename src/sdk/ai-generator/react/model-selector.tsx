import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import type { MediaType, ModelFamilyDefinition, ModelRegistry } from '../core';

export type ModelSelectorClasses = Partial<
  Record<
    | 'root'
    | 'label'
    | 'trigger'
    | 'panel'
    | 'families'
    | 'family'
    | 'activeFamily'
    | 'familyName'
    | 'indicator'
    | 'triggerName'
    | 'variants'
    | 'variant'
    | 'activeVariant'
    | 'description'
    | 'hint'
    | 'badge'
    | 'variantTitle'
    | 'icon',
    string
  >
>;

/** Controlled model picker. Families are navigation, not generation IDs.
 * No CSS framework, icons or host-specific model IDs are required.
 */
export function ModelSelector({
  registry,
  value,
  onChange,
  workflow,
  mediaType,
  disabled,
  label = 'Model',
  classes = {},
  renderIcon,
}: {
  registry: ModelRegistry;
  value: string;
  onChange: (modelId: string) => void;
  workflow?: string;
  mediaType?: MediaType;
  disabled?: boolean;
  label?: string;
  classes?: ModelSelectorClasses;
  renderIcon?: (family: ModelFamilyDefinition) => ReactNode;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const groups = registry.listFamilies({ workflow, mediaType });
  const selectedGroup = groups.find((group) =>
    group.models.some((model) => model.id === value)
  );
  const selected = selectedGroup?.models.find((model) => model.id === value);
  const [open, setOpen] = useState(false);
  const [browsingFamily, setBrowsingFamily] = useState<string | null>(null);
  const active =
    groups.find((group) => group.id === browsingFamily) ??
    selectedGroup ??
    groups[0];
  const close = () => {
    setOpen(false);
    setBrowsingFamily(null);
  };
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
        setBrowsingFamily(null);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);
  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setBrowsingFamily(null);
    }
  }, [disabled]);
  const choose = (modelId: string) => {
    if (disabled) return;
    if (modelId !== value) onChange(modelId);
    close();
    trigger.current?.focus();
  };
  const visible = open && !disabled && groups.length > 0;
  const cn = (...parts: (string | undefined | false)[]) =>
    parts.filter(Boolean).join(' ');
  return (
    <div
      className={classes.root}
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && visible) {
          event.preventDefault();
          event.stopPropagation();
          close();
          trigger.current?.focus();
        }
      }}
    >
      <span id={id + '-label'} className={classes.label}>
        {label}
      </span>
      <button
        type="button"
        ref={trigger}
        className={classes.trigger}
        aria-labelledby={id + '-label ' + id + '-value'}
        aria-expanded={visible}
        aria-controls={visible ? id + '-panel' : undefined}
        disabled={disabled || !groups.length}
        onClick={() => {
          if (open) close();
          else {
            setBrowsingFamily(selectedGroup?.id ?? null);
            setOpen(true);
          }
        }}
      >
        {selectedGroup && renderIcon && (
          <span className={classes.icon} aria-hidden="true">
            {renderIcon(selectedGroup)}
          </span>
        )}
        <span id={id + '-value'} className={classes.triggerName}>
          {selected?.name ?? 'Select a model'}
        </span>
        {selected?.badge && (
          <span className={classes.badge}>{selected.badge}</span>
        )}
        <span className={classes.indicator} aria-hidden="true">
          {visible ? '⌃' : '⌄'}
        </span>
      </button>
      {visible && (
        <div id={id + '-panel'} className={classes.panel}>
          <div
            className={classes.families}
            role="group"
            aria-label="Model families"
          >
            {groups.map((group) => (
              <button
                type="button"
                key={group.id}
                className={cn(
                  classes.family,
                  active?.id === group.id && classes.activeFamily
                )}
                aria-pressed={active?.id === group.id}
                onClick={() =>
                  group.models.length === 1
                    ? choose(group.defaultModelId)
                    : setBrowsingFamily(group.id)
                }
              >
                {renderIcon && (
                  <span className={classes.icon} aria-hidden="true">
                    {renderIcon(group)}
                  </span>
                )}
                <span className={classes.familyName}>{group.name}</span>
                {group.models.length > 1 && (
                  <span className={classes.indicator} aria-hidden="true">
                    ›
                  </span>
                )}
              </button>
            ))}
          </div>
          {active && (
            <div
              className={classes.variants}
              role="group"
              aria-label={active.name + ' models'}
            >
              {active.models.map((model) => (
                <button
                  type="button"
                  key={model.id}
                  className={cn(
                    classes.variant,
                    value === model.id && classes.activeVariant
                  )}
                  aria-pressed={value === model.id}
                  onClick={() => choose(model.id)}
                >
                  <span className={classes.variantTitle}>
                    <span>
                      {model.name}
                      {value === model.id ? ' ✓' : ''}
                    </span>
                    {model.badge && (
                      <span className={classes.badge}>{model.badge}</span>
                    )}
                  </span>
                  {model.description && (
                    <span className={classes.description}>
                      {model.description}
                    </span>
                  )}
                  {active.models.length > 1 &&
                    model.id === active.defaultModelId &&
                    !model.badge && (
                      <span className={classes.hint}>Default</span>
                    )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
