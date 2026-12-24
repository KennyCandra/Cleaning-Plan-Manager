import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSignIn } from '../api/hooks'
import { useSession } from '../auth/session'
import { AuthPage } from '../components/AuthPage'
import { Button } from '../components/Button'
import { Field, FormError, Input } from '../components/Form'
import { PasswordInput } from '../components/PasswordInput'

export function Login() {
  const session = useSession()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const signIn = useSignIn()

  if (session) {
    const from = (location.state as { from?: string } | null)?.from ?? '/'
    return <Navigate to={from} replace />
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    signIn.mutate({ email: email.trim(), password })
  }

  return (
    <AuthPage title="Admin sign in" subtitle="Cleaning staff use the mobile app.">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Email">
          <Input look="auth" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <PasswordInput autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <FormError error={signIn.error} />
        <Button type="submit" variant="primary" size="lg" disabled={signIn.isPending}>
          {signIn.isPending ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
    </AuthPage>
  )
}
