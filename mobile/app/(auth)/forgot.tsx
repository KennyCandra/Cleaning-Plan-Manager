import { router } from 'expo-router';
import { useState } from 'react';

import { useForgotPassword } from '@/api/hooks';
import { AuthScreen } from '@/components/AuthScreen';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { EmailField } from '@/components/TextField';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  // Not the mutation's own state, which starts again with "Send again".
  const [isSent, setIsSent] = useState(false);
  const forgot = useForgotPassword();
  const canSubmit = email.trim() !== '';

  const submit = () => {
    if (canSubmit) forgot.mutate(email.trim(), { onSuccess: () => setIsSent(true) });
  };

  return (
    <AuthScreen
      title={isSent ? 'Check your email' : 'Reset password'}
      subtitle={isSent ? 'The link works for one hour.' : 'We’ll send you a link to choose a new password.'}
    >
      {isSent ? (
        <Notice
          tone="success"
          icon="mail"
          message={`If ${email.trim()} has an account, a reset link is on its way. Look in spam if you do not see it.`}
        />
      ) : (
        <EmailField value={email} onChangeText={setEmail} onSubmitEditing={submit} />
      )}
      {forgot.error && <Notice tone="danger" message={forgot.error.message} />}
      <Button
        variant={isSent ? 'outline' : 'primary'}
        label={isSent ? 'Send again' : 'Send reset link'}
        onPress={submit}
        loading={forgot.isPending}
        disabled={!canSubmit}
      />
      <Button variant="text" size="small" label="Back to sign in" onPress={() => router.dismissTo('/login')} />
    </AuthScreen>
  );
}
