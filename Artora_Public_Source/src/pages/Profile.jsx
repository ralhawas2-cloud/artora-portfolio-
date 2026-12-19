import { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useLanguage } from '../LanguageContext';
import './Profile.css';

export default function Profile({ user, onUpdate, onLogout }) {
  const { t, isArabic } = useLanguage();

  const [tab, setTab] = useState('details');
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [bookings, setBookings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const roles = {
    artist: t('Artist', 'فنان'),
    admin: t('Administrator', 'مسؤول الإدارة'),
    customer: t('Art Lover', 'محب للفن'),
  };

  const statuses = {
    confirmed: t('Confirmed', 'مؤكد'),
    cancelled: t('Cancelled', 'ملغى'),
    pending: t('Pending', 'قيد الانتظار'),
    completed: t('Completed', 'مكتمل'),
  };

  function formatPrice(price) {
    return isArabic
      ? `${Number(price).toFixed(2)} ر.س`
      : `SAR ${Number(price).toFixed(2)}`;
  }

  useEffect(() => {
    setName(user?.name || '');
    setBio(user?.bio || '');
  }, [user]);

  useEffect(() => {
    if (user?.id && tab === 'bookings') {
      loadBookings();
    }

    if (user?.id && tab === 'orders') {
      loadOrders();
    }
  }, [user?.id, tab]);

  async function loadBookings() {
    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(
          `
          id,
          status,
          created_at,
          workshop_id,
          workshops (
            title,
            description,
            workshop_date,
            price,
            image_url
          )
        `
        )
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setBookings(data || []);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadOrders() {
    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setOrders(data || []);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function cancelBooking(workshopId) {
    if (saving) return;

    if (
      !window.confirm(t('Cancel this booking?', 'هل تريد إلغاء هذا الحجز؟'))
    ) {
      return;
    }

    setSaving(true);
    setMessage('');
    setError('');

    try {
      const { data, error } = await supabase.rpc('cancel_workshop_booking', {
        p_workshop_id: workshopId,
      });

      if (error) throw error;

      if (!data) {
        throw new Error(t('No active booking found.', 'لا يوجد حجز نشط.'));
      }

      await loadBookings();

      setMessage(t('Booking cancelled successfully.', 'تم إلغاء الحجز بنجاح.'));
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveProfile(e) {
    e.preventDefault();

    if (saving) return;

    setSaving(true);
    setMessage('');
    setError('');

    try {
      await onUpdate({
        name: name.trim(),
        bio: bio.trim(),
      });

      setMessage(
        t('Profile updated successfully.', 'تم تحديث الملف الشخصي بنجاح.')
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function changeTab(value) {
    setMessage('');
    setError('');
    setTab(value);
  }

  function formatDate(value) {
    if (!value) {
      return t('Date unavailable', 'التاريخ غير متاح');
    }

    return new Date(value).toLocaleDateString(
      isArabic ? 'ar-SA-u-ca-gregory' : 'en-GB',
      {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }
    );
  }

  if (!user) {
    return (
      <main className="profile-page">
        <div className="profile-empty">
          <h1>{t('Welcome to Artora', 'أهلًا بك في أرتورا')}</h1>

          <p>
            {t(
              'Please sign in to view your profile.',
              'يرجى تسجيل الدخول لعرض ملفك الشخصي.'
            )}
          </p>

          <a className="primary-btn" href="#login">
            {t('Sign in', 'تسجيل الدخول')}
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="profile-page">
      <section className="profile-header">
        <div className="profile-avatar">
          {(user.name || user.email || 'U').charAt(0).toUpperCase()}
        </div>

        <h1>{user.name || t('Artora Member', 'عضو أرتورا')}</h1>

        <p style={{ direction: 'ltr', textAlign: 'start' }}>{user.email}</p>

        <span>{roles[user.role] || roles.customer}</span>
      </section>

      <div className="profile-layout">
        <aside className="profile-sidebar">
          <button
            className={tab === 'details' ? 'profile-active' : ''}
            onClick={() => changeTab('details')}
          >
            {t('My profile', 'ملفي الشخصي')}
          </button>

          <button
            className={tab === 'orders' ? 'profile-active' : ''}
            onClick={() => changeTab('orders')}
          >
            {t('My orders', 'طلباتي')}
          </button>

          <button
            className={tab === 'bookings' ? 'profile-active' : ''}
            onClick={() => changeTab('bookings')}
          >
            {t('My bookings', 'حجوزاتي')}
          </button>

          {user.role === 'artist' && (
            <a href="#artist-dashboard">
              {t('Artist dashboard', 'لوحة تحكم الفنان')}
            </a>
          )}

          {user.role === 'admin' && (
            <a href="#admin-dashboard">
              {t('Admin dashboard', 'لوحة الإدارة')}
            </a>
          )}

          <button onClick={onLogout} disabled={saving}>
            {t('Sign out', 'تسجيل الخروج')}
          </button>
        </aside>

        <section className="profile-content">
          {tab === 'details' && (
            <>
              <h2>{t('Personal information', 'المعلومات الشخصية')}</h2>

              <form className="profile-form" onSubmit={saveProfile}>
                <label>
                  {t('Full name', 'الاسم الكامل')}

                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>

                <label>
                  {t('Email address', 'البريد الإلكتروني')}

                  <input value={user.email || ''} dir="ltr" disabled />
                </label>

                <label>
                  {t('About me', 'نبذة عني')}

                  <textarea
                    rows="5"
                    value={bio}
                    placeholder={t(
                      'Tell us about yourself...',
                      'حدثنا عن نفسك...'
                    )}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </label>

                <button className="primary-btn" type="submit" disabled={saving}>
                  {saving
                    ? t('Saving...', 'جارٍ الحفظ...')
                    : t('Save changes', 'حفظ التعديلات')}
                </button>
              </form>
            </>
          )}

          {tab === 'bookings' && (
            <>
              <h2>{t('My bookings', 'حجوزاتي')}</h2>

              {loading && (
                <p>{t('Loading bookings...', 'جارٍ تحميل الحجوزات...')}</p>
              )}

              {!loading && !error && bookings.length === 0 && (
                <div className="profile-empty">
                  <h3>{t('No bookings yet', 'لا توجد حجوزات بعد')}</h3>

                  <p>
                    {t(
                      'Discover your next art workshop.',
                      'اكتشف ورشتك الفنية القادمة.'
                    )}
                  </p>

                  <a className="primary-btn" href="#workshops">
                    {t('Explore workshops', 'استكشف ورش العمل')}
                  </a>
                </div>
              )}

              {!loading &&
                !error &&
                bookings.map((booking) => (
                  <article className="profile-card" key={booking.id}>
                    {booking.workshops?.image_url && (
                      <img
                        src={booking.workshops.image_url}
                        alt={booking.workshops.title}
                        style={{
                          width: '160px',
                          maxWidth: '100%',
                          height: '110px',
                          objectFit: 'cover',
                          borderRadius: '12px',
                          marginBottom: '15px',
                        }}
                      />
                    )}

                    <h3>
                      {booking.workshops?.title ||
                        t('Art workshop', 'ورشة فنية')}
                    </h3>

                    <p>{booking.workshops?.description}</p>

                    <p>
                      {t('Date', 'التاريخ')}:{' '}
                      {formatDate(booking.workshops?.workshop_date)}
                    </p>

                    {booking.workshops?.price != null && (
                      <p>
                        {t('Price', 'السعر')}:{' '}
                        {formatPrice(booking.workshops.price)}
                      </p>
                    )}

                    <p
                      style={{
                        color:
                          booking.status === 'confirmed'
                            ? '#42734b'
                            : booking.status === 'cancelled'
                            ? '#a34c60'
                            : '#9a7841',
                      }}
                    >
                      {t('Status', 'الحالة')}:{' '}
                      {statuses[booking.status] || booking.status}
                    </p>

                    {booking.status !== 'cancelled' && (
                      <button
                        className="primary-btn"
                        disabled={saving}
                        onClick={() => cancelBooking(booking.workshop_id)}
                      >
                        {saving
                          ? t('Please wait...', 'يرجى الانتظار...')
                          : t('Cancel booking', 'إلغاء الحجز')}
                      </button>
                    )}
                  </article>
                ))}
            </>
          )}

          {tab === 'orders' && (
            <>
              <h2>{t('My orders', 'طلباتي')}</h2>

              {loading && (
                <p>{t('Loading orders...', 'جارٍ تحميل الطلبات...')}</p>
              )}

              {!loading && !error && orders.length === 0 && (
                <div className="profile-empty">
                  <h3>{t('No orders yet', 'لا توجد طلبات بعد')}</h3>

                  <p>
                    {t(
                      'Find something you love.',
                      'اكتشف أعمالًا فنية تناسب ذوقك.'
                    )}
                  </p>

                  <a className="primary-btn" href="#gallery">
                    {t('Explore gallery', 'استكشف المعرض')}
                  </a>
                </div>
              )}

              {!loading &&
                !error &&
                orders.map((order) => (
                  <article className="profile-card" key={order.id}>
                    <h3>
                      {t('Order', 'الطلب')} <bdi>#{order.id.slice(0, 8)}</bdi>
                    </h3>

                    <p>
                      {t('Date', 'التاريخ')}: {formatDate(order.created_at)}
                    </p>

                    <p>
                      {t('Total', 'الإجمالي')}: {formatPrice(order.total)}
                    </p>

                    <p
                      style={{
                        color:
                          order.status === 'completed'
                            ? '#42734b'
                            : order.status === 'cancelled'
                            ? '#a34c60'
                            : '#9a7841',
                      }}
                    >
                      {t('Status', 'الحالة')}:{' '}
                      {statuses[order.status] || order.status}
                    </p>

                    <small>
                      {t(
                        'Demo order — no real payment.',
                        'طلب تجريبي دون دفع حقيقي.'
                      )}
                    </small>
                  </article>
                ))}
            </>
          )}

          {message && (
            <p className="profile-message" role="status">
              {message}
            </p>
          )}

          {error && (
            <p
              className="profile-message"
              style={{ color: '#a34c60' }}
              role="alert"
            >
              {error}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
