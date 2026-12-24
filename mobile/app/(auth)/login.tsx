import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, type TextInputInstance } from 'react-native';

import { useSignIn } from '@/api/hooks';
import { AuthScreen } from '@/components/AuthScreen';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { EmailField, TextField } from '@/components/TextField';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordField = useRef<TextInputInstance>(null);
  const signIn = useSignIn();
  const canSubmit = email.trim() !== '' && password !== '';

  const submit = () => {
    if (canSubmit) signIn.mutate({ email: email.trim(), password });
  };

  return (
    <AuthScreen title="Cleaning Plan" subtitle="Sign in to see today’s rooms.">
      <EmailField value={email} onChangeText={setEmail} returnKeyType="next" onSubmitEditing={() => passwordField.current?.focus()} />
      <TextField
        ref={passwordField}
        label="Password"
        password
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button variant="text" size="small" label="Forgot password?" onPress={() => router.push('/forgot')} style={styles.forgot} />
      {signIn.error && <Notice tone="danger" message={signIn.error.message} />}
      <Button label="Sign in" onPress={submit} loading={signIn.isPending} disabled={!canSubmit} />
      <Button variant="text" size="small" label="Create an account" onPress={() => router.push('/register')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  // The button has its own height for easy tapping, so it needs less space around it.
  forgot: { alignSelf: 'flex-end', marginVertical: -8 },
});
