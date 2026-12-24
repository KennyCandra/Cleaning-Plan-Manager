import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  ref?: Ref<TextInputInstance>;
  /** Adds a show / hide toggle and hides the value by default. */
  password?: boolean;
  /** Shown below the field, which turns red. */
  error?: string;
}

export function TextField({ label, password = false, error, onFocus, onBlur, ...input }: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(password);

  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={hidden}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            password && styles.inputWithToggle,
            {
              backgroundColor: colors.surface,
              borderColor: error ? colors.danger : focused ? colors.primary : colors.borderStrong,
              color: colors.ink,
            },
          ]}
          {...input}
        />
        {password && (
          <IconButton
            icon={hidden ? 'eye' : 'eyeOff'}
            label={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((value) => !value)}
            background="transparent"
            border="transparent"
            style={styles.toggle}
          />
        )}
      </View>
      {error && (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

type PresetProps = Omit<TextFieldProps, 'label'>;

/** The email field of every sign-in screen, set up for the phone's autofill. */
export const EmailField = (props: PresetProps) => (
  <TextField
    label="Email"
    keyboardType="email-address"
    autoComplete="email"
    textContentType="emailAddress"
    placeholder="you@company.com"
    {...props}
  />
);

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 16 },
  inputWithToggle: { paddingRight: 52 },
  toggle: { position: 'absolute', right: 4, top: 4 },
});
