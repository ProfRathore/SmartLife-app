import * as LocalAuthentication from 'expo-local-authentication';

export interface BiometricCapability {
  supported: boolean;
  enrolled: boolean;
}

export async function checkBiometricCapability(): Promise<BiometricCapability> {
  const supported = await LocalAuthentication.hasHardwareAsync();
  const enrolled = supported ? await LocalAuthentication.isEnrolledAsync() : false;
  return { supported, enrolled };
}

export async function promptBiometricUnlock(): Promise<boolean> {
  const capability = await checkBiometricCapability();
  if (!capability.supported || !capability.enrolled) {
    return true;
  }

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock SmartLife Workspace',
    fallbackLabel: 'Use Device PIN',
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
  });

  return result.success;
}
