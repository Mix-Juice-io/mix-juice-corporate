// Form parts shared by the free tools: questions, choices, and labeled text
// fields. Each tool makes its own set with createFormParts(), so every id on
// the page starts with the tool's prefix.
import type { ReactNode } from 'react'
import base from './Tool.module.css'
import fields from '../RecipeInput.module.css'

export interface Option<T extends string> {
  value: T
  label: string
  description?: string
}

/** The label of the option with this value (the value itself if none). */
export function labelOf<T extends string>(
  options: Option<T>[],
  value: T,
): string {
  return options.find((o) => o.value === value)?.label ?? value
}

interface FormPartsSettings {
  /**
   * Give a question without a number a little space above it (the default).
   * The origin check places its follow-ups in a spaced column instead.
   */
  subMargin?: boolean
}

export function createFormParts(
  prefix: string,
  { subMargin = true }: FormPartsSettings = {},
) {
  const fid = (field: string) => `${prefix}-${field}`
  const subQuestion = subMargin ? `${base.question} ${base.sub}` : base.question

  /**
   * One question as a fieldset. Numbered questions are the steps of the
   * form; a question without a number is a follow-up inside a step.
   */
  function Question({
    field,
    number,
    title,
    hint,
    error,
    children,
  }: {
    field: string
    number?: number
    title: ReactNode
    hint?: ReactNode
    error?: string
    children: ReactNode
  }) {
    const hintId = `${fid(field)}-hint`
    const errorId = `${fid(field)}-error`
    const describedBy = [hint ? hintId : '', error ? errorId : '']
      .filter(Boolean)
      .join(' ')
    // Numbered questions indent their hint under the title, past the number.
    const numbered = number !== undefined
    return (
      <fieldset
        id={fid(field)}
        className={numbered ? base.question : subQuestion}
        data-error={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      >
        <legend className={base.legend}>
          {numbered && <span className={base.number}>{number}</span>}
          {/* One flex item, so a trailing "（任意）" wraps with the title. */}
          <span>{title}</span>
        </legend>
        {hint && (
          <div id={hintId} className={numbered ? base.hint : base.subHint}>
            {hint}
          </div>
        )}
        {error && (
          <p id={errorId} className={numbered ? base.errorText : base.subError}>
            {error}
          </p>
        )}
        {children}
      </fieldset>
    )
  }

  /** Option cards for one question, as radio buttons or checkboxes. */
  function Choices<T extends string>({
    field,
    type = 'radio',
    options,
    selected,
    onToggle,
  }: {
    field: string
    type?: 'radio' | 'checkbox'
    options: Option<T>[]
    selected: readonly (T | '')[]
    onToggle: (value: T, checked: boolean) => void
  }) {
    return (
      <div className={base.choices}>
        {options.map((option) => {
          const id = `${fid(field)}-${option.value}`
          const descId = option.description ? `${id}-desc` : undefined
          // The whole card is the click target, but only the label text
          // names the control; the description is read once, as its
          // description.
          return (
            <label key={option.value} htmlFor={id} className={base.choice}>
              <input
                id={id}
                type={type}
                name={fid(field)}
                value={option.value}
                checked={selected.includes(option.value)}
                onChange={(e) => onToggle(option.value, e.target.checked)}
                aria-labelledby={`${id}-label`}
                aria-describedby={descId}
              />
              <span className={base.choiceText}>
                <span id={`${id}-label`} className={base.choiceLabel}>
                  {option.label}
                </span>
                {option.description && (
                  <span id={descId} className={base.choiceDesc}>
                    {option.description}
                  </span>
                )}
              </span>
            </label>
          )
        })}
      </div>
    )
  }

  /** Option cards with one answer ('' while unanswered). */
  function Radios<T extends string>({
    field,
    options,
    value,
    onChange,
  }: {
    field: string
    options: Option<T>[]
    value: T | ''
    onChange: (value: T) => void
  }) {
    return (
      <Choices
        field={field}
        options={options}
        selected={[value]}
        onToggle={(v) => onChange(v)}
      />
    )
  }

  /** A single checkbox in the look of the option cards. */
  function Checkbox({
    field,
    label,
    description,
    checked,
    onChange,
    className = '',
  }: {
    field: string
    label: string
    description?: string
    checked: boolean
    onChange: (checked: boolean) => void
    className?: string
  }) {
    const id = fid(field)
    const descId = description ? `${id}-desc` : undefined
    return (
      <label htmlFor={id} className={`${base.choice} ${className}`}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-labelledby={`${id}-label`}
          aria-describedby={descId}
        />
        <span className={base.choiceText}>
          <span id={`${id}-label`} className={base.choiceLabel}>
            {label}
          </span>
          {description && (
            <span id={descId} className={base.choiceDesc}>
              {description}
            </span>
          )}
        </span>
      </label>
    )
  }

  /** A labeled single-line or multi-line text field. */
  function TextField({
    field,
    label,
    value,
    onChange,
    placeholder,
    optional = false,
    error,
    type = 'text',
    multiline = false,
    inputMode,
    list,
    autoComplete = 'off',
  }: {
    field: string
    label: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
    optional?: boolean
    error?: string
    type?: 'text' | 'date'
    multiline?: boolean
    inputMode?: 'decimal'
    list?: string
    autoComplete?: string
  }) {
    const id = fid(field)
    const props = {
      id,
      className: multiline ? `${fields.field} ${base.textarea}` : fields.field,
      value,
      placeholder,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? `${id}-error` : undefined,
    }
    return (
      <div className={base.textField}>
        <label htmlFor={id} className={base.fieldLabel}>
          {label}
          {optional && <span className={base.optional}>（任意）</span>}
        </label>
        {multiline ? (
          <textarea
            {...props}
            rows={2}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : (
          <input
            {...props}
            type={type}
            inputMode={inputMode}
            list={list}
            autoComplete={autoComplete}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
        {error && (
          <p id={`${id}-error`} className={base.fieldError}>
            {error}
          </p>
        )}
      </div>
    )
  }

  return { fid, Question, Choices, Radios, Checkbox, TextField }
}
