import { useState } from 'react';
import { useLanguage } from '../LanguageContext';
import './Auth.css';

export default function Auth({ onAuth }) {
  const { t } = useLanguage();

  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('customer');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  function translateError(error) {
    const messages = {
      'Invalid login credentials': t(
        'Invalid email or password.',
        'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
      ),

      'Email not confirmed': t(
        'Please confirm your email first.',
        'يرجى تأكيد بريدك الإلكتروني أولًا.'
      ),

      'User already registered': t(
        'This email is already registered.',
        'هذا البريد الإلكتروني مسجل مسبقًا.'
      ),

      'email rate limit exceeded': t(
        'Too many email requests. Please try again later.',
        'تم تجاوز الحد المسموح لإرسال الرسائل. حاول لاحقًا.'
      ),
    };

    return (
      messages[error.message] ||
      error.message ||
      t('Something went wrong.', 'حدث خطأ، يرجى المحاولة مرة أخرى.')
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (loading) return;

    setMessage('');

    if (!onAuth) {
      setMessage(
        t(
          'Authentication is not connected yet.',
          'خدمة تسجيل الدخول غير متصلة.'
        )
      );

      return;
    }

    setLoading(true);

    try {
      const result = await onAuth({
        name,
        email,
        password,
        role,
        isSignUp,
      });

      if (result) {
        setMessage(result);
      }
    } catch (error) {
      setMessage(translateError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-art">
          <img
            src={`${import.meta.env.BASE_URL}images/hero.jpg`}
            alt={t('Featured artwork', 'لوحة فنية مميزة')}
          />

          <div className="auth-art-text">
            <h2>{t('Where creativity belongs.', 'هنا موطن الإبداع.')}</h2>

            <p>
              {t(
                'Discover, connect, and create with Artora.',
                'اكتشف وتواصل وأبدع مع أرتورا.'
              )}
            </p>
          </div>
        </section>

        <section className="auth-panel">
          <a className="auth-logo" href="#home" dir="ltr">
            artora.
          </a>

          <h1>
            {isSignUp
              ? t('Create your account', 'أنشئ حسابك')
              : t('Welcome back', 'أهلًا بعودتك')}
          </h1>

          <p>
            {isSignUp
              ? t('Join our creative community.', 'انضم إلى مجتمعنا الإبداعي.')
              : t(
                  'Sign in to continue your creative journey.',
                  'سجل الدخول لمواصلة رحلتك الإبداعية.'
                )}
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignUp && (
              <label>
                {t('Full name', 'الاسم الكامل')}

                <input
                  type="text"
                  placeholder={t('Your full name', 'أدخل اسمك الكامل')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  disabled={loading}
                  required
                />
              </label>
            )}

            <label>
              {t('Email address', 'البريد الإلكتروني')}

              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                dir="ltr"
                disabled={loading}
                required
              />
            </label>

            <label>
              {t('Password', 'كلمة المرور')}

              <div className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('Enter your password', 'أدخل كلمة المرور')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  minLength={6}
                  disabled={loading}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? t('Hide', 'إخفاء') : t('Show', 'إظهار')}
                </button>
              </div>
            </label>

            {isSignUp && (
              <div className="account-type">
                <span>{t('Account type', 'نوع الحساب')}</span>

                <div className="role-options">
                  <button
                    type="button"
                    disabled={loading}
                    className={role === 'customer' ? 'role-active' : ''}
                    onClick={() => setRole('customer')}
                  >
                    {t('Art Lover', 'محب للفن')}

                    <small>
                      {t(
                        'Discover and collect art',
                        'اكتشف الأعمال الفنية واقتنها'
                      )}
                    </small>
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    className={role === 'artist' ? 'role-active' : ''}
                    onClick={() => setRole('artist')}
                  >
                    {t('Artist', 'فنان')}

                    <small>
                      {t('Showcase and sell art', 'اعرض أعمالك الفنية وبعها')}
                    </small>
                  </button>
                </div>
              </div>
            )}

            {message && (
              <p className="auth-message" role="status">
                {message}
              </p>
            )}

            <button
              className="primary-btn auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading
                ? t('Please wait...', 'يرجى الانتظار...')
                : isSignUp
                ? t('Create account', 'إنشاء حساب')
                : t('Sign in', 'تسجيل الدخول')}
            </button>
          </form>

          <div className="auth-switch">
            {isSignUp
              ? t('Already have an account?', 'هل لديك حساب بالفعل؟')
              : t("Don't have an account?", 'ليس لديك حساب؟')}

            <button
              disabled={loading}
              onClick={() => {
                setIsSignUp(!isSignUp);
                setPassword('');
                setMessage('');
                setShowPassword(false);
              }}
            >
              {isSignUp
                ? t('Sign in', 'تسجيل الدخول')
                : t('Sign up', 'إنشاء حساب')}
            </button>
          </div>

          <a className="auth-back" href="#home">
            {t('← Back to home', 'العودة للرئيسية ←')}
          </a>
        </section>
      </div>
    </main>
  );
}
