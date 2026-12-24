/// <reference types="expo/types" />

declare namespace NodeJS {
  interface ProcessEnv {
    /** Base URL of the Cleaning Plan API, inlined by Expo at build time. */
    readonly EXPO_PUBLIC_API_URL?: string;
  }
}
