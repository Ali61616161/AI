import * as AppleAuthentication from 'expo-apple-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { StepHeader } from '@/components/ui/step-header';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { currentLanguage } from '@/i18n';
import { useSessionStore } from '@/stores/session-store';
import { authErrorKind } from '@/features/auth/auth-error';
import { completeSignIn } from '@/features/auth/complete-sign-in';
import { LEGAL_VERSION } from '@/features/legal/content';
import { ConsentBox } from '@/features/legal/consent-box';
import { isAppleSignInAvailable, signInWithApple, signInWithGoogle, type SocialResult } from '@/features/auth/social-sign-in';
import { useTheme } from '@/theme/use-theme';
import { Radius, Spacing } from '@/theme/tokens';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  // Onay verilmeden bir düğmeye basılırsa nedeni onay kutusunun üstünde yazar (düğmeler nedensiz soluk durmaz).
  const [consentMissing, setConsentMissing] = useState(false);
  const [loading, setLoading] = useState(false);
  // Karşılama ekranındaki "Başlayalım" ve "Hesap oluştur" düğmeleri doğrudan kayıtla açar.
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(params.mode === 'signup' ? 'signup' : 'signin');
  const [password, setPassword] = useState('');
  const configured = isSupabaseConfigured();
  const saved = useSessionStore((s) => s.consents);
  const setConsents = useSessionStore((s) => s.setConsents);
  const [consent, setConsent] = useState({ accepted: saved?.version === LEGAL_VERSION, marketing: saved?.marketing ?? false });

  const { isDark } = useTheme();
  const [appleAvailable, setAppleAvailable] = useState(false);
  useEffect(() => {
    isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  // Apple / Google: sözleşme onayı yine şart; iptal edilirse sessizce geri dönülür.
  async function social(run: () => Promise<SocialResult>) {
    if (!consentGiven()) return;
    clearErrors();
    setLoading(true);
    rememberConsent();
    try {
      const result = await run();
      if ('session' in result) {
        await completeSignIn(result.session);
      } else if ('error' in result) {
        setError(t('auth.socialError'));
        console.warn('social sign-in failed', result.error);
      }
    } catch (e) {
      setError(t('auth.socialError'));
      console.warn('social sign-in failed', e);
    } finally {
      setLoading(false);
    }
  }

  function clearErrors() {
    setError(null);
    setPasswordError(null);
  }

  function consentGiven() {
    setConsentMissing(!consent.accepted);
    return consent.accepted;
  }

  function switchMode(next: typeof mode) {
    setMode(next);
    clearErrors();
    setPassword('');
  }

  // Onaylar telefonda tutulur, giriş tamamlanınca hesaba yazılır (complete-sign-in).
  function rememberConsent() {
    setConsents({ version: LEGAL_VERSION, marketing: consent.marketing });
  }

  // Giriş: e-posta + şifre. Kayıt ve şifre sıfırlama: e-postaya kod → yeni şifre (set-password).
  async function signInWithPassword() {
    const value = email.trim().toLowerCase();
    clearErrors();
    if (!EMAIL_PATTERN.test(value)) return setError(t('auth.invalidEmail'));
    if (!password) return setPasswordError(t('auth.enterPassword'));
    if (!consentGiven()) return;
    setLoading(true);
    rememberConsent();
    const { data, error: signInError } = await getSupabase().auth.signInWithPassword({ email: value, password });
    if (signInError || !data.session) {
      setLoading(false);
      const kind = authErrorKind(signInError);
      setPasswordError(kind === 'network' ? t('ticket.errors.network') : kind === 'rate_limited' ? t('auth.tooManyAttempts') : t('auth.invalidPassword'));
      return;
    }
    await completeSignIn(data.session);
    setLoading(false);
  }

  async function sendCode() {
    const value = email.trim().toLowerCase();
    clearErrors();
    if (!EMAIL_PATTERN.test(value)) return setError(t('auth.invalidEmail'));
    if (!consentGiven()) return;
    setLoading(true);
    rememberConsent();
    const { error: otpError } = await getSupabase().auth.signInWithOtp({
      email: value,
      // Yeni kullanıcının profili bu dille oluşturulur (handle_new_user tetikleyicisi).
      // Şifre sıfırlamada yeni hesap açılmaz; kayıtlı olmayan e-postaya kod gitmez.
      options: { shouldCreateUser: mode === 'signup', data: { language: currentLanguage() } },
    });
    setLoading(false);
    if (otpError) {
      // Hesap bulunamadı: hangi e-postaların kayıtlı olduğu belli olmasın diye genel mesaj.
      const kind = authErrorKind(otpError);
      setError(kind === 'network' ? t('ticket.errors.network') : kind === 'rate_limited' ? t('auth.tooManyAttempts') : mode === 'reset' ? t('auth.resetError') : t('common.error'));
      return;
    }
    router.push({ pathname: '/verify', params: { email: value, mode } });
  }

  const footerError = passwordError ?? (configured && consentMissing && !consent.accepted ? t('auth.acceptFirst') : null);
  const primary = mode === 'signin' ? signInWithPassword : sendCode;
  const title = mode === 'signin' ? t('auth.signInTitle') : mode === 'signup' ? t('auth.signUpTitle') : t('auth.resetTitle');
  const subtitle = mode === 'signin' ? t('auth.signInSubtitle') : mode === 'signup' ? t('auth.signUpSubtitle') : t('auth.resetSubtitle');

  return (
    <Screen
      footer={
        <>
          {/* Onaylar düğmenin hemen üstünde: kaydırılan içerikte kalınca alttaki sabit düğmenin arkasında kesiliyordu. */}
          {/* Şifre hatası da burada: küçük telefonda şifre kutusunun altı bu bölümün arkasında kalıyor. */}
          {footerError && (
            <Text variant="caption" color="danger" accessibilityRole="alert">
              {footerError}
            </Text>
          )}
          {configured && <ConsentBox value={consent} onChange={setConsent} />}
          <Button
            title={mode === 'signin' ? t('auth.signInWithPassword') : t('auth.sendCode')}
            onPress={primary}
            loading={loading}
            disabled={!configured}
          />
        </>
      }>
      <StepHeader step={1} total={mode === 'signin' ? 1 : 3} title={title} subtitle={subtitle} />
      {configured && (
        <View style={styles.social}>
          {appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={Radius.lg}
              style={styles.appleButton}
              onPress={() => social(signInWithApple)}
            />
          )}
          <Button
            title={t('auth.continueWithGoogle')}
            icon="logo-google"
            variant="secondary"
            disabled={loading}
            onPress={() => social(signInWithGoogle)}
          />
          <Text variant="caption" color="textMuted" style={styles.or}>
            {t('auth.orWithEmail')}
          </Text>
        </View>
      )}
      {configured ? (
        <TextField
          label={t('auth.emailLabel')}
          placeholder={t('auth.emailPlaceholder')}
          value={email}
          onChangeText={setEmail}
          error={error}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType={mode === 'signin' ? 'next' : 'send'}
          onSubmitEditing={mode === 'signin' ? undefined : sendCode}
        />
      ) : null}
      {configured && mode === 'signin' && (
        <TextField
          label={t('auth.passwordLabel')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={signInWithPassword}
        />
      )}
      {configured ? (
        <View style={styles.links}>
          {mode === 'signin' && <Button title={t('auth.forgotPassword')} variant="ghost" onPress={() => switchMode('reset')} />}
          <Button
            title={mode === 'signup' ? t('auth.haveAccount') : mode === 'signin' ? t('auth.noAccount') : t('auth.backToSignIn')}
            variant="ghost"
            onPress={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
          />
        </View>
      ) : (
        <Text variant="body" color="warning">
          {t('auth.notConfigured')}
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  social: { gap: Spacing.sm },
  appleButton: { height: 52, width: '100%' },
  links: { gap: Spacing.xs },
  or: { textAlign: 'center', marginTop: Spacing.xs },
});
