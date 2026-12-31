import { canAutoFocus } from '../../utils/canAutoFocus';
import { avatarUrlFor } from '../../data/avatarPresets';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Hourglass,
  LogIn,
  Loader2,
  Mail,
  MessageSquare,
  Paperclip,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import SpecularButton from '../../components/shared/SpecularButton';
import CodeSlots from '../../components/shared/CodeSlots';
import { BrandLogo } from '../../components/shared/BrandLogo';
import { COUNTRY_CODES } from '../../data/mockData';
import { ACCESS_KEY_LENGTH, accessService } from '../../services/accessService';
import { useApp } from '../../store/AppContext';
import { validatePhoneNumber } from '../../utils/chatLogic';

const STEP_ORDER = ['welcome', 'phone', 'otp'] as const;
const EASE = [0.22, 1, 0.36, 1] as const;

const stepVariants: Variants = {
  enter: (dir: number) => ({ x: dir * 40, opacity: 0 }),
  center: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.5, ease: EASE },
  },
  exit: (dir: number) => ({
    x: dir * -40,
    opacity: 0,
    transition: { duration: 0.28, ease: [0.4, 0, 1, 1] },
  }),
};

const formVariants: Variants = {
  enter: { opacity: 0, y: 18, scale: 0.98 },
  center: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.2 } },
};

const scatterContainer: Variants = {
  enter: {},
  center: { transition: { staggerChildren: 0.085, delayChildren: 0.02 } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.2 } },
};

const scatterItem: Variants = {
  enter: ({ dx, dy }: { dx: number; dy: number }) => ({ x: dx, y: dy, scale: 0.25, opacity: 0 }),
  center: {
    x: 0,
    y: 0,
    scale: 1,
    opacity: 1,
    transition: { type: 'spring', stiffness: 150, damping: 18, mass: 0.9 },
  },
};

/** Piece of a form that flies out from the loading ring to its place. dx/dy = offset back to the ring centre. */
const Scatter: React.FC<{ dx?: number; dy: number; className?: string; children: React.ReactNode }> = ({
  dx = 0,
  dy,
  className,
  children,
}) => (
  <motion.div variants={scatterItem} custom={{ dx, dy }} className={className}>
    {children}
  </motion.div>
);

type Stage = 'select' | 'signin' | 'signup';

const CHOICES = [
  { id: 'signin' as const, title: 'Sign in', note: 'Use your number and access key', icon: LogIn, loading: 'Preparing sign in…' },
  { id: 'signup' as const, title: 'Sign up', note: 'Request access to the workspace', icon: UserPlus, loading: 'Setting up your request…' },
];

const fieldShell =
  'flex items-center rounded-[14px] bg-white/55 dark:bg-white/5 border border-[var(--cf-border)] transition-all focus-within:border-[var(--cf-primary)] focus-within:bg-white/80 dark:focus-within:bg-white/10 focus-within:ring-4 focus-within:ring-[var(--cf-primary)]/15';
const fieldInput =
  'flex-1 min-w-0 bg-transparent px-3 py-3 text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)]/70 focus:outline-none';
const primaryBtn =
  'w-full text-sm font-semibold';
const btnStyle: React.CSSProperties = {
  background: 'linear-gradient(100deg, #067A8F 0%, #0BA9C4 55%, #18C8E0 100%)',
  boxShadow: '0 14px 28px -10px rgba(11,169,196,0.55)',
  padding: '16px 24px',
};

const GradientButton: React.FC<{
  children: React.ReactNode;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
}> = ({ children, type = 'button', disabled, onClick }) => (
  <SpecularButton
    type={type}
    size="md"
    radius={16}
    tint="#0A8FA8"
    tintOpacity={1}
    textColor="#ffffff"
    lineColor="#D9FBFF"
    baseColor="#7FE9F8"
    idleIntensity={0.5}
    shineSize={14}
    shineFade={44}
    thickness={1.6}
    proximity={320}
    disabled={disabled}
    className={primaryBtn}
    style={btnStyle}
    onClick={onClick}
  >
    {children}
  </SpecularButton>
);

const FieldLabel: React.FC<{ htmlFor: string; children: React.ReactNode }> = ({ htmlFor, children }) => (
  <label htmlFor={htmlFor} className="block text-xs font-semibold text-[var(--cf-text)] mb-1.5">
    {children}
  </label>
);

const ErrorText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.p
    role="alert"
    initial={{ opacity: 0, y: -4 }}
    animate={{ opacity: 1, y: 0 }}
    className="mt-2 text-xs font-medium text-[var(--cf-error)]"
  >
    {children}
  </motion.p>
);

export const AuthFlow: React.FC = () => {
  const { auth, setAuthStep, setPendingPhone, completeOnboarding } = useApp();

  // Legacy persisted "profile" step no longer exists
  const [booted, setBooted] = useState(auth.step === 'welcome' || auth.step === 'profile');
  const step = !booted || auth.step === 'profile' ? 'welcome' : auth.step;
  useEffect(() => {
    if (auth.step === 'profile') setAuthStep('welcome');
  }, [auth.step, setAuthStep]);

  // Always begin on the first frame: a step left over from an earlier visit has no matching
  // local state (stage, inputs) and would show a half-built screen.
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (auth.step !== 'welcome') setAuthStep('welcome');
    setBooted(true);
  }, [auth.step, setAuthStep]);

  // Direction of travel between steps drives the slide direction
  const stepIndex = STEP_ORDER.indexOf(step);
  const prevIndexRef = useRef(stepIndex);
  const direction = stepIndex >= prevIndexRef.current ? 1 : -1;
  useEffect(() => {
    prevIndexRef.current = stepIndex;
  }, [stepIndex]);

  // Step 2: sign in / sign up
  const [stage, setStage] = useState<Stage>('select');
  const [choice, setChoice] = useState<'signin' | 'signup'>('signin');
  const [merging, setMerging] = useState(false);
  const choiceMeta = CHOICES.find((c) => c.id === choice);
  const [countryCode, setCountryCode] = useState(auth.pendingCountryCode || '+91');
  const [phoneInput, setPhoneInput] = useState(auth.pendingPhone || '');
  const [phoneError, setPhoneError] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [signupError, setSignupError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestSent, setRequestSent] = useState<null | { phone: string; code: string; already: boolean }>(null);

  // Step 3: access key
  const [showKey, setShowKey] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [keyStatus, setKeyStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [isVerifying, setIsVerifying] = useState(false);

  const chooseStage = (id: 'signin' | 'signup') => {
    setChoice(id);
    setPhoneError('');
    setSignupError('');
    setRequestSent(null);
    setMerging(true);
    window.setTimeout(() => {
      setStage(id);
      setMerging(false);
    }, 2400);
  };

  const goStage = (next: Stage) => {
    setRequestSent(null);
    setStage(next);
  };

  const goBackToSelect = () => {
    setPhoneError('');
    setSignupError('');
    setRequestSent(null);
    setStage('select');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = validatePhoneNumber(phoneInput, countryCode);
    if (!res.valid) {
      setPhoneError(res.error ?? 'Invalid mobile number');
      return;
    }
    setPhoneError('');
    setIsChecking(true);
    const lookup = await accessService.lookupNumber(countryCode, res.digits);
    setIsChecking(false);
    if (lookup.status === 'error') {
      setPhoneError(lookup.error);
      return;
    }
    if (lookup.status === 'suspended') {
      setPhoneError('This account is suspended. Please contact your admin.');
      return;
    }
    if (lookup.status === 'unknown') {
      setPhoneError('No account found for this number. Request access with Sign up.');
      return;
    }
    if (lookup.status === 'pending') {
      setPhoneError('Your access request is still under review. We will update you soon.');
      return;
    }
    setPendingPhone(countryCode, res.digits);
    setStage('signin');
    setKeyError('');
    setKeyStatus('idle');
    setShowKey(false);
    setAuthStep('otp');
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setSignupError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setSignupError('Please enter a valid work email.');
      return;
    }
    const res = validatePhoneNumber(phoneInput, countryCode);
    if (!res.valid) {
      setSignupError(res.error ?? 'Invalid mobile number');
      return;
    }
    setSignupError('');
    setIsSubmitting(true);
    const out = await accessService.requestAccess({
      name: fullName.trim(),
      email: email.trim(),
      countryCode,
      phone: res.digits,
    });
    setIsSubmitting(false);
    if (out.result === 'error') {
      setSignupError(out.error ?? 'Could not submit your request.');
      return;
    }
    if (out.result === 'already-registered') {
      setSignupError('This number already has a login. Switch to Sign in.');
      return;
    }
    setRequestSent({ phone: res.digits, code: countryCode, already: out.result === 'already-pending' });
  };

  const submitKey = async (key: string) => {
    if (key.length < ACCESS_KEY_LENGTH || isVerifying) return;
    setIsVerifying(true);
    const res = await accessService.verifyAccessKey(auth.pendingCountryCode, auth.pendingPhone, key);
    setIsVerifying(false);
    if (!res.verified) {
      setKeyError(res.error);
      setKeyStatus('error');
      return;
    }
    setKeyError('');
    setKeyStatus('success');
    const a = res.account;
    window.setTimeout(() => {
      completeOnboarding({
        name: a.name,
        employeeId: a.employeeId,
        department: a.department,
        designation: a.designation,
        about: `${a.designation} · ${a.department}`,
        isAdmin: a.isAdmin,
        accountId: a.id,
        avatarUrl: avatarUrlFor(a.avatar),
      });
    }, 1100);
  };

  const handleKeyChange = (code: string) => {
    if (code.length > 0) {
      setKeyError('');
      setKeyStatus('idle');
    }
  };

  const countrySelect = (id: string) => (
    <select
      id={id}
      value={countryCode}
      onChange={(e) => {
        setCountryCode(e.target.value);
        setPhoneError('');
        setSignupError('');
      }}
      aria-label="Country code"
      className="appearance-none bg-transparent pl-3.5 pr-2 py-3 text-sm font-mono-num font-semibold text-[var(--cf-primary-deep)] dark:text-[var(--cf-primary)] border-r border-[var(--cf-border)] focus:outline-none cursor-pointer"
    >
      {COUNTRY_CODES.map((c) => (
        <option key={c.code} value={c.code}>
          {c.flag} {c.code}
        </option>
      ))}
    </select>
  );

  return (
    <div className="h-[var(--app-h,100dvh)] lg:h-auto lg:min-h-screen relative overflow-hidden bg-[var(--cf-bg)] flex items-center justify-center lg:p-8">
      <div className="relative z-10 w-full max-w-5xl h-full rounded-none lg:rounded-[32px] cf-glass-strong overflow-hidden grid grid-cols-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-12 items-stretch lg:h-[590px] lg:max-h-[calc(100vh-48px)] lg:grid-rows-1 cf-scale-pop">
        {/* Left visual panel: artwork covers the whole panel edge to edge */}
        <div className="hidden lg:block lg:col-span-5 relative overflow-hidden min-h-0">
          <img
            src="/auth-hero.jpg"
            alt="Get in touch"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute top-4 left-4">
            <BrandLogo size="sm" tone="light" />
          </div>
        </div>

        {/* Right interactive auth card */}
        <div className="lg:col-span-7 px-6 sm:px-10 pt-[max(env(safe-area-inset-top,0px),20px)] pb-[max(env(safe-area-inset-bottom,0px),24px)] lg:px-12 lg:py-10 flex flex-col min-h-0 overflow-x-hidden overflow-y-auto cf-scroll">
          <div className="lg:hidden mb-4 shrink-0">
            <BrandLogo size="md" />
          </div>

          {/* Step progress */}
          <div className="max-w-md mx-auto w-full mb-4 lg:mb-7 flex shrink-0 items-center gap-2" aria-hidden="true">
            {STEP_ORDER.map((st, idx) => (
              <div key={st} className="relative h-1 flex-1 rounded-full bg-[var(--cf-text)]/10 overflow-hidden">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[var(--cf-primary)] to-[#3DDBF0]"
                  initial={false}
                  animate={{ width: idx <= stepIndex ? '100%' : '0%' }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            ))}
          </div>

          {/* Phones: the artwork sits above every step at the same size; it only shrinks if a form needs the room. */}
          <div className="lg:hidden h-[32dvh] shrink min-h-0 relative -mx-6 sm:-mx-10 -mt-3 mb-3" aria-hidden="true">
            <span className="absolute inset-x-8 inset-y-4 rounded-full bg-[radial-gradient(closest-side,rgba(24,200,224,0.28),transparent)]" />
            <img
              src="/login-crew.webp"
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain object-bottom [mask-image:linear-gradient(to_bottom,black_80%,transparent)]"
            />
          </div>

          <div className="grow shrink-0 lg:shrink lg:basis-0 flex flex-col relative">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                variants={stepVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="flex-1 flex flex-col"
              >
          {step === 'welcome' && (
            <div key="welcome" className="flex-1 flex flex-col justify-start lg:justify-between gap-4 lg:gap-10 max-w-md mx-auto w-full">
              <div>
                <h1 className="font-display text-4xl sm:text-[50px] leading-[1.04] font-extrabold tracking-tight text-[var(--cf-text)]">
                  Your workplace.
                  <br />
                  <span className="bg-gradient-to-r from-[var(--cf-primary-deep)] via-[var(--cf-primary)] to-[#3DDBF0] bg-clip-text text-transparent">
                    Connected.
                  </span>
                </h1>
                <p className="mt-3 lg:mt-5 text-[15px] leading-relaxed text-[var(--cf-text-muted)]">
                  Messaging, groups and files in one calm workspace.
                </p>
              </div>

              <ul className="divide-y divide-[var(--cf-text)]/10 border-y border-[var(--cf-text)]/10">
                {[
                  { icon: MessageSquare, label: 'Direct Chat', note: 'One-to-one, private' },
                  { icon: Users, label: 'Team Groups', note: 'By department' },
                  { icon: Paperclip, label: 'File Sharing', note: 'Docs & media' },
                ].map(({ icon: Icon, label, note }) => (
                  <li key={label} className="flex items-center gap-4 py-2.5 lg:py-4">
                    <Icon className="w-[18px] h-[18px] text-[var(--cf-primary)] shrink-0" strokeWidth={2} />
                    <span className="text-sm font-semibold text-[var(--cf-text)]">{label}</span>
                    <span className="ml-auto text-sm text-[var(--cf-text-muted)]">{note}</span>
                  </li>
                ))}
              </ul>

              <div>
                <SpecularButton
                  size="md"
                  radius={16}
                  tint="#0A8FA8"
                  tintOpacity={1}
                  textColor="#ffffff"
                  lineColor="#D9FBFF"
                  baseColor="#7FE9F8"
                  idleIntensity={0.5}
                  shineSize={14}
                  shineFade={44}
                  thickness={1.6}
                  proximity={320}
                  className="w-full text-sm font-semibold"
                  style={{
                    background: 'linear-gradient(100deg, #067A8F 0%, #0BA9C4 55%, #18C8E0 100%)',
                    boxShadow: '0 14px 28px -10px rgba(11,169,196,0.55)',
                    padding: '17px 24px',
                  }}
                  onClick={() => setAuthStep('phone')}
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </SpecularButton>
                <p className="mt-4 flex items-center justify-center gap-2 text-xs text-[var(--cf-text-muted)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--cf-primary)] shrink-0" />
                  Private &amp; secure
                </p>
              </div>
            </div>
          )}

          {step === 'phone' && (
            <div key="phone" className="max-w-md mx-auto w-full flex-1 flex flex-col">
              <button
                type="button"
                onClick={() => (stage === 'select' ? setAuthStep('welcome') : goBackToSelect())}
                className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>

              <div className="relative mt-4 flex-1 flex flex-col">
                <AnimatePresence mode="wait" initial={false}>
                  {stage === 'select' && (
                    <motion.div
                      key="select"
                      className="flex-1 flex flex-col"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } }}
                      exit={{ opacity: 0, transition: { duration: 0.08 } }}
                    >
                      <motion.div
                        animate={merging ? { opacity: 0, y: -8 } : { opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: EASE }}
                      >
                        <h2 className="font-display text-[28px] leading-tight font-extrabold tracking-tight text-[var(--cf-text)]">
                          What would you
                          <br />
                          like to do?
                        </h2>
                        <p className="mt-2 text-sm text-[var(--cf-text-muted)]">Choose how you want to continue.</p>
                      </motion.div>

                      <div className="relative mt-4 lg:mt-7 h-[150px] lg:h-auto lg:flex-1 lg:max-h-[250px]">
                        <div className="grid grid-cols-2 gap-3.5 h-full">
                          {CHOICES.map((c, i) => (
                            <motion.button
                              key={c.id}
                              type="button"
                              disabled={!!merging}
                              onClick={() => chooseStage(c.id)}
                              initial={{ opacity: 0, y: 18 }}
                              animate={
                                merging
                                  ? {
                                      x: i === 0 ? '54%' : '-54%',
                                      y: 0,
                                      scale: 0.28,
                                      borderRadius: 999,
                                      opacity: 0,
                                      transition: { duration: 0.55, ease: [0.65, 0, 0.35, 1] },
                                    }
                                  : {
                                      x: 0,
                                      scale: 1,
                                      borderRadius: 24,
                                      opacity: 1,
                                      y: 0,
                                      transition: { delay: 0.08 + i * 0.09, duration: 0.5, ease: EASE },
                                    }
                              }
                              whileHover={merging ? undefined : { y: -4 }}
                              whileTap={merging ? undefined : { scale: 0.97 }}
                              className="group relative overflow-hidden text-left p-5 flex flex-col justify-between bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/10 shadow-[var(--cf-shadow-soft)] hover:border-[var(--cf-primary)]/50 max-lg:border-[var(--cf-primary)]/35 transition-colors will-change-transform"
                              style={{ borderRadius: 24 }}
                            >
                              <span className="pointer-events-none absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[var(--cf-primary)]/15 blur-2xl group-hover:bg-[var(--cf-primary)]/30 transition-colors" />
                              <span className="relative w-12 h-12 rounded-[16px] bg-gradient-to-br from-[var(--cf-primary)] to-[#3DDBF0] flex items-center justify-center shadow-[var(--cf-shadow-btn)]">
                                <c.icon className="w-5 h-5 text-white" />
                              </span>
                              <span className="relative">
                                <span className="block font-display text-xl font-extrabold text-[var(--cf-text)]">{c.title}</span>
                                <span className="mt-1 block text-xs leading-snug text-[var(--cf-text-muted)]">{c.note}</span>
                              </span>
                              <ArrowRight className="absolute top-5 right-5 w-4 h-4 text-[var(--cf-text-muted)] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                            </motion.button>
                          ))}
                        </div>

                        {/* Loading ring forms where the two cards meet */}
                        <AnimatePresence>
                          {merging && (
                            <motion.div
                              key="ring"
                              className="absolute inset-0 flex items-center justify-center pointer-events-none"
                              initial={{ opacity: 0, scale: 0.5 }}
                              animate={{ opacity: 1, scale: 1, transition: { delay: 0.35, type: 'spring', stiffness: 240, damping: 20 } }}
                              exit={{ opacity: 0, scale: 0.35, transition: { duration: 0.18, ease: [0.5, 0, 0.75, 0] } }}
                            >
                              <div className="relative w-28 h-28">
                                <span className="cf-ring-glow absolute inset-1 rounded-full bg-[var(--cf-primary)]/30 blur-xl" />
                                <span className="cf-ring-track absolute inset-0 rounded-full" />
                                <span className="cf-ring-spin absolute inset-0 rounded-full">
                                  <span className="cf-ring-head" />
                                </span>
                                <span className="cf-ring-spin-rev absolute inset-3 rounded-full" />
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  )}

                  {stage === 'signin' && (
                    <motion.div key="signin-wrap" variants={scatterContainer} initial="enter" animate="center" exit="exit" className="flex-1 flex flex-col lg:justify-center lg:pb-6">
                      <Scatter dy={170} dx={-40}>
                        <h2 className="font-display text-[34px] leading-tight font-extrabold tracking-tight text-[var(--cf-text)]">
                          Welcome back
                        </h2>
                      </Scatter>
                      <Scatter dy={128} dx={50}>
                        <p className="mt-2.5 text-[15px] text-[var(--cf-text-muted)]">
                          Enter the mobile number registered with your workspace.
                        </p>
                      </Scatter>
                      <div className="flex flex-col mt-5 lg:mt-9">
                    <motion.form
                      key="signin"
                                            onSubmit={handleSignIn}
                      noValidate
                      className="flex flex-col"
                    >
                      <Scatter dy={40}>
                        <FieldLabel htmlFor="auth-phone">Mobile number</FieldLabel>
                        <div className={`${fieldShell} [&_input]:py-4 [&_select]:py-4 [&_input]:text-base`}>
                          {countrySelect('auth-country')}
                          <input
                            id="auth-phone"
                            type="tel"
                            inputMode="numeric"
                            autoFocus={canAutoFocus()}
                            value={phoneInput}
                            onChange={(e) => {
                              setPhoneInput(e.target.value);
                              setPhoneError('');
                            }}
                            placeholder={countryCode === '+91' ? '98765 43210' : 'Mobile number'}
                            className={`${fieldInput} font-mono-num`}
                          />
                          <Phone className="w-4 h-4 mr-3.5 text-[var(--cf-text-muted)]" />
                        </div>
                        {phoneError && <ErrorText>{phoneError}</ErrorText>}
                      </Scatter>
                      <Scatter dy={-45} dx={30} className="mt-6">
                        <GradientButton type="submit" disabled={isChecking}>
                          {isChecking ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" /> Checking...
                            </>
                          ) : (
                            <>
                              Continue <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </GradientButton>
                      </Scatter>
                    </motion.form>
                      </div>
                    </motion.div>
                  )}

                  {stage === 'signup' && (
                    <motion.div key="signup-wrap" variants={scatterContainer} initial="enter" animate="center" exit="exit" className="flex-1 flex flex-col">
                      {requestSent ? (
                        <>
                    <motion.div
                      key="sent"
                      variants={formVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="flex flex-col items-center text-center h-full justify-center pb-4"
                    >
                      <div className="relative w-20 h-20 flex items-center justify-center">
                        <motion.span
                          className="absolute inset-0 rounded-full bg-[var(--cf-primary)]/15"
                          animate={{ scale: [1, 1.25, 1], opacity: [0.7, 0.2, 0.7] }}
                          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                        />
                        <motion.span
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                          className="relative w-14 h-14 rounded-full bg-gradient-to-br from-[var(--cf-primary)] to-[#3DDBF0] flex items-center justify-center shadow-[var(--cf-shadow-btn)]"
                        >
                          <Hourglass className="w-6 h-6 text-white" />
                        </motion.span>
                      </div>
                      <h3 className="mt-5 font-display text-xl font-bold text-[var(--cf-text)]">
                        {requestSent.already ? 'Already under review' : 'Held for review'}
                      </h3>
                      <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--cf-text-muted)]">
                        We will update you as soon as your login is created.
                      </p>
                      <p className="mt-4 text-xs text-[var(--cf-text-muted)]">
                        Request for{' '}
                        <span className="font-mono-num font-semibold text-[var(--cf-text)]">
                          {requestSent.code} {requestSent.phone}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => goStage('signin')}
                        className="mt-6 text-sm font-semibold text-[var(--cf-primary-deep)] dark:text-[var(--cf-primary)] hover:underline underline-offset-4"
                      >
                        Back to sign in
                      </button>
                    </motion.div>
                        </>
                      ) : (
                        <>
                          <Scatter dy={230} dx={-40}>
                            <h2 className="font-display text-[28px] leading-tight font-extrabold tracking-tight text-[var(--cf-text)]">
                              Request access
                            </h2>
                            <p className="mt-2 text-sm text-[var(--cf-text-muted)]">
                              Tell us who you are. We will create your login after review.
                            </p>
                          </Scatter>
                          <div className="lg:flex-1 flex flex-col mt-3 lg:mt-5">
                    <motion.form
                      key="signup"
                                            onSubmit={handleSignUp}
                      noValidate
                      className="flex flex-col lg:h-full"
                    >
                      <div className="space-y-2.5 lg:space-y-3.5">
                        <Scatter dy={150} dx={40}>
                          <FieldLabel htmlFor="su-name">Full name</FieldLabel>
                          <div className={fieldShell}>
                            <User className="w-4 h-4 ml-3.5 text-[var(--cf-text-muted)]" />
                            <input
                              id="su-name"
                              type="text"
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => {
                                setFullName(e.target.value);
                                setSignupError('');
                              }}
                              placeholder="Your name"
                              className={fieldInput}
                            />
                          </div>
                        </Scatter>
                        <Scatter dy={75} dx={-40}>
                          <FieldLabel htmlFor="su-email">Work email</FieldLabel>
                          <div className={fieldShell}>
                            <Mail className="w-4 h-4 ml-3.5 text-[var(--cf-text-muted)]" />
                            <input
                              id="su-email"
                              type="email"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => {
                                setEmail(e.target.value);
                                setSignupError('');
                              }}
                              placeholder="you@company.com"
                              className={fieldInput}
                            />
                          </div>
                        </Scatter>
                        <Scatter dy={0} dx={30}>
                          <FieldLabel htmlFor="su-phone">Mobile number</FieldLabel>
                          <div className={fieldShell}>
                            {countrySelect('su-country')}
                            <input
                              id="su-phone"
                              type="tel"
                              inputMode="numeric"
                              value={phoneInput}
                              onChange={(e) => {
                                setPhoneInput(e.target.value);
                                setSignupError('');
                              }}
                              placeholder={countryCode === '+91' ? '98765 43210' : 'Mobile number'}
                              className={`${fieldInput} font-mono-num`}
                            />
                          </div>
                        </Scatter>
                        {signupError && <ErrorText>{signupError}</ErrorText>}
                      </div>
                      <Scatter dy={-170} dx={30} className="lg:mt-auto pt-3 lg:pt-5">
                        <GradientButton type="submit" disabled={isSubmitting}>
                          {isSubmitting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" /> Sending...
                            </>
                          ) : (
                            <>
                              Request access <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </GradientButton>
                      </Scatter>
                    </motion.form>
                          </div>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}

          {step === 'otp' && (
            <div key="otp" className="max-w-md mx-auto w-full flex-1 flex flex-col">
              <button
                type="button"
                onClick={() => setAuthStep('phone')}
                disabled={keyStatus === 'success'}
                className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] transition-colors disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Change number
              </button>

              <div className="flex-1 flex flex-col pt-3 lg:pt-0 lg:justify-center lg:pb-6">
                <h2 className="text-center font-display text-[34px] leading-tight font-extrabold tracking-tight text-[var(--cf-text)]">
                  Enter your access key
                </h2>
                <p className="mt-2.5 text-center text-[15px] text-[var(--cf-text-muted)]">
                  Six-digit key assigned to{' '}
                  <span className="font-mono-num font-semibold text-[var(--cf-text)]">
                    {auth.pendingCountryCode} {auth.pendingPhone}
                  </span>
                </p>

                <div className="mt-8 mx-auto w-fit">
                  <CodeSlots
                    length={ACCESS_KEY_LENGTH}
                    status={keyStatus}
                    mask={!showKey}
                    autoFocus={canAutoFocus()}
                    className="cf-neon-code"
                    ariaLabel="Six-digit access key"
                    onChange={handleKeyChange}
                    onComplete={(code) => void submitKey(code)}
                    accentColor="#0BA9C4"
                    inkColor="#0BA9C4"
                    slotColor="#FFFFFF"
                    digitColor="#067A8F"
                    dangerColor="#E45B66"
                    slotSize={46}
                    gap={7}
                    radius={13}
                    bounce={0.25}
                    settle={0.32}
                    rise={10}
                    cascade={22}
                  />
                </div>

                <div className="mt-3 mx-auto flex items-center justify-between min-h-[22px]" style={{ width: ACCESS_KEY_LENGTH * 53 + 4 }}>
                  {keyError ? (
                    <ErrorText>{keyError}</ErrorText>
                  ) : isVerifying || keyStatus === 'success' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--cf-primary-deep)] dark:text-[var(--cf-primary)]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {keyStatus === 'success' ? 'Unlocking…' : 'Verifying…'}
                    </span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] transition-colors"
                  >
                    {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                </div>

                <div className="mt-10">
                  <p className="flex items-center justify-center gap-2 text-xs text-[var(--cf-text-muted)]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--cf-primary)] shrink-0" />
                    Lost your key? Contact your administrator.
                  </p>
                </div>
              </div>
            </div>
          )}

              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};
