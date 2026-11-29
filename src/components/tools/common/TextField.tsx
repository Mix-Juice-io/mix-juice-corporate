// The labeled text field of the free tools. Kept apart from FormParts so a
// tool without text fields does not load the recipe input's styles.
import base from './Tool.module.css'
import fields from '../RecipeInput.module.css'

/** Makes the text field for a tool, with ids from its fid (FormParts). */
export function createTextField(fid: (field: string) => string) {
  /** A labeled single-line or multi-line text field. */
  return function TextField({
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
}
