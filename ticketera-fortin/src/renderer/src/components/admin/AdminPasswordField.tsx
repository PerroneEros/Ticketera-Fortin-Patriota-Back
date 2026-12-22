// Password input for the actions that need a password (admin, spec 002; pendrive, spec 004).
// The password is only kept while the form is open and is sent with the action; it is never
// remembered (spec 002, RF-13).
export const AdminPasswordField = ({
  value,
  onChange,
  disabled,
  label = 'Contraseña de administrador'
}: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  label?: string
}): React.JSX.Element => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px' }}>
    <span style={{ fontWeight: 'bold', color: '#374151' }}>🔑 {label}</span>
    <input
      type="password"
      autoComplete="off"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      style={{ padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
    />
  </label>
)
