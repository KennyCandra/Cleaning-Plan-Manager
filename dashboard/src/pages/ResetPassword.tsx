import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@shared/api/limits'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useResetPassword } from '../api/hooks'
import { AuthPage } from '../components/AuthPage'
import { Button } from '../components/Button'
import { buttonClass } from '../components/buttonClass'
import { Field, FormError } from '../components/Form'
import { PasswordInput } from '../components/PasswordInput'

/** Where the link in the reset email leads, for staff and admins alike. Supabase puts the token in the hash. */
export function ResetPassword() {
  const [accessToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('access_token'))
  const [password, setPassword] = useState('')
  const [repeated, setRepeated] = useState('')
  const reset = useResetPassword()
  const isDifferent = repeated !== '' && password !== repeated

  // Keeps the token out of the browser history.
  useEffect(() => window.history.replaceState(window.history.state, '', window.location.pathname), [])

  if (!accessToken) {
    return (
      <AuthPage title="This link does not work" subtitle="It was already used, or it is older than one hour.">
        <p>Open the Cleaning Plan app, choose “Forgot password?” and use the link in the newest email.</p>
      </AuthPage>
    )
  }

  if (reset.isSuccess) {
    return (
      <AuthPage title="Password changed" subtitle="Use the new password from now on. Other devices are signed out within an hour.">
        <p>Cleaning staff: go back to the app on your phone and sign in.</p>
        <Link to="/login" className={buttonClass('primary', 'lg')}>
          Admin sign in
        </Link>
      </AuthPage>
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (password === repeated) reset.mutate({ accessToken, password })
  }

  return (
    <AuthPage title="Choose a new password" subtitle={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="New password">
          <PasswordInput
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Repeat the new password" hint={isDifferent && 'The two passwords are different.'}>
          <PasswordInput autoComplete="new-password" required value={repeated} onChange={(e) => setRepeated(e.target.value)} />
        </Field>
        <FormError error={reset.error} />
        <Button type="submit" variant="primary" size="lg" disabled={reset.isPending || isDifferent}>
          {reset.isPending ? 'Saving' : 'Save new password'}
        </Button>
      </form>
    </AuthPage>
  )
}
