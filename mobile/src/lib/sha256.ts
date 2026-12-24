import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

/** Hex SHA-256, the form in which the API sends the codes of a person's rooms. */
export const sha256 = (text: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text);
