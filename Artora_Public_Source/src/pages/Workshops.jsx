import { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useLanguage } from '../LanguageContext';
import './Workshops.css';

export default function Workshops() {
  const { t, isArabic } = useLanguage();

  const [workshops, setWorkshops] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [user, setUser] = useState(null);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const fallbackImage = `${import.meta.env.BASE_URL}images/hero.jpg`;

  const levelLabels = {
    Beginner: t('Beginner', 'مبتدئ'),
    Intermediate: t('Intermediate', 'متوسط'),
    Advanced: t('Advanced', 'متقدم'),
    'All levels': t('All levels', 'مناسب لجميع المستويات'),
  };

  function displayLevel(level) {
    return level ? levelLabels[level] || level : t('Art workshop', 'ورشة فنية');
  }

  function formatPrice(price) {
    return isArabic
      ? `${Number(price).toFixed(2)} ر.س`
      : `SAR ${Number(price).toFixed(2)}`;
  }

  function instructorName(name) {
    return name === 'Artora Artist' ? t('Artora Artist', 'فنان أرتورا') : name;
  }

  function displayDuration(duration) {
    if (!duration || !isArabic) return duration;

    const hours = String(duration)
      .trim()
      .match(/^(\d+(?:\.\d+)?)\s*hours?$/i);

    if (hours) {
      const value = Number(hours[1]);

      if (value === 1) return 'ساعة واحدة';
      if (value === 2) return 'ساعتان';
      if (value >= 3 && value <= 10 && Number.isInteger(value)) {
        return `${value} ساعات`;
      }

      return `${value} ساعة`;
    }

    return duration;
  }

  useEffect(() => {
    initialize();
  }, []);

  async function initialize() {
    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      const currentUser = data.session?.user || null;

      setUser(currentUser);

      await loadWorkshops();
      await loadBookings(currentUser?.id);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadWorkshops() {
    const { data, error } = await supabase
      .from('workshops')
      .select('*')
      .eq('status', 'published')
      .order('workshop_date', {
        ascending: true,
      });

    if (error) throw error;

    const records = data || [];

    const artistIds = [
      ...new Set(records.map((workshop) => workshop.artist_id)),
    ];

    let artists = [];

    if (artistIds.length > 0) {
      const result = await supabase
        .from('profiles')
        .select('id, name')
        .in('id', artistIds);

      if (result.error) throw result.error;

      artists = result.data || [];
    }

    setWorkshops(
      records.map((workshop) => ({
        ...workshop,

        instructor:
          artists.find((artist) => artist.id === workshop.artist_id)?.name ||
          'Artora Artist',

        price: Number(workshop.price),
      }))
    );
  }

  async function loadBookings(userId) {
    if (!userId) {
      setBookings([]);
      return;
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['pending', 'confirmed']);

    if (error) throw error;

    setBookings(data || []);
  }

  function getBooking(workshopId) {
    return bookings.find((booking) => booking.workshop_id === workshopId);
  }

  function isBooked(workshopId) {
    return Boolean(getBooking(workshopId));
  }

  function hasStarted(workshop) {
    return new Date(workshop.workshop_date).getTime() <= Date.now();
  }

  async function bookWorkshop(workshop) {
    if (!user) {
      window.location.hash = 'login';
      return;
    }

    if (saving) return;

    setSaving(true);
    setMessage('');

    try {
      const { data, error } = await supabase.rpc('book_workshop', {
        p_workshop_id: workshop.id,
      });

      if (error) throw error;

      setBookings((prev) => [
        ...prev.filter((item) => item.workshop_id !== workshop.id),
        {
          id: data,
          workshop_id: workshop.id,
          user_id: user.id,
          status: 'confirmed',
        },
      ]);

      setMessage(
        t('Your workshop has been booked successfully!', 'تم حجز الورشة بنجاح!')
      );
    } catch (error) {
      setMessage(
        error.message || t('Unable to book workshop.', 'تعذر حجز الورشة.')
      );
    } finally {
      setSaving(false);
    }
  }

  async function cancelBooking(workshopId) {
    if (!user || saving) return;

    if (
      !window.confirm(t('Cancel this booking?', 'هل تريد إلغاء هذا الحجز؟'))
    ) {
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { data, error } = await supabase.rpc('cancel_workshop_booking', {
        p_workshop_id: workshopId,
      });

      if (error) throw error;

      setBookings((prev) =>
        prev.filter((booking) => booking.workshop_id !== workshopId)
      );

      setMessage(
        data
          ? t('Your booking has been cancelled.', 'تم إلغاء حجزك بنجاح.')
          : t('No active booking found.', 'لا يوجد حجز نشط.')
      );
    } catch (error) {
      setMessage(
        error.message || t('Unable to cancel booking.', 'تعذر إلغاء الحجز.')
      );
    } finally {
      setSaving(false);
    }
  }

  function formatDate(date) {
    if (!date) {
      return t('To be announced', 'سيتم الإعلان قريبًا');
    }

    return new Date(date).toLocaleString(
      isArabic ? 'ar-SA-u-ca-gregory' : 'en-GB',
      {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }
    );
  }

  const levels = [
    ...new Set(workshops.map((workshop) => workshop.level).filter(Boolean)),
  ];

  const filtered = workshops.filter(
    (workshop) => filter === 'All' || workshop.level === filter
  );

  function openWorkshop(workshop) {
    setSelected(workshop);
    setMessage('');
  }

  function closeWorkshop() {
    if (saving) return;

    setSelected(null);
    setMessage('');
  }

  return (
    <main className="workshops-page">
      <section className="workshops-heading">
        <span>{t('YOUR CREATIVE JOURNEY', 'رحلتك الإبداعية')}</span>

        <h1>{t('Learn. Create. Inspire.', 'تعلّم. أبدع. ألهم.')}</h1>

        <p>
          {t(
            'Explore artistic experiences led by talented creators.',
            'استكشف تجارب فنية مميزة بإشراف فنانين موهوبين.'
          )}
        </p>
      </section>

      <div className="workshops-toolbar">
        <h2>{t('Art workshops', 'ورش العمل الفنية')}</h2>

        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="All">{t('All levels', 'جميع المستويات')}</option>

          {levels.map((level) => (
            <option key={level} value={level}>
              {displayLevel(level)}
            </option>
          ))}
        </select>
      </div>

      {loading && <p>{t('Loading workshops...', 'جارٍ تحميل ورش العمل...')}</p>}

      {error && (
        <div className="gallery-empty">
          <h2>{t('Unable to load workshops', 'تعذر تحميل ورش العمل')}</h2>

          <p>{error}</p>

          <button className="primary-btn" onClick={initialize}>
            {t('Try again', 'إعادة المحاولة')}
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="workshops-grid">
          {filtered.map((workshop) => (
            <article className="workshop-card" key={workshop.id}>
              <img
                src={workshop.image_url || fallbackImage}
                alt={workshop.title}
                loading="lazy"
              />

              <div className="workshop-info">
                <span className="workshop-tag">
                  {displayLevel(workshop.level)}
                </span>

                <h2>{workshop.title}</h2>

                <p>
                  {t('With', 'مع')} {instructorName(workshop.instructor)}
                </p>

                <div className="workshop-meta">
                  <span>{formatDate(workshop.workshop_date)}</span>

                  {workshop.duration && (
                    <span>{displayDuration(workshop.duration)}</span>
                  )}
                </div>

                <p>
                  {t('Capacity', 'السعة')}: {workshop.capacity ?? 10}{' '}
                  {t('participants', 'مشارك')}
                </p>

                <strong>{formatPrice(workshop.price)}</strong>

                {isBooked(workshop.id) && (
                  <p className="booking-status">
                    {t(
                      'You have booked this workshop.',
                      'لديك حجز في هذه الورشة.'
                    )}
                  </p>
                )}

                {hasStarted(workshop) && (
                  <p>
                    {t(
                      'Workshop has started or passed.',
                      'بدأ موعد الورشة أو انتهى.'
                    )}
                  </p>
                )}

                <button
                  className="primary-btn"
                  onClick={() => openWorkshop(workshop)}
                >
                  {t('View workshop', 'عرض الورشة')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="gallery-empty">
          <h2>{t('No workshops available', 'لا توجد ورش عمل متاحة')}</h2>

          <p>
            {t(
              'New workshops will appear here once published by artists.',
              'ستظهر ورش العمل هنا بعد نشرها من الفنانين.'
            )}
          </p>
        </div>
      )}

      {selected && (
        <div className="workshop-overlay" onClick={closeWorkshop}>
          <div
            className="workshop-modal"
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="workshop-close"
              aria-label={t('Close', 'إغلاق')}
              disabled={saving}
              onClick={closeWorkshop}
            >
              ×
            </button>

            <img
              src={selected.image_url || fallbackImage}
              alt={selected.title}
            />

            <h2>{selected.title}</h2>

            <p>{selected.description}</p>

            <p>
              {t('Instructor', 'المدرب')}: {instructorName(selected.instructor)}
            </p>

            <p>
              {t('Date', 'التاريخ')}: {formatDate(selected.workshop_date)}
            </p>

            {selected.duration && (
              <p>
                {t('Duration', 'المدة')}: {displayDuration(selected.duration)}
              </p>
            )}

            {selected.level && (
              <p>
                {t('Level', 'المستوى')}: {displayLevel(selected.level)}
              </p>
            )}

            <p>
              {t('Maximum participants', 'الحد الأقصى للمشاركين')}:{' '}
              {selected.capacity ?? 10}
            </p>

            <h3>{formatPrice(selected.price)}</h3>

            {isBooked(selected.id) ? (
              <>
                <p className="booking-status">
                  {getBooking(selected.id)?.status === 'confirmed'
                    ? t('Your booking is confirmed.', 'تم تأكيد حجزك.')
                    : t('Your booking is pending.', 'حجزك قيد الانتظار.')}
                </p>

                <button
                  className="cancel-booking"
                  disabled={saving}
                  onClick={() => cancelBooking(selected.id)}
                >
                  {saving
                    ? t('Please wait...', 'يرجى الانتظار...')
                    : t('Cancel booking', 'إلغاء الحجز')}
                </button>
              </>
            ) : user?.id === selected.artist_id ? (
              <p>{t('This is your own workshop.', 'هذه الورشة الخاصة بك.')}</p>
            ) : hasStarted(selected) ? (
              <p>
                {t(
                  'Booking is closed for this workshop.',
                  'تم إغلاق الحجز لهذه الورشة.'
                )}
              </p>
            ) : (
              <button
                className="primary-btn"
                disabled={saving}
                onClick={() => bookWorkshop(selected)}
              >
                {saving
                  ? t('Booking...', 'جارٍ الحجز...')
                  : user
                  ? t('Book workshop', 'احجز الورشة')
                  : t('Sign in to book', 'سجل الدخول للحجز')}
              </button>
            )}

            {message && <p role="status">{message}</p>}

            <small className="booking-note">
              {t(
                'Demo reservation. No payment is collected.',
                'حجز تجريبي دون خصم أي مبلغ.'
              )}
            </small>
          </div>
        </div>
      )}
    </main>
  );
}
