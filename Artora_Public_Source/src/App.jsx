import { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { useLanguage } from './LanguageContext';
import Gallery from './pages/Gallery';
import Artists from './pages/Artists';
import Workshops from './pages/Workshops';
import Auth from './pages/Auth';
import Profile from './pages/Profile';
import ArtistDashboard from './pages/ArtistDashboard';
import AdminDashboard from './pages/AdminDashboard';
import './App.css';

const imageUrl = (name) => {
  if (!name) {
    return `${import.meta.env.BASE_URL}images/hero.jpg`;
  }

  if (name.startsWith('https://') || name.startsWith('http://')) {
    return name;
  }

  return `${import.meta.env.BASE_URL}images/${name}`;
};

const validPages = [
  'home',
  'gallery',
  'artists',
  'workshops',
  'cart',
  'login',
  'profile',
  'artist-dashboard',
  'admin-dashboard',
];

function getPage() {
  const hash = window.location.hash.slice(1);

  if (hash.includes('access_token=') || hash.includes('error=')) {
    return 'home';
  }

  return hash || 'home';
}

function App() {
  const { t, isArabic, toggleLanguage } = useLanguage();

  const [page, setPage] = useState(getPage);
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [notice, setNotice] = useState('');

  const [artworks, setArtworks] = useState([]);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState('');

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('artora-cart'));

      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const navigation = [
    ['home', t('Home', 'الرئيسية')],
    ['gallery', t('Gallery', 'المعرض')],
    ['artists', t('Artists', 'الفنانون')],
    ['workshops', t('Workshops', 'ورش العمل')],
  ];

  function formatPrice(price) {
    return isArabic
      ? `${Number(price).toFixed(2)} ر.س`
      : `SAR ${Number(price).toFixed(2)}`;
  }

  useEffect(() => {
    const handleHash = () => {
      setPage(getPage());
      window.scrollTo(0, 0);
    };

    window.addEventListener('hashchange', handleHash);

    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  useEffect(() => {
    if (page !== 'home') return;

    let active = true;

    async function loadHomeArtworks() {
      setHomeLoading(true);
      setHomeError('');

      try {
        const { data, error } = await supabase
          .from('artworks')
          .select('*')
          .eq('status', 'published')
          .order('created_at', { ascending: false })
          .limit(6);

        if (error) throw error;

        const records = data || [];

        const ids = [...new Set(records.map((art) => art.artist_id))];

        let artists = [];

        if (ids.length > 0) {
          const result = await supabase
            .from('profiles')
            .select('id, name')
            .in('id', ids);

          if (result.error) throw result.error;
          artists = result.data || [];
        }

        if (active) {
          setArtworks(
            records.map((art) => ({
              ...art,
              price: Number(art.price),
              image: art.image_url,
              artist:
                artists.find((person) => person.id === art.artist_id)?.name ||
                'Independent artist',
            }))
          );
        }
      } catch (error) {
        if (active) {
          setHomeError(error.message || 'Unable to load artworks.');
        }
      } finally {
        if (active) {
          setHomeLoading(false);
        }
      }
    }

    loadHomeArtworks();

    return () => {
      active = false;
    };
  }, [page]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);

      if (!currentSession) {
        setUser(null);
        setProfileError('');
        setAuthLoading(false);
      } else if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        setAuthLoading(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!session?.user) {
        setUser(null);
        return;
      }

      setAuthLoading(true);
      setProfileError('');

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, name, bio, role, avatar_url')
          .eq('id', session.user.id)
          .single();

        if (error) throw error;

        if (active) {
          setUser({
            ...data,
            email: session.user.email,
          });
        }
      } catch (error) {
        if (active) {
          setUser(null);
          setProfileError(error.message || 'Unable to load your profile.');
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (
      !authLoading &&
      user &&
      user.id === session?.user?.id &&
      page === 'login'
    ) {
      window.location.hash =
        user.role === 'admin'
          ? 'admin-dashboard'
          : user.role === 'artist'
          ? 'artist-dashboard'
          : 'profile';
    }
  }, [user, session, authLoading, page]);

  useEffect(() => {
    try {
      localStorage.setItem('artora-cart', JSON.stringify(cart));
    } catch {
      // Keep cart available during this session
    }
  }, [cart]);

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(''), 4000);

    return () => clearTimeout(timer);
  }, [notice]);

  async function handleAuth({ name, email, password, role, isSignUp }) {
    if (isSignUp) {
      if (!name.trim()) {
        throw new Error(
          t('Please enter your full name.', 'يرجى إدخال اسمك الكامل.')
        );
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
            role: role === 'artist' ? 'artist' : 'customer',
          },
          emailRedirectTo: window.location.origin + window.location.pathname,
        },
      });

      if (error) throw error;

      if (!data.session) {
        return t(
          'Check your email to confirm your account, then sign in.',
          'تحقق من بريدك الإلكتروني لتأكيد حسابك ثم سجل الدخول.'
        );
      }

      setNotice(t('Welcome to Artora!', 'أهلًا بك في أرتورا!'));
      return null;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    setNotice(t('Signed in successfully!', 'تم تسجيل الدخول بنجاح!'));

    return null;
  }

  async function updateProfile(data) {
    if (!session?.user || !user) {
      throw new Error(t('Please sign in first.', 'يرجى تسجيل الدخول أولًا.'));
    }

    const name = data.name.trim();

    if (!name) {
      throw new Error(t('Please enter your name.', 'يرجى إدخال اسمك.'));
    }

    const { data: updated, error } = await supabase
      .from('profiles')
      .update({
        name,
        bio: data.bio,
      })
      .eq('id', session.user.id)
      .select('id, name, bio, role, avatar_url')
      .single();

    if (error) throw error;

    setUser((prev) =>
      prev?.id === updated.id ? { ...prev, ...updated } : prev
    );

    setNotice(
      t('Profile updated successfully!', 'تم تحديث الملف الشخصي بنجاح!')
    );
  }

  async function logout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setNotice(error.message);
      return;
    }

    setUser(null);
    setSession(null);

    setNotice(t('Signed out successfully.', 'تم تسجيل الخروج بنجاح.'));

    window.location.hash = 'home';
  }

  function addToCart(art) {
    setCheckoutError('');

    if (cart.some((item) => item.id === art.id)) {
      setNotice(
        t(
          'This artwork is already in your cart.',
          'هذه اللوحة موجودة في سلتك بالفعل.'
        )
      );
      return;
    }

    setCart((prev) =>
      prev.some((item) => item.id === art.id) ? prev : [...prev, art]
    );

    setNotice(t('Artwork added to your cart!', 'تمت إضافة اللوحة إلى السلة!'));
  }

  function removeFromCart(id) {
    setCheckoutError('');

    setCart((prev) => prev.filter((item) => item.id !== id));
  }

  const total = cart.reduce((sum, item) => sum + Number(item.price), 0);

  const currentUser = user?.id === session?.user?.id ? user : null;

  const protectedPage = [
    'profile',
    'artist-dashboard',
    'admin-dashboard',
  ].includes(page);

  const canShowAccount = !authLoading && !profileError;

  async function checkout() {
    if (checkoutLoading) return;

    setCheckoutError('');

    if (!currentUser) {
      setNotice(
        t(
          'Please sign in before checkout.',
          'يرجى تسجيل الدخول قبل إتمام الطلب.'
        )
      );

      window.location.hash = 'login';
      return;
    }

    if (cart.length === 0) {
      setCheckoutError(t('Your cart is empty.', 'سلة مشترياتك فارغة.'));

      return;
    }

    const artworkIds = cart.map((item) => item.id);

    const confirmed = window.confirm(
      t(
        'Complete this demo order? No real payment will be collected.',
        'هل تريد إتمام الطلب التجريبي؟ لن يتم خصم أي مبلغ حقيقي.'
      )
    );

    if (!confirmed) return;

    setCheckoutLoading(true);

    try {
      const { data, error } = await supabase.rpc('checkout_artworks', {
        p_artwork_ids: artworkIds,
      });

      if (error) throw error;

      if (!data) {
        throw new Error(t('Unable to create the order.', 'تعذر إنشاء الطلب.'));
      }

      setCart((prev) => prev.filter((item) => !artworkIds.includes(item.id)));

      setNotice(
        t('Your order has been placed successfully!', 'تم إتمام طلبك بنجاح!')
      );

      window.location.hash = 'profile';
    } catch (error) {
      setCheckoutError(
        error.message ||
          t('Unable to complete your order.', 'تعذر إتمام الطلب.')
      );
    } finally {
      setCheckoutLoading(false);
    }
  }

  return (
    <div className="app">
      <header className="navbar">
        <a className="logo" href="#home" dir="ltr">
          artora.
        </a>

        <nav>
          {navigation.map(([value, label]) => (
            <a
              key={value}
              href={`#${value}`}
              className={page === value ? 'active-nav' : ''}
              aria-current={page === value ? 'page' : undefined}
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="language-btn"
            onClick={toggleLanguage}
            aria-label={t('Switch to Arabic', 'التبديل إلى الإنجليزية')}
            style={{
              background: '#f2e6ef',
              color: '#69556d',
              border: '1px solid #ebcbd6',
              borderRadius: '20px',
              padding: '9px 14px',
              fontSize: '13px',
              fontWeight: '600',
            }}
          >
            {isArabic ? 'EN' : 'العربية'}
          </button>

          <a className="cart-link" href="#cart">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 3h2l2.5 12h12l2-9H6" />
              <circle cx="9" cy="20" r="1" />
              <circle cx="19" cy="20" r="1" />
            </svg>

            <span>
              {t('Cart', 'السلة')} ({cart.length})
            </span>
          </a>

          {authLoading ? (
            <span>{t('Loading...', 'جارٍ التحميل...')}</span>
          ) : currentUser ? (
            <>
              {currentUser.role === 'artist' && (
                <a href="#artist-dashboard">{t('Dashboard', 'لوحة التحكم')}</a>
              )}

              {currentUser.role === 'admin' && (
                <a href="#admin-dashboard">{t('Dashboard', 'لوحة الإدارة')}</a>
              )}

              <a className="primary-btn" href="#profile">
                {t('My profile', 'حسابي')}
              </a>
            </>
          ) : session ? (
            <button className="primary-btn" onClick={logout}>
              {t('Sign out', 'تسجيل الخروج')}
            </button>
          ) : (
            <a className="primary-btn" href="#login">
              {t('Sign in', 'تسجيل الدخول')}
            </a>
          )}
        </div>
      </header>

      {notice && (
        <div className="toast-message" role="status">
          {notice}
        </div>
      )}

      {page === 'home' && (
        <main>
          <section className="hero">
            <div className="hero-content">
              <span className="eyebrow">
                {t('THE ART OF DISCOVERY', 'فن الاكتشاف')}
              </span>

              <h1>
                {t('Find art that', 'اكتشف فنًا')}
                <br />
                {t('speaks to you.', 'يشبهك.')}
              </h1>

              <p>
                {t(
                  'Discover original artwork, meet artists, and create something beautiful.',
                  'اكتشف أعمالًا فنية مميزة، وتعرّف على الفنانين، واصنع شيئًا جميلًا.'
                )}
              </p>

              <a className="primary-btn" href="#gallery">
                {t('Explore gallery', 'استكشف المعرض')}
              </a>
            </div>

            <div className="hero-art">
              <div className="art-frame">
                <img
                  className="home-hero-image"
                  src={imageUrl('hero.jpg')}
                  alt={t('Featured artwork', 'لوحة فنية مميزة')}
                />
              </div>
            </div>
          </section>

          <section className="section">
            <h2>{t('Discover the collection', 'اكتشف المجموعة الفنية')}</h2>

            <p>
              {t(
                'Original pieces from independent artists.',
                'أعمال فنية أصلية من فنانين مستقلين.'
              )}
            </p>

            {homeLoading && (
              <p>{t('Loading artworks...', 'جارٍ تحميل اللوحات...')}</p>
            )}

            {homeError && <p role="alert">{homeError}</p>}

            {!homeLoading && !homeError && artworks.length === 0 && (
              <div className="gallery-empty">
                <h2>
                  {t('No artworks published yet', 'لا توجد لوحات منشورة بعد')}
                </h2>

                <p>
                  {t(
                    'New artworks will appear here soon.',
                    'ستظهر أعمال فنية جديدة هنا قريبًا.'
                  )}
                </p>
              </div>
            )}

            {!homeLoading && !homeError && (
              <div className="art-grid">
                {artworks.map((art) => (
                  <article className="art-card" key={art.id}>
                    <a href="#gallery">
                      <img
                        className="home-art-image"
                        src={imageUrl(art.image)}
                        alt={art.title}
                        loading="lazy"
                      />
                    </a>

                    <div className="art-info">
                      <h3>{art.title}</h3>

                      <p>
                        {art.artist === 'Independent artist'
                          ? t('Independent artist', 'فنان مستقل')
                          : art.artist}
                      </p>

                      <strong>{formatPrice(art.price)}</strong>

                      <button
                        className="gallery-add"
                        onClick={() => addToCart(art)}
                      >
                        {t('Add to cart', 'أضف إلى السلة')}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {artworks.length > 0 && !homeLoading && !homeError && (
              <div
                style={{
                  textAlign: 'center',
                  marginTop: '30px',
                }}
              >
                <a className="primary-btn" href="#gallery">
                  {t('View all artworks', 'عرض جميع اللوحات')}
                </a>
              </div>
            )}
          </section>

          <section className="section banner">
            <h2>{t('Meet our artists', 'تعرّف على فنانينا')}</h2>

            <p>
              {t(
                'Discover the people behind the art.',
                'اكتشف المبدعين خلف هذه الأعمال الفنية.'
              )}
            </p>

            <a className="primary-btn" href="#artists">
              {t('Explore artists', 'استكشف الفنانين')}
            </a>
          </section>

          <section className="section banner workshop-banner">
            <h2>{t('Learn. Create. Inspire.', 'تعلّم. أبدع. ألهم.')}</h2>

            <p>
              {t(
                'Join creative workshops with talented artists.',
                'انضم إلى ورش عمل إبداعية مع فنانين موهوبين.'
              )}
            </p>

            <a className="primary-btn" href="#workshops">
              {t('Explore workshops', 'استكشف ورش العمل')}
            </a>
          </section>
        </main>
      )}

      {page === 'gallery' && <Gallery onAddToCart={addToCart} />}

      {page === 'artists' && <Artists />}

      {page === 'workshops' && <Workshops />}

      {page === 'cart' && (
        <main className="cart-page">
          <h1>{t('Your shopping cart', 'سلة مشترياتك')}</h1>

          {cart.length === 0 ? (
            <div className="empty-cart">
              <h2>{t('Your cart is empty', 'سلتك فارغة')}</h2>

              <p>
                {t(
                  'Discover artwork you will love.',
                  'اكتشف أعمالًا فنية ستنال إعجابك.'
                )}
              </p>

              <a className="primary-btn" href="#gallery">
                {t('Explore gallery', 'استكشف المعرض')}
              </a>
            </div>
          ) : (
            <div className="cart-layout">
              <div className="cart-items">
                {cart.map((item) => (
                  <article className="cart-item" key={item.id}>
                    <img
                      src={imageUrl(item.image_url || item.image)}
                      alt={item.title}
                    />

                    <div className="cart-item-info">
                      <h3>{item.title}</h3>
                      <p>{item.artist}</p>

                      <strong>{formatPrice(item.price)}</strong>
                    </div>

                    <button
                      className="remove-btn"
                      disabled={checkoutLoading}
                      onClick={() => removeFromCart(item.id)}
                    >
                      {t('Remove', 'إزالة')}
                    </button>
                  </article>
                ))}
              </div>

              <aside className="order-summary">
                <h2>{t('Order summary', 'ملخص الطلب')}</h2>

                <p>
                  {t('Items', 'عدد المنتجات')}: {cart.length}
                </p>

                <hr />

                <h3>
                  {t('Estimated total', 'الإجمالي التقديري')}:{' '}
                  {formatPrice(total)}
                </h3>

                <p
                  style={{
                    fontSize: '13px',
                    opacity: 0.8,
                    marginBottom: '15px',
                  }}
                >
                  {t(
                    'Demo checkout. No real payment is collected. Final prices are calculated from the database.',
                    'شراء تجريبي دون دفع حقيقي. يتم احتساب الأسعار النهائية من قاعدة البيانات.'
                  )}
                </p>

                {checkoutError && (
                  <p
                    role="alert"
                    style={{
                      color: '#a34c60',
                      background: '#fae4e8',
                      borderRadius: '10px',
                      padding: '12px',
                    }}
                  >
                    {checkoutError}
                  </p>
                )}

                <button
                  className="primary-btn"
                  onClick={checkout}
                  disabled={checkoutLoading || authLoading}
                >
                  {checkoutLoading
                    ? t('Processing order...', 'جارٍ إتمام الطلب...')
                    : t('Checkout', 'إتمام الطلب')}
                </button>
              </aside>
            </div>
          )}
        </main>
      )}

      {page === 'login' && !session && !authLoading && (
        <Auth onAuth={handleAuth} />
      )}

      {(protectedPage || page === 'login') && authLoading && (
        <main className="placeholder-page">
          <h1>{t('Loading your account...', 'جارٍ تحميل حسابك...')}</h1>

          <p>{t('Please wait.', 'يرجى الانتظار.')}</p>
        </main>
      )}

      {(protectedPage || page === 'login') && !authLoading && profileError && (
        <main className="placeholder-page">
          <h1>{t('Unable to load your account', 'تعذر تحميل حسابك')}</h1>

          <p>{profileError}</p>

          <button className="primary-btn" onClick={logout}>
            {t('Sign out', 'تسجيل الخروج')}
          </button>
        </main>
      )}

      {page === 'profile' && canShowAccount && (
        <Profile
          key={currentUser?.id || 'guest'}
          user={currentUser}
          onUpdate={updateProfile}
          onLogout={logout}
        />
      )}

      {page === 'artist-dashboard' &&
        canShowAccount &&
        (currentUser?.role === 'artist' ? (
          <ArtistDashboard key={currentUser.id} />
        ) : (
          <main className="placeholder-page">
            <h1>{t('Artist access required', 'هذه الصفحة مخصصة للفنانين')}</h1>

            <p>
              {t(
                'This page is available to artist accounts only.',
                'يجب تسجيل الدخول بحساب فنان للوصول إلى هذه الصفحة.'
              )}
            </p>

            <a
              className="primary-btn"
              href={currentUser ? '#profile' : '#login'}
            >
              {currentUser
                ? t('My profile', 'حسابي')
                : t('Sign in', 'تسجيل الدخول')}
            </a>
          </main>
        ))}

      {page === 'admin-dashboard' &&
        canShowAccount &&
        (currentUser?.role === 'admin' ? (
          <AdminDashboard key={currentUser.id} />
        ) : (
          <main className="placeholder-page">
            <h1>
              {t('Administrator access required', 'هذه الصفحة مخصصة للإدارة')}
            </h1>

            <p>
              {t(
                'You do not have permission to access this page.',
                'ليس لديك صلاحية الوصول إلى هذه الصفحة.'
              )}
            </p>

            <a
              className="primary-btn"
              href={currentUser ? '#profile' : '#login'}
            >
              {currentUser
                ? t('My profile', 'حسابي')
                : t('Sign in', 'تسجيل الدخول')}
            </a>
          </main>
        ))}

      {!validPages.includes(page) && (
        <main className="placeholder-page">
          <h1>{t('Page not found', 'الصفحة غير موجودة')}</h1>

          <a className="primary-btn" href="#home">
            {t('Back to home', 'العودة للرئيسية')}
          </a>
        </main>
      )}

      <footer>
        <h2 dir="ltr">artora.</h2>

        <p>{t('Where art comes to life.', 'حيث ينبض الفن بالحياة.')}</p>

        <small>© 2026 Artora</small>
      </footer>
    </div>
  );
}

export default App;
