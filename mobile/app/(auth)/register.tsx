import { MIN_PASSWORD_LENGTH, MIN_STAFF_NAME_LENGTH } from '@shared/api/limits';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { useRegister } from '@/api/hooks';
import { AuthScreen } from '@/components/AuthScreen';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { EmailField, TextField } from '@/components/TextField';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [leftPassword, setLeftPassword] = useState(false);
  const emailField = useRef<TextInputInstance>(null);
  const passwordField = useRef<TextInputInstance>(null);
  const register = useRegister();
  const isPasswordShort = password.length < MIN_PASSWORD_LENGTH;
  const canSubmit = name.trim().length >= MIN_STAFF_NAME_LENGTH && email.trim() !== '' && !isPasswordShort;
  // A successful sign-up without a session means the account must be confirmed by email first.
  const needsConfirmation = register.isSuccess && register.data.session === null;

  const submit = () => {
    if (canSubmit) register.mutate({ name: name.trim(), email: email.trim(), password });
  };

  return (
    <AuthScreen title="Create an account" subtitle="For cleaning staff. Your admin can assign rooms once you join.">
      <TextField
        label="Full name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        placeholder="Omar Hassan"
        returnKeyType="next"
        onSubmitEditing={() => emailField.current?.focus()}
      />
      <EmailField
        ref={emailField}
        value={email}
        onChangeText={setEmail}
        returnKeyType="next"
        onSubmitEditing={() => passwordField.current?.focus()}
      />
      <TextField
        ref={passwordField}
        label="Password"
        password
        value={password}
        onChangeText={setPassword}
        onBlur={() => setLeftPassword(true)}
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        error={leftPassword && password !== '' && isPasswordShort ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {register.error && <Notice tone="danger" message={register.error.message} />}
      {needsConfirmation && (
        <Notice tone="success" icon="mail" title="Check your email" message="Confirm your address there, then sign in." />
      )}
      <Button label="Create account" onPress={submit} loading={register.isPending} disabled={!canSubmit} />
      <Button variant="text" size="small" label="Back to sign in" onPress={() => router.dismissTo('/login')} />
    </AuthScreen>
  );
}
