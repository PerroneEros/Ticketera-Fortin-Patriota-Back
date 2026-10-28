// Password input for the actions that need the admin password (spec 002). The password is only
// kept while the form is open and is sent with the action; it is never remembered (RF-13).
export const AdminPasswordField = ({
  value,
  onChange,
  disabled
}: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}): React.JSX.Element => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px' }}>
    <span style={{ fontWeight: 'bold', color: '#374151' }}>🔑 Contraseña de administrador</span>
    <input
      type="password"
      autoComplete="off"
      aria-label="Contraseña de administrador"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      style={{ padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
    />
  </label>
)
